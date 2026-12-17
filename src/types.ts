// Top-level configuration passed to the connect() method.
import Builder from './Builder'
import type { OrderColumn } from './Builder/Order'
import Database from './Database'
import Engine from './Engine'
import { BuilderProxy } from './Proxy'
import Query from './Query'
import Queryable from './Queryable'
import RecordClass from './Record'
import type { SearchSpec, SearchTypes } from './Search/types'
import Table from './Table/Table'
import Tables from './Tables'
import Transaction from './Transaction'
import { DebugConfig } from './Utils'
// import { SELECT_METHOD, INSERT_METHOD, UPDATE_METHOD, DELETE_METHOD, ROW_METHOD } from './Constants'

// TODO: add in tables, queries, etc.
export type ConnectConfig = Omit<QueryableConfig, 'queries'> & {
  // named query functions are called with the database
  queries?:       NamedQueries<DatabaseInstance>
  database?:      string | DatabaseConnectionConfig
  env?:           Record<string, string>
  envPrefix?:     string
  engineOptions?: Record<string, any>
  pool?:          PoolOptions
  tables?:        TablesConfig
  tablesClass?:   TablesConstructor
  tablesObject?:  TablesInstance
}


// The loosely-defined object for specifying connection options.  It
// contains all the various parameters and aliases for connecting.
// Rather problematically, we also allow any engine-specific options to
// be specified in here.  I think that should be tightened down to require
// a specific options object.
export type DatabaseConnectionConfig = {
  engine?:        string
  database?:      string
  name?:          string
  user?:          string
  username?:      string
  password?:      string
  pass?:          string
  hostname?:      string
  host?:          string
  port?:          string | number
  options?:       EngineOptions
  // SQLite only
  filename?:      string
  file?:          string
  // Postgres only
  connectionString?: string
}

// The well-defined database connection options that are parsed from a
// database connection string, environment variables, or extracted from the
// DatabaseConnectionConfig.
export type DatabaseConnection = {
  engine:    string
  database?: string,
  user?:     string
  password?: string
  host?:     string
  port?:     string | number
  options?:  EngineOptions
  pool?:     PoolOptions
  // TODO: put pool options in here too?
  // SQLite only
  filename?: string
  // Postgres only
  connectionString?: string
  // TODO: add options in here?  Otherwise we have to all any additional options
};

export type PoolOptions = {
  min?: number
  max?: number
  acquireTimeoutMillis?: number
  createTimeoutMillis?: number
  destroyTimeoutMillis?: number
  idleTimeoutMillis?: number
  reapIntervalMillis?: number
  createRetryIntervalMillis?: number
  propagateCreateError?: boolean
}
export type EngineConfig = DebugConfig & DatabaseConnection
export type EngineOptions = Record<string, any>

export type QueryableConfig = DebugConfig & {
  transact?: TransactionInstance
  queries?: NamedQueries
  fragments?: QueryFragments
}
// export type QuerySource = string | BuilderProxy
// export type QuerySource = NamedQuery
export type QuerySource = string | BuilderProxy
// export type QueryFunction = (queryable: QueryableInstance) => QuerySource
// export type QueryableQueries = Record<string, QuerySource | QueryFunction>

export type NamedQueries<Q = QueryableInstance> = Record<string, NamedQuery<Q>>
export type NamedQuery<Q = QueryableInstance> = string | NamedQueryBuilder<Q>
// Declared as a method so that the queryable parameter is checked bivariantly.
// Otherwise a table subclass, e.g. `class Albums extends Table<AlbumsTable>`,
// with its `queries` typed as `NamedQueries<this>` wouldn't be assignable to
// the base Table type.
export type NamedQueryBuilder<Q = QueryableInstance> = {
  builder(queryable: Q): BuilderProxy
}['builder']
export type QueryFragments = Record<string, string>


export type TablesConstructor = new (config?: TablesConfig) => TablesInstance
// Loosely defined tables configuration
// A table configuration can also be a custom Table class
export type TablesConfig = Record<string, TableConfig | TableConstructor>
// export type TableConfig = Record<string, any>       // TODO
export type TableConfig = DebugConfig & {
  table?: string
  transact?: TransactionInstance
  tableClass?: TableConstructor
  tableOptions?: Partial<TableConfig>
  /** The definition used by the table search() method */
  search?: SearchSpec
  /** Custom parameter types for the search() method */
  searchTypes?: SearchTypes
  columns: TableColumnsConfig
  queries?: NamedQueries<TableInstance>
  fragments?: QueryFragments
  relations?: RelationsConfig
  id?: string
  keys?: string | string[]
  recordClass?: RecordConstructor
  recordConfig?: RecordConfig
}

