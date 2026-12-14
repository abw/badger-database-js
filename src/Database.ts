import Queryable from './Queryable'
import Table from './Table/index.js'
import Tables from './Tables.js'
import Transaction from './Transaction'
import proxymise from 'proxymise';
import modelProxy from './Proxy/Model.js';
import { engine } from './Engines'
import { addDebugMethod } from './Utils'
import { databaseBuilder } from './Builders'
import { fail } from '@abw/badger-utils'
import { AnyDatabase, BuilderInstance, ConnectConfig, EngineInstance, TableInstance, TablesInstance, TablesKey } from './types'
import { AnyClient } from './Engine'
import { BuilderProxy } from './Proxy'
import { TableConfig } from './types.js'
import { SelectColumn } from './Builder/Select'

const defaults: ConnectConfig = {
  tablesClass: Tables
};

export class Database<D extends AnyDatabase = AnyDatabase> extends Queryable {
  config: ConnectConfig
  tables: TablesInstance<D>
  // build: BuilderProxy
  state: {
    table: Record<string, TableInstance>
  }

  constructor(
    engine: EngineInstance,
    config: ConnectConfig = { }
  ) {
    super(engine, config);
    this.config    = config = { ...defaults, ...config };
    this.queries   = config.queries;
    this.fragments = config.fragments;
    this.tables    = (config.tablesObject || new config.tablesClass(config.tables)) as Tables<D>
    this.initDatabase(config)
    addDebugMethod(this, 'database', config);
  }
  initDatabase(_config: ConnectConfig) {
    // We do this part separately so that we can call this method when
    // we create a transaction, allowing it to create wrappers around
    // the new "this" that has the transaction stored in it
    this.build     = databaseBuilder(this);
    this.model     = modelProxy(this);
    this.waiter    = proxymise(this);
    this.state     = {
      // tables must be created afresh to ensure they get the
      // transaction reference
      table: { },
    };
  }

  //-----------------------------------------------------------------------------
  // acquire/release a connection from the engine
  //-----------------------------------------------------------------------------
  acquire() {
    return this.engine.acquire();
  }
  release(connection: AnyClient) {
    this.engine.release(connection);
  }

  //-----------------------------------------------------------------------------
  // Tables
  //-----------------------------------------------------------------------------
  // async table(name: keyof D[TablesKey], options: Partial<TableConfig> = { }) {
  async table(name: string, options: Partial<TableConfig> = { }) {
    return this.state.table[name]
      ||= await this.initTable(name, options);
  }
  async hasTable(name: keyof D[TablesKey]) {
    return await this.tables.table(name);
  }
  // Name extends keyof D[TablesKey]>(name: Name) {
  async initTable(name: keyof D[TablesKey], options: Partial<TableConfig>): Promise<TableInstance> {
    const schema   = await this.hasTable(name) || fail(`Invalid table specified: ${String(name)}`);
    const tclass   = schema.tableClass   || Table;
    const topts    = schema.tableOptions || { };
    const transact = this.transact;
    schema.table ||= name;
    return new tclass(
      this,
      { ...schema, ...topts, ...options, transact }
    );
  }

  //-----------------------------------------------------------------------------
  // Query builder
  //-----------------------------------------------------------------------------
  select(column: SelectColumn, ...moreColumns: SelectColumn[]) {
    return this.build.select(column, ...moreColumns)
  }
  insert(...args) {
    return this.build.insert(...args);
  }
  update(...args) {
    return this.build.update(...args);
  }
  delete(...args) {
    return this.build.delete(...args);
  }

  //-----------------------------------------------------------------------------
  // Transactions
  //-----------------------------------------------------------------------------
  async transaction(code, config) {
    const transact = new Transaction(this.engine, config);
    const proxy = {
      transact,
      commit:   () => transact.commit(),
      rollback: () => transact.rollback(),
    };
    Object.setPrototypeOf(proxy, this);
    proxy.initDatabase()
    await transact.run(proxy, code);
  }

  //-----------------------------------------------------------------------------
  // Delegates to engine methods
  //-----------------------------------------------------------------------------
  quote(name) {
    return this.engine.quote(name);
  }
  disconnect() {
    return this.engine.destroy();
  }
}

export const connect = (config: ConnectConfig) => {
  const e = engine(config)
  // console.log(`new Database: `, config)
  return new Database(e, config)
}

export default Database

