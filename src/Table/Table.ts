import RecordClass from '../Record.js'
import Queryable from '../Queryable.js'
import recordProxy from '../Proxy/Record'
import { databaseBuilder } from '../Builders.js'
import { fail, firstValue, isArray, noValue, splitList } from '@abw/badger-utils'
import { SelectColumn } from '../Builder/Select.js'
import Search from '../Search/Search.js'
import type { SearchOptions, SearchParams, SearchResults, SearchSpec, SearchTypes } from '../Search/types.js'
import {
  isQuery, addDebugMethod, aliasMethods, prepareColumns, prepareKeys,
  throwColumnValidationError, unexpectedRowCount
} from '../Utils/index.js'
import {
  CheckColumnsOptions, CheckedColumnsData, DatabaseInstance, DeleteOptions,
  DeleteResult, FetchOptions, InsertOptions, InsertResult, QueryOptions, QueryParams, RecordConfig, RecordConstructor, RelationsConfig,
  TableColumns, TableSpec, UpdateOptions, UpdateResult, QueryRow, TableConfig,
  QuerySource, AnyTable, ColumnsForMethod, InsertMethod, UpdateMethod, SelectMethod,
  DeleteMethod,
  AnyData,
  TableRow, TableRecord, FetchResult, InsertOneResult, UpdateOneResult, RecordInstance,
  NoOptions
} from '../types.js'

const methodAliases = {
  insertRow:     "insertOneRow",
  insertRows:    "insertAllRows",
  insertRecord:  "insertOneRecord",
  insertRecords: "insertAllRecords",
  update:        "updateAll",
  updateRow:     "updateOneRow",
  fetch:         "fetchAll",
  fetchRecord:   "fetchOneRecord",
  fetchRecords:  "fetchAllRecords",
}

//export type TableConfig = QueryableConfig & {
//  TODO?: string
//}

/*
type AnyData    = Record<string, any>
type ColumnsForMethod<T, SelectMethod> = AnyData
type InsertData = AnyData
type UpdateData = AnyData
type RowData = QueryRow

export type AnyTable = {
  insert: AnyData
  update: AnyData
  select: AnyData
  delete: AnyData
  row:    AnyData
}
*/


export class Table<
  T extends AnyTable = AnyTable,