// More rigidly defined specification after pre-processing
export type TablesSpec = Record<string, TableSpec>

export type TableSpec = DebugConfig & {
  table?: string
  columns: TableColumnsConfig
  queries?: NamedQueries
  fragments?: QueryFragments
  relations?: RelationsConfig
  id?: string
  keys?: string | string[]
  recordClass?: RecordConstructor
  recordConfig?: RecordConfig
  tableClass?: TableConstructor
  tableOptions?: Partial<TableConfig>
  /** The definition used by the table search() method */
  search?: SearchSpec
  /** Custom parameter types for the search() method */
  searchTypes?: SearchTypes
}

// Custom table and record classes are typed for a particular table, e.g.
// `class Albums extends Table<AlbumsTable>`, so the constructor types use
// `any` to accept them (otherwise they're rejected with strictFunctionTypes)
export type TableConstructor = new (
  database: DatabaseInstance,
  config: TableConfig
) => TableInstance<any>

export type TableColumnsConfig = Record<string, TableColumnConfig> | string | string[]
// a column with no value (e.g. `email:` in YAML) has the default settings
export type TableColumnConfig = Partial<TableColumn> | string | null | undefined
export type TableColumns = Record<string, TableColumn>
export type TableColumn = {
  id?:         boolean
  key?:        boolean
  readonly?:   boolean
  fixed?:      boolean
  required?:   boolean
  /**
   * The column can be `NULL`.  Used by the type generator to add `| null`
   * to the type of the column.  It isn't checked at runtime.
   */
  nullable?:   boolean
  type?:       string
  /**
   * The allowed values for a column, as an array or a string of values
   * separated by `|`, commas or whitespace, e.g. `pending|active|expired`.
   * Use `|` in the short form for table columns, e.g.
   * `status:values=pending|active|expired`.  Used by the type generator to
   * generate a union type, e.g. `'pending' | 'active' | 'expired'`.
   */
  values?:     string | string[]
  column:      string
  tableColumn: string
}


export type TableColumnFragmentKey = 'id' | 'readonly' | 'required' | 'fixed' | 'key' | 'nullable'
export type TableColumnFragmentValuableKey = 'type' | 'values' | 'column'
export type TableColumnFragmentKeyValue = `${TableColumnFragmentValuableKey}=${string}`
export type TableColumnFragment = TableColumnFragmentKey | TableColumnFragmentKeyValue
export type TableColumnFragments = TableColumnFragment[]

export type TablesKey    = 'tables'
export type SelectMethod = 'select'
export type InsertMethod = 'insert'
export type UpdateMethod = 'update'
export type DeleteMethod = 'delete'
export type RowMethod    = 'row'

/**
 * The basic actions (methods) on a table.
 */
export type TableActions = SelectMethod | InsertMethod | UpdateMethod | DeleteMethod
export type TableMethod = TableActions | RowMethod

export type AnyData = Record<string, any>
export type RowData = QueryRow
export type AnyTable = Record<TableMethod, AnyData> & {
  relations?: TableRelationTypes
  /** The type of a custom table class for the table */
  tableClass?: unknown
  /** The type of a custom record class for the table */
  recordClass?: unknown
}

/**
 * The type of the table object returned by `db.table(name)` for a table type.
 * This is the custom table class if the table type has a `tableClass`,
 * otherwise a {@link TableInstance}.  The custom class must be a
 * {@link TableInstance}, so that a typed database (or a subclass of one) is
 * still a {@link DatabaseInstance}.
 */
export type TableFor<T extends AnyTable> =
  T extends { tableClass: infer C extends TableInstance } ? C : TableInstance<T>

/**
 * The generated type for a relation on a table, e.g.
 * `{ type: 'many', table: AlbumsTable }`.  Relations that can't be typed
 * (e.g. those with a custom `load` function) have a type of `unknown`.
 */
export type RelationTypeSpec =
  | { type: 'one' | 'any' | 'many', table: AnyTable }
  | { type: 'map', table: AnyTable, value?: string }
  | { type: 'unknown' }

/**
 * Record mapping relation names to their {@link RelationTypeSpec} types.
 */
