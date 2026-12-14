import Builder from './Builder'
import { addDebugMethod, DebugConfig, missing } from './Utils'
import { fail, isArray, isFunction, isString, noValue } from '@abw/badger-utils'
import {
  EngineInstance, QueryArgs, QueryOptions, QueryParams,
  TransactionInstance
} from './types'
import { BuilderProxy } from './Proxy'

export type QueryValues = any[]
export type QueryConfig = DebugConfig & {
  setValues?: QueryValues
  whereValues?: QueryValues
  havingValues?: QueryValues
  transact?: TransactionInstance
}
export type QueryWhere = QueryValues | QueryWhereFunction
export type QueryWhereFunction = (
  whereValues: QueryValues,
  havingValues: QueryValues
) => QueryValues

export class Query {
  engine: EngineInstance
  setValues: any[]
  whereValues: any[]
  havingValues: any[]
  query: string
  transact?: TransactionInstance
  debug!: (message: string) => void
  debugData!: (message: string, data: any) => void

  constructor(
    engine: EngineInstance,
    query: string | BuilderProxy,
    config: QueryConfig={}
  ) {
    this.engine       = engine || missing('engine');
    this.setValues    = config.setValues    || [ ];
    this.whereValues  = config.whereValues  || [ ];
    this.havingValues = config.havingValues || [ ];
    this.transact     = config.transact;

    if (isString(query)) {
      this.query = query;
    }
    else if (query instanceof Builder) {
      // if we have a query builder element then ask it to generate the SQL and
      // provide any whereValues/havingValues it collected along the way that we
      // combine with any provided in the config
      this.query = query.sql();
      const values = query.contextValues();
      this.setValues    = [ ...values.setValues,    ...this.setValues    ]
      this.whereValues  = [ ...values.whereValues,  ...this.whereValues  ]
      this.havingValues = [ ...values.havingValues, ...this.havingValues ]
    }
    else {
      fail(`Invalid query type: `, query);
    }

    addDebugMethod(this, 'query', config);
  }

  sql() {
    return this.query;
  }

  run(...args: QueryArgs) {
    const sql = this.sql();
    const [values, options] = this.queryArgs(args);
    this.debugData("run()", { sql, values, options });
    return this.engine.run(sql, values, options)
  }

  one(...args: QueryArgs) {
    const sql    = this.sql();
    const [values, options] = this.queryArgs(args);
    this.debugData("one()", { sql, values, options });
    return this.engine.one(sql, values, options)
  }

  any(...args: QueryArgs): Promise<any|undefined> {
    const sql = this.sql();
    const [values, options] = this.queryArgs(args);
    this.debugData("any()", { sql, values, options });
    return this.engine.any(sql, values, options)
  }

  all(...args: QueryArgs) {
    const sql = this.sql();
    const [values, options] = this.queryArgs(args);
    this.debugData("all()", { sql, values, options });
    return this.engine.all(sql, values, options)
  }

  queryArgs(
    args: QueryArgs = [ ]
  ): [QueryParams, QueryOptions] {
    // params may be explicitly undefined, e.g. run(sql, undefined, options)
    if (args.length > 1 && noValue(args[0])) {
      args.shift()
    }
    const params: QueryParams = isArray(args[0])
      ? args.shift() as QueryParams
      : [ ];
    const options: QueryOptions = (args.length && args.shift()) || { };
    return [
      this.allValues(params),
      this.transact
        ? { ...options, transact: this.transact }
        : options
    ];
  }


  allValues(
    where: QueryWhere=[]
  ): QueryValues {
    const wvalues = this.whereValues;
    const hvalues = this.havingValues;
    // In the usual case we just get one set of extra args and they
    // go at the end.  But if there's some need to jiggle the parameters
    // more then a function can be provided.
    if (isFunction<QueryWhereFunction>(where)) {
      return where(wvalues, hvalues);
    }
    return [...wvalues, ...hvalues, ...where]
  }

  toString() {
    return this.sql()
  }
}

export default Query