> extends Queryable {
  // a table always has a database (Queryable has it as optional)
  declare database: DatabaseInstance
  config: TableSpec
  table: string
  columns: TableColumns
  readonly: string[]
  required: string[]
  keys: string[]
  id?: string
  recordClass: RecordConstructor
  recordConfig?: RecordConfig
  relations: RelationsConfig
  // custom parameter types for search(), which a subclass can define
  declare searchTypes?: SearchTypes
  private searcher?: Search
  // aliased methods, see methodAliases above
  declare insertRow:     this['insertOneRow']
  declare insertRows:    this['insertAllRows']
  declare insertRecord:  this['insertOneRecord']
  declare insertRecords: this['insertAllRecords']
  declare update:        this['updateAll']
  declare updateRow:     this['updateOneRow']
  declare fetch:         this['fetchAll']
  declare fetchRecord:   this['fetchOneRecord']
  declare fetchRecords:  this['fetchAllRecords']

  constructor(
    database: DatabaseInstance,
    config: TableConfig
  ) {
    super(database.engine, config);
    this.config        = this.configure(config) || config;
    this.database      = database || fail("No database specified");
    // the table name is always set by the Tables provider
    this.table         = config.table!;
    this.columns       = prepareColumns(this.table, config.columns);
    this.readonly      = Object.keys(this.columns).filter( key => this.columns[key].readonly );
    this.required      = Object.keys(this.columns).filter( key => this.columns[key].required );
    const { id, keys } = prepareKeys(this.table, config, this.columns);
    this.keys          = keys
    this.id            = id
    this.recordClass   = config.recordClass || RecordClass;
    this.recordConfig  = config.recordConfig;
    this.queries       = config.queries || { };
    this.fragments     = this.prepareFragments(config);
    this.relations     = config.relations || { };
    this.build         = databaseBuilder(this.database);
    this.searchTypes   = config.searchTypes;
    aliasMethods(this, methodAliases);
    addDebugMethod(this, 'table', { debugPrefix: `Table:${this.table}` }, config);
  }

  configure(config: TableConfig): TableConfig | void {
    return config;
  }

  prepareFragments(config: TableSpec) {
    const quote       = this.database.quote.bind(this.database);
    const fragments   = config.fragments ||= { };
    fragments.table   = quote(this.table);
    fragments.columns = Object.values(this.columns).map(
      spec => quote(spec.tableColumn)
    ).join(', ');
    return fragments;
  }

  //-----------------------------------------------------------------------------
  // Search
  //-----------------------------------------------------------------------------
  /**
   * Search the table using the `search` definition in its configuration.
   */
  async search<Row = QueryRow>(
    params?: SearchParams,
    options?: SearchOptions
  ) {
    return await this.searchDefinition().search(params, options) as SearchResults<Row>
  }

  /**
   * Returns the SQL and values that search() would run.
   */
  async searchQuery(
    params?: SearchParams,
    options?: SearchOptions
  ) {
    return this.searchDefinition().query(params, options)
  }

  private searchDefinition() {
    const spec: SearchSpec = this.config.search
      || fail(`No search definition for the ${this.table} table`)
    return this.searcher ||= new Search(this, spec, this.searchTypes)
  }

  //-----------------------------------------------------------------------------
  // Basic queries - insert
  //-----------------------------------------------------------------------------
  // NOTE: the array signature must come first because an array is also
  // assignable to the untyped row data (Record<string, any>)
  insert<O extends InsertOptions = NoOptions>(
    data: Array<ColumnsForMethod<T, InsertMethod>>,
    options?: O
  ): Promise<InsertOneResult<T, O>[]>
  insert<O extends InsertOptions = NoOptions>(
    data: ColumnsForMethod<T, InsertMethod>,
    options?: O
  ): Promise<InsertOneResult<T, O>>
  async insert(
    data: ColumnsForMethod<T, InsertMethod> | Array<ColumnsForMethod<T, InsertMethod>>,
    options?: InsertOptions
  ) {
    return isArray(data)
      ? this.insertAll(data, options)
      : this.insertOne(data, options)
  }

  async prepareInsert(
    data: ColumnsForMethod<T, InsertMethod>,
    options?: InsertOptions
  ) {
    const [cols, vals] = await this.validateInsert(data, options);
    const returning = this.engine.returning
      ? { table: this.table, columns: this.keys }
      : undefined;
    this.checkRequiredColumns(data);
    const insert = this.build
      .insert(cols)
      .into(this.table)
      .values(vals)
      .returning(returning);
    this.debugData('prepareInsert()', { data, sql: insert.sql() })
    return insert;
  }

  async validateInsert(
    data: ColumnsForMethod<T, InsertMethod>,
    options: InsertOptions = { }
  ) {
    return this.checkWritableColumns(data, options);
  }

  async insertOne<O extends InsertOptions = NoOptions>(
    data: ColumnsForMethod<T, InsertMethod>,
    options?: O
  ): Promise<InsertOneResult<T, O>> {
    const insert = await this
      .prepareInsert(data, options)
      .then(
        query => query.run(undefined, { keys: this.keys })
      )
    return await this.inserted(data, insert, options) as InsertOneResult<T, O>;
  }

  async insertAll<O extends InsertOptions = NoOptions>(
    data: Array<ColumnsForMethod<T, InsertMethod>>,
    options?: O
  ): Promise<InsertOneResult<T, O>[]> {
    this.debugData("insertAll()", { data, options });
    const rows: InsertOneResult<T, O>[] = [ ];
    for (const row of data) {
      rows.push(await this.insertOne(row, options));
    }
    return rows;
  }

  async insertOneRow(
    data: ColumnsForMethod<T, InsertMethod>,
    options?: InsertOptions
  ): Promise<TableRow<T>> {
    this.debugData("insertOneRow()", { data, options });
    return this.insertOne(data, this.withReloadOption(options))
  }

  async insertAllRows(
    data: Array<ColumnsForMethod<T, InsertMethod>>,
    options?: InsertOptions
  ): Promise<TableRow<T>[]> {
    this.debugData("insertAllRows()", { data, options });
    return this.insertAll(data, this.withReloadOption(options))
  }

  async insertOneRecord(
    data: ColumnsForMethod<T, InsertMethod>,
    options?: InsertOptions
  ): Promise<TableRecord<T>> {
    this.debugData("insertOneRecord()", { data, options });
    return this.insertOne(data, this.withRecordOption(options))
  }

  async insertAllRecords(
    data: Array<ColumnsForMethod<T, InsertMethod>>,
    options?: InsertOptions
  ): Promise<TableRecord<T>[]> {
    this.debugData("insertAllRecords()", { data, options });
    return this.insertAll(data, this.withRecordOption(options))
  }

  async inserted(
    input: ColumnsForMethod<T, InsertMethod>,
    output: InsertResult,
    options: InsertOptions = { }
  ) {
    return options.reload || options.record
      ? this.insertReload(input, output, options)
      : output;
  }

  async insertReload(
    input: ColumnsForMethod<T, InsertMethod>,
    output: InsertResult,
    options: InsertOptions = { }
  ) {
    // For insert queries where the input data is used to run the query,
    // and the output data is returned from the query. We should have
    // values for each of this.keys because they should always be
    // either specified in the input data, or returned by the database
    const fetch: AnyData = { };
    this.keys.map(
      key => fetch[key] = firstValue(output[key], input[key])
    );
    return options.record
      ? this.oneRecord(fetch)
      : this.oneRow(fetch);
  }


  //-----------------------------------------------------------------------------
  // update
  //-----------------------------------------------------------------------------
  async prepareUpdate(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: UpdateOptions
  ) {
    const [update, criteria] = await this.validateUpdate(set, where, options);
    const query = this
      .build
      .update(this.table)
      .set(update)
      .where(criteria);
    const sql = query.sql();
    this.debugData("prepareUpdate()", { where, sql })
    return query
  }

  async validateUpdate(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: UpdateOptions
  ) {
    const [ , , update] = this.checkUpdatableColumns(set, options);
    const [ , , criteria] = this.checkWhereColumns(where, options);
    return [update, criteria]
  }

  async updateOne<O extends UpdateOptions = NoOptions>(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: O
  ): Promise<UpdateOneResult<T, O>> {
    this.debugData("updateOne()", { set, where, options });
    const update = await this
      .prepareUpdate(set, where, options)
      .then( query => query.run() );
    return update.changes === 1
      ? await this.updated(set, where, update, options) as UpdateOneResult<T, O>
      : unexpectedRowCount(update.changes, 'updated');
  }

  async updateAny<O extends UpdateOptions = NoOptions>(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options: O = { } as O
  ): Promise<UpdateOneResult<T, O> | (O extends { reload: true } ? undefined : never)> {
    this.debugData("updateAny()", { set, where, options });
    const update = await this
      .prepareUpdate(set, where, options)
      .then( query => query.run() )
    if (update.changes > 1) {
      return unexpectedRowCount(update.changes, 'updated');
    }
    else if (update.changes === 1) {
      return await this.updated(set, where, update, options) as UpdateOneResult<T, O>
    }
    else {
      return options.reload
        ? undefined as O extends { reload: true } ? undefined : never
        : update as UpdateOneResult<T, O>;
    }
  }

  async updateAll(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options: UpdateOptions = { }
  ): Promise<UpdateResult> {
    this.debugData("updateAllRows()", { set, where, options });
    const update = await this
      .prepareUpdate(set, where, options)
      .then( query => query.run() );
    return options.reload
      ? fail("Cannot reload multiple updated rows")
      : update as UpdateResult;
  }

  async updateOneRow(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: UpdateOptions
  ): Promise<TableRow<T>> {
    this.debugData("updateOneRow()", { set, where, options });
    return this.updateOne(set, where, this.withReloadOption(options))
  }

  async updateAnyRow(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: UpdateOptions
  ): Promise<TableRow<T> | undefined> {
    this.debugData("updateAnyRow()", { set, where, options });
    return this.updateAny(set, where, this.withReloadOption(options))
  }

  async updated(
    set: ColumnsForMethod<T, UpdateMethod>,
    where: ColumnsForMethod<T, SelectMethod> | undefined,
    result: UpdateResult,
    options: UpdateOptions = { }
  ) {
    return options.reload
      ? this.updateReload(set, where, options)
      : result;
  }

  async updateReload(
    set: ColumnsForMethod<T, UpdateMethod>,
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: UpdateOptions
  ) {
    // For update queries things are a little more complicated.  In the
    // usual case we can reload the rows using the original selection
    // criteria (where).  But we might have done an update which changes
    // that selection criteria (set), so we should use those values instead.
    const fetch: AnyData = { };
    // reloading requires selection criteria
    const criteria = where!
    Object.keys(criteria).map(
      key => fetch[key] = firstValue(set[key], criteria[key])
    );
    return this.oneRow(fetch, options);
  }

  //-----------------------------------------------------------------------------
  // delete
  //-----------------------------------------------------------------------------
  async delete(
    where?: ColumnsForMethod<T, DeleteMethod>,
    options?: DeleteOptions
  ): Promise<DeleteResult> {
    this.debugData("delete()", { where });
    const criteria = await this.validateDelete(where, options)
    const query = this
      .build
      .delete()
      .from(this.table)
      .where(criteria)
    const sql = query.sql();
    this.debugData("delete()", { where, sql })
    const result = await query.run();
    return this.deleted(where, result, options)
  }

  async validateDelete(
    where?: ColumnsForMethod<T, DeleteMethod>,
    options?: DeleteOptions
  ) {
    const [ , , criteria] = this.checkWhereColumns(where, options);
    return criteria;
  }

  async deleted(
    _where: ColumnsForMethod<T, DeleteMethod> | undefined,
    result: DeleteResult,
    _options?: DeleteOptions
  ) {
    return result;
  }

  //-----------------------------------------------------------------------------
  // fetch - using where data
  //-----------------------------------------------------------------------------
  prepareFetch(
    where?: ColumnsForMethod<T, SelectMethod>,
    options: FetchOptions = { }
  ) {
    const table = this.table;
    const columns = options.columns || Object.keys(this.columns);
    this.checkColumnNames(columns);
    const [ , , criteria] = this.checkWhereColumns(where, options);
    const query = this
      .select({ table, columns })
      .where(criteria)
      .order(options.orderBy || options.order);
    const sql = query.sql();
    this.debugData("prepareFetch()", { where, sql })
    return query
  }

  async fetchOne<O extends FetchOptions = NoOptions>(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: O
  ): Promise<FetchResult<T, O>> {
    this.debugData("fetchOne()", { where, options });
    const row = await this.prepareFetch(where, options).one();
    return await this.loadedOne(row, options);
  }

  async fetchAny<O extends FetchOptions = NoOptions>(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: O
  ): Promise<FetchResult<T, O> | undefined> {
    this.debugData("fetchAny()", { where, options });
    const row = await this.prepareFetch(where, options).any();
    return row
      ? await this.loadedOne(row, options)
      : undefined;
  }

  async fetchAll<O extends FetchOptions = NoOptions>(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: O
  ): Promise<FetchResult<T, O>[]> {
    this.debugData("fetchAllRows()", { where, options });
    const rows = await this.prepareFetch(where, options).all();
    return await this.loadedAll(rows, options);
  }

  async fetchOneRecord(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRecord<T>> {
    this.debugData("fetchOneRecord()", { where, options });
    return this.fetchOne(where, this.withRecordOption(options));
  }

  async fetchAnyRecord(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRecord<T> | undefined> {
    this.debugData("fetchAnyRecord()", { where, options });
    return this.fetchAny(where, this.withRecordOption(options));
  }

  async fetchAllRecords(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRecord<T>[]> {
    this.debugData("fetchAllRecords()", { where, options });
    return this.fetchAll(where, this.withRecordOption(options));
  }

  //-----------------------------------------------------------------------------
  // Generic methods map onto equivalent fetch or select methods depending on
  // first arguments.  If it's a query (string or builder) then it's forwarded
  // to the select method, otherwise to the fetch method.
  //-----------------------------------------------------------------------------
  oneRow(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRow<T>>
  oneRow(
    query: QuerySource,
    params?: QueryParams,
    options?: QueryOptions
  ): Promise<QueryRow>
  async oneRow(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, QueryOptions?] | [FetchOptions?]
  ) {
    this.debugData("oneRow()", { query, args });
    return isQuery(query)
      ? this.one(query, ...args as [QueryParams, QueryOptions])
      : this.fetchOne(query, ...args as [FetchOptions])
  }

  anyRow(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRow<T> | undefined>
  anyRow(
    query: QuerySource,
    params?: QueryParams,
    options?: QueryOptions
  ): Promise<QueryRow | undefined>
  async anyRow(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, FetchOptions?] | [FetchOptions?]
  ) {
    this.debugData("anyRow()", { query, ...args });
    return isQuery(query)
      ? this.any(query, ...args as [QueryParams, FetchOptions])
      : this.fetchAny(query, ...args as [FetchOptions])
  }

  allRows(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: FetchOptions
  ): Promise<TableRow<T>[]>
  allRows(
    query: QuerySource,
    params?: QueryParams,
    options?: QueryOptions
  ): Promise<QueryRow[]>
  async allRows(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, FetchOptions?] | [FetchOptions?]
  ) {
    this.debugData("allRows()", { query, ...args });
    return isQuery(query)
      ? this.all(query, ...args as [QueryParams, FetchOptions])
      : this.fetchAll(query, ...args as [FetchOptions])
  }

  async oneRecord(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, FetchOptions?] | [FetchOptions?]
  ): Promise<TableRecord<T>> {
    this.debugData("oneRecord()", { query, args });
    return isQuery(query)
      ? this.one(query, args[0] as QueryParams, this.withRecordOption(args[1] as FetchOptions)) as Promise<TableRecord<T>>
      : this.fetchOne(query, this.withRecordOption(args[0] as FetchOptions))
  }

  async anyRecord(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, FetchOptions?] | [FetchOptions?]
  ): Promise<TableRecord<T> | undefined> {
    this.debugData("anyRecord()", { query, args });
    return isQuery(query)
      ? this.any(query, args[0] as QueryParams, this.withRecordOption(args[1] as FetchOptions)) as Promise<TableRecord<T> | undefined>
      : this.fetchAny(query, this.withRecordOption(args[0] as FetchOptions))
  }

  async allRecords(
    query?: ColumnsForMethod<T, SelectMethod> | QuerySource,
    ...args: [QueryParams?, FetchOptions?] | [FetchOptions?]
  ): Promise<TableRecord<T>[]> {
    this.debugData("allRecords()", { query, args });
    return isQuery(query)
      ? this.all(query, args[0] as QueryParams, this.withRecordOption(args[1] as FetchOptions)) as Promise<TableRecord<T>[]>
      : this.fetchAll(query, this.withRecordOption(args[0] as FetchOptions))
  }

  async loaded(
    row: QueryRow,
    options: FetchOptions = { }
  ): Promise<TableRow<T> | TableRecord<T>> {
    return options.record
      ? this.record(row)
      : row;
  }

  async loadedOne<O extends FetchOptions = NoOptions>(
    row: QueryRow,
    options?: O
  ): Promise<FetchResult<T, O>> {
    return await this.loaded(row, options) as FetchResult<T, O>;
  }

  async loadedAny<O extends FetchOptions = NoOptions>(
    row?: QueryRow,
    options?: O
  ): Promise<FetchResult<T, O> | undefined>{
    return row
      ? await this.loaded(row, options) as FetchResult<T, O>
      : undefined;
  }

  async loadedAll<O extends FetchOptions = NoOptions>(
    rows: QueryRow[],
    options?: O
  ): Promise<FetchResult<T, O>[]> {
    // Hmmm... why did I do this?
    return Promise.all(
      rows.map( row => this.loaded(row, options) )
    ) as Promise<FetchResult<T, O>[]>;
  }

  withReloadOption<O extends object>(options: O = { } as O) {
    return { ...options, reload: true as const };
  }

  withRecordOption<O extends object>(options: O = { } as O) {
    return { ...options, record: true as const };
  }

  //-----------------------------------------------------------------------------
  // Column validation
  //-----------------------------------------------------------------------------
  checkColumnNames(names: string | string[]) {
    const table = this.table;
    splitList(names).forEach(
      column => this.columns[column as string]
          || throwColumnValidationError('unknown', { column, table })
    )
  }

  checkColumns(
    data: AnyData = { },
    options: CheckColumnsOptions = { },
    cols: string[] = [ ],
    vals: any[] = [ ]
  ): [string[], any[], CheckedColumnsData] {
    this.debugData("checkColumns()", { data, options})
    const table = this.table;
    const result: CheckedColumnsData = { };
    // check that all the values supplied correspond to valid columns
    Object.keys(data).forEach(
      column => {
        const spec = this.columns[column];
        if (spec) {
          if (options.writable && spec.readonly) {
            throwColumnValidationError('readonly', { column, table });
          }
          // TODO: this is a misnomer: options.fixed should really be
          // options.unfixed as it's asking us to assert that the column
          // is NOT fixed
          if (options.fixed && spec.fixed) {
            throwColumnValidationError('fixed', { column, table });
          }
          // cols.push(options.tableColumn ? spec.tableColumn : spec.column);
          cols.push(spec.column);
          vals.push(data[column]);
          result[spec.column] = data[column];
        }
        else if (! options.pick) {
          throwColumnValidationError('unknown', { column, table });
        }
      }
    )
    this.debugData("checkColumns()", { cols, vals })
    return [cols, vals, result];
  }

  checkWritableColumns(
    data: ColumnsForMethod<T, InsertMethod>,
    options: InsertOptions
  ) {
    return this.checkColumns(
      data,
      { ...options, writable: true }
    )
  }

  checkUpdatableColumns(
    data: ColumnsForMethod<T, UpdateMethod>,
    options: UpdateOptions = { }
  ) {
    return this.checkColumns(
      data,
      { ...options, writable: true, fixed: true }
    )
  }

  checkWhereColumns(
    where?: ColumnsForMethod<T, SelectMethod>,
    options?: CheckColumnsOptions
  ) {
    return this.checkColumns(where, options)
  }

  checkRequiredColumns(
    data: ColumnsForMethod<T, InsertMethod>
  ) {
    const table = this.table;
    this.required.forEach(
      column => {
        if (noValue(data[column])) {
          throwColumnValidationError('required', { column, table });
        }
      }
    );
  }

  //-----------------------------------------------------------------------------
  // Query builder methods
  //-----------------------------------------------------------------------------
  select(...args: [column?: SelectColumn, ...moreColumns: SelectColumn[]]) {
    if (args.length === 0) {
      args.push({
        table:   this.table,
        columns: Object.keys(this.columns)
      })
    }
    // args now has at least one item
    return this.build.select(...args as [SelectColumn, ...SelectColumn[]]).from(this.table)
  }

  //-----------------------------------------------------------------------------
  // Record methods
  //-----------------------------------------------------------------------------
  newRecord(row: QueryRow): TableRecord<T> {
    // custom record classes aren't typed for a particular table, so we
    // assert that the record is for this table
    return recordProxy<T>(
      new this.recordClass(this, row, this.recordConfig) as RecordInstance<T>
    );
  }

  record(row: QueryRow): Promise<TableRecord<T>> {
    this.debugData("record()", { row });
    return Promise.resolve(
      this.newRecord(row)
    );
  }

  records(rows: QueryRow[]): Promise<TableRecord<T>[]> {
    this.debugData("records()", { rows });
    return Promise.resolve(
      rows.map(
        row => this.newRecord(row)
      )
    );
  }

  //-----------------------------------------------------------------------------
  // Utility methods
  //-----------------------------------------------------------------------------
  tableFragments() {
    return this.fragments
  }

  identity(data: Record<string, any>) {
    return this.keys.reduce(
      (result, key) => {
        result[key] = data[key]
        return result
      },
      {} as AnyData
    );
  }

}

export default Table;