export type TableRelationTypes = { [name: string]: RelationTypeSpec }
export type AnyDatabase = {
  // More to go here
  tables: Record<string, AnyTable>
}
/**
 * The names of the tables in a database model, e.g. `'artists' | 'albums'`.
 * For the default {@link AnyDatabase} this is `string`.
 */
export type TableName<Model extends AnyDatabase> =
  keyof Model['tables'] & string

/**
 * The type of the database `model` proxy, which allows tables to be accessed
 * as properties, e.g. `await db.model.artists`.
 */
export type DatabaseModel<Model extends AnyDatabase = AnyDatabase> = {
  [Name in TableName<Model>]: Promise<TableFor<TableFromDatabase<Model, Name>>>
}

export type TableFromDatabase<
  Model extends AnyDatabase,
  TableName extends keyof Model['tables']
> =
  Model['tables'][TableName]

export type ColumnsForMethod<
  Table extends AnyTable,
  Method extends TableMethod
> =
  Table[Method]

export type ColumnsForTableMethod<
  Model extends AnyDatabase,
  TableName extends keyof Model['tables'],
  Method extends TableMethod
> =
  Model['tables'][TableName][Method]



/**
 * An empty options object, used as the default for option type parameters,
 * e.g. `fetchOne<O extends FetchOptions = NoOptions>(...)`.
 */
export type NoOptions = Record<never, never>

/**
 * The type of a row returned from a table, e.g. by `fetchOne()`.
 */
export type TableRow<T extends AnyTable = AnyTable> = ColumnsForMethod<T, RowMethod>

/**
 * The type of a record returned from a table, e.g. by `fetchOneRecord()`.
 * The record proxy allows row columns to be accessed directly on the record.
 */
export type TableRecord<T extends AnyTable = AnyTable> =
  (T extends { recordClass: infer R } ? R : RecordInstance<T>)
  & TableRow<T>
  & TableRelations<T>

/**
 * The result of fetching a relation, as described by a {@link RelationTypeSpec}.
 */
export type RelationResult<R> =
  R extends { type: 'one', table: infer X extends AnyTable }
    ? TableRecord<X>
    : R extends { type: 'any', table: infer X extends AnyTable }
      ? TableRecord<X> | undefined
      : R extends { type: 'many', table: infer X extends AnyTable }
        ? TableRecord<X>[]
        : R extends { type: 'map', table: infer X extends AnyTable, value: infer V extends string }
          ? { [key: string]: TableRow<X>[V] }
          : R extends { type: 'map', table: infer X extends AnyTable }
            ? { [key: string]: TableRecord<X> }
            : unknown

/**
 * The result of `record.relation(name)`.  This is typed for tables with
 * relation types (e.g. generated by the type generator), otherwise `any`.
 */
export type RecordRelation<T extends AnyTable, Name extends string> =
  T extends { relations: infer R extends TableRelationTypes }
    ? Name extends keyof R ? RelationResult<R[Name]> : unknown
    : any

/**
 * The relations on a record for a table, which can be accessed as properties
 * of the record, e.g. `await artist.albums`.
 */
export type TableRelations<T extends AnyTable> =
  T extends { relations: infer R extends TableRelationTypes }
    ? { [Name in keyof R]: Promise<RelationResult<R[Name]>> }
    : Record<never, never>

/**
 * A row, or a record if the options include `record: true`.  Note that the
 * `record` option must be a literal `true` for this to work.
 */
export type FetchResult<T extends AnyTable, O> =
  O extends { record: true } ? TableRecord<T> : TableRow<T>

/**
 * The result of inserting a row: a record if the options include
 * `record: true`, the reloaded row with `reload: true`, otherwise the
 * {@link InsertResult} from the database.
 */
export type InsertOneResult<T extends AnyTable, O> =
  O extends { record: true }
    ? TableRecord<T>
    : O extends { reload: true }
      ? TableRow<T>
      : InsertResult

/**
 * The result of updating a row: the reloaded row with `reload: true`,
 * otherwise the {@link UpdateResult} from the database.
 */
export type UpdateOneResult<T extends AnyTable, O> =
  O extends { reload: true } ? TableRow<T> : UpdateResult

