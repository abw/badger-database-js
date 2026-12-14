import { isFunction } from "@abw/badger-utils";
import { addDebugMethod } from "./Utils/Debug.js";
import { AnyDatabase, TablesKey, TableSpec, TablesSpec } from './types'

export class Tables<D extends AnyDatabase = AnyDatabase> {
  tables: D[TablesKey]

  constructor(tables={}) {
    this.tables = tables;
    addDebugMethod(this, 'tables');
  }

  async table<Name extends keyof D[TablesKey]>(name: Name): Promise<TableSpec> {
    const config = this.tables[name];
    if (isFunction(config) && isFunction(config.constructor)) {
      // table config can be a class
      return { tableClass: config };
    }
    return config;
  }
}

export default Tables;