export type FetchOptions = {
  columns?: string | string[]
  orderBy?: OrderColumn
  order?: OrderColumn
  record?: boolean
  pick?: boolean
}
export type InsertOptions = {
  reload?: boolean
  record?: boolean
  pick?: boolean
}
export type UpdateOptions = {
  reload?: boolean
  record?: boolean
  pick?: boolean
}
export type DeleteOptions = {
  // reload?: boolean
  // record?: boolean
  pick?: boolean
}
export type CheckColumnsOptions = FetchOptions & InsertOptions & UpdateOptions & {
  writable?: true
  fixed?: true
}

export type CheckedColumnsData = Record<string, any>
// TODO
export type InsertResult = Record<string, any>
export type UpdateResult = Record<string, any>
export type DeleteResult = Record<string, any>

export type RecordConstructor = new (
  table: TableInstance<any>,
  row: any,
  config?: RecordConfig,
) => RecordInstance<any>
// Custom record classes can define their own configuration options
export type RecordConfig = DebugConfig & { [key: string]: any }


// A relation can be defined as a string, e.g. `id => albums.artist_id`, or an object
export type RelationsConfig = Record<string, string | RelationConfig>
export type RelationType = 'any' | 'one' | 'many' | 'map'
export type RelationArrow = '~>' | '->' | '=>' | '#>'
export type RelationArrowMap = Record<RelationArrow, RelationType>
export type RelationKey = 'table' | 'type' | 'from' | 'to' | 'where' | 'order' | 'key' | 'value' | 'relation'
export type RelationAlias = 'localKey' | 'local_key' | 'remoteKey' | 'remote_key' | 'orderBy' | 'order_by'
export type RelationAliases = Record<RelationAlias, RelationKey>

// tmp hacks
export type RelationWhere = Record<string, any>
export type RelationRecord = { row: Record<string, any> }

export type RelationSpec = {
  name?:  string
  table:  string
  type:   RelationType
  from:   string
  to:     string
  where?: RelationWhere
  order?: string
  key?:   string
  value?: string
  relation?: string
  load?: RelationLoader
}

/**
 * A custom function to load a relation for a record.
 */
export type RelationLoader = (record: RecordInstance) => unknown

/**
 * A function implementing a relation type (one, any, many, map) which
 * fetches the related record(s) for a record.
 */
export type RelationFunction<R = unknown> = (
  record: RecordInstance,
  spec: RelationSpec
) => Promise<R>

/**
 * The result of a `map` relation: records (or a column value from each
 * record) indexed by a key column.
 */
export type RelationMap = { [key: string]: unknown }

export type RelationConfig = Partial<
  RelationSpec & Record<RelationAlias, string>
>

export type QueryArgs = [] | [QueryParams | undefined] | [QueryOptions] | [QueryParams | undefined, QueryOptions | undefined]
export type QueryParams = any[]
// TODO: lock this down
export type QueryOptions = Record<string, any>
export type QueryRow = Record<string, any>

export type SanitizeResultOptions = {
  keys?: string[]
}

/**
 * Options for the `run()` method, which are passed down to the engine.
 */
export type RunOptions = FetchOptions & SanitizeResultOptions & {
  sanitizeResult?: boolean
}

export type ExecuteOptions = SanitizeResultOptions & {
  transact?: { connection: any },
  sanitizeResult?: boolean
}

export type QueryableInstance = InstanceType<typeof Queryable>
export type DatabaseInstance<D extends AnyDatabase = AnyDatabase> = Database<D>
export type EngineInstance = InstanceType<typeof Engine>
export type BuilderInstance = InstanceType<typeof Builder>
export type QueryInstance = InstanceType<typeof Query>
export type TablesInstance<D extends AnyDatabase = AnyDatabase> = InstanceType<typeof Tables<D>>
export type TableInstance<T extends AnyTable = AnyTable> = Table<T>
export type RecordInstance<T extends AnyTable = AnyTable> = RecordClass<T>
export type TransactionInstance = InstanceType<typeof Transaction>

/**
 * The database object passed to the code run in a transaction.  It's a
 * proxy for the database which runs all queries in the transaction.
 */
export type TransactionDatabase<D extends AnyDatabase = AnyDatabase> = DatabaseInstance<D> & {
  transact: TransactionInstance
  commit:   () => Promise<void>
  rollback: () => Promise<void>
}

/**
 * The function passed to `transaction()`, which is called with the
 * transaction database and the `commit()` and `rollback()` functions.
 */
export type TransactionCode<D extends AnyDatabase = AnyDatabase> = (
  db: TransactionDatabase<D>,
  commit: () => Promise<void>,
  rollback: () => Promise<void>
) => unknown
export type Stringable = string | number | boolean
