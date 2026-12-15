import { TableActions, TablesConfig } from '../types'
/*
 * Generated types for a database specification
 */
export type DatabaseTypes = {
  databaseTypeName: string,
  tablesTypes: TablesTypes
  /** type imports for custom table and record classes */
  imports?: string[]
}

/*
 * Record mapping a table name to the {@link TableTypes} generated for that table.
 */
export type TablesTypes = Record<string, TableTypes>

/**
 * Generated types for a particular table.
 */
export type TableTypes = {
  table: string,
  tableType: string
  rowType: string
  typeNames: TableTypeNames
  actionTypes: TableActionTypes
  /** names of the other tables that the table's relations refer to */
  relatedTables: string[]
  /** type imports for the table's custom table and record classes */
  imports: string[]
}

/**
 * Generated names for different parts of a table type.
 */
export type TableTypeNames = {
  table: string,
  row:   string,
  actions: TableActionTypeNames
}

// /**
//  * The basic actions on a table.
//  */
// export type TableActions = 'select' | 'insert' | 'update' | 'delete'

/**
 * Record mapping {@link TableActions} (e.g. `select`, `insert`, etc.) to the
 * name of the type generated for that action, e.g. `AlbumsTableInsertColumns`
 */
export type TableActionTypeNames = Record<TableActions, string>

/**
 * Record mapping {@link TableActions} (e.g. `select`, `insert`, etc.) to the
 * full generated type for the parameters passed to the method implementing
 * that action.
 */
export type TableActionTypes = Record<TableActions, string>

/**
 * Specification of a column used to generate a type for a table.
 */
export type TableColumnSpec = {
  name:     string
  optional: boolean
  type:     string
}

/**
 * Array of {@link TableColumnSpec} column specifications used to generate
 * a type for a table.
 */
export type TableColumnSpecs = TableColumnSpec[]

/**
 * Record mapping {@link TableActions} names to {@link TableColumnSpecs} arrays
 * containing specifications for all columns.
 */
export type TableActionsColumnSpecs = Record<TableActions, TableColumnSpecs>

/**
 * Record mapping table names to the {@link TableActionsColumnSpecs} mappings
 * for the actions on that table.
 */
export type TablesActionsColumnSpecs = Record<string, TableActionsColumnSpecs>

/**
 * Type for a utility function to generate a type name.
 */
export type TypeNameGenerator = (name: string) => string

export type MethodTypeNameGenerator = (prefix: string, action: string, suffix?: string) => string

/**
 * Type for a utility function to generate a type name for an action on a table.
 */
export type ColumnsTypeNameGenerator = (prefix: string, action: string) => string

/**
 * The database schema that types are generated from.  This is the same
 * configuration that is passed to `connect()`.  Anything other than the
 * `tables` (e.g. the database connection details) is ignored.
 */
export type TypeGenSchema = {
  tables?: TablesConfig
}

/**
 * The module that defines a class: a module path for a default export, or an
 * object with the module path and the name of the export.
 */
export type ClassModule = string | { module: string, export: string }

/**
 * Record mapping table names to the {@link ClassModule} defining a class.
 */
export type ClassModules = Record<string, ClassModule>

/**
 * Options that can be passed to various type generating functions.
 */
export type TypeGenOptions = {
  /**
   * The name of the database used to generate the database type name,
   * e.g. `music` for `MusicDatabase`.
   */
  name?: string
  /**
   * The database type name, e.g. `MusicDatabase`.  This takes precedence
   * over `name`.
   */
  typeName?: string
  /**
   * Custom table classes, mapping table names to the module that defines
   * the class, relative to the output file, e.g. `{ orders: './Orders' }`.
   * The generated table type includes the class so that `db.table('orders')`
   * returns it.
   */
  tableClasses?: ClassModules
  /**
   * Custom record classes, mapping table names to the module that defines
   * the class, relative to the output file, e.g. `{ orders: './Order' }`.
   * The generated table type includes the class so that records for the
   * table include its methods.
   */
  recordClasses?: ClassModules
  databaseTypeNameGenerator?: TypeNameGenerator
  tableTypeNameGenerator?: TypeNameGenerator
  tableMethodTypeNameGenerator?: MethodTypeNameGenerator
  tableColumnsTypeNameGenerator?: ColumnsTypeNameGenerator
}


export type OutputTypesConfig = {
  /**
   * The warning comment at the start of each generated file.
   */
  warning?: string
}

/**
 * Type for a function that returns the name of the file (without the
 * extension) that the types for a table are written to.
 */
export type TableFileNameGenerator = (table: string) => string

/**
 * Options for generating the types as one file per table.
 */
export type OutputFilesConfig = OutputTypesConfig & {
  /**
   * The name of the index file which re-exports the types from the table
   * files and defines the database type.  Defaults to `index.ts`.
   */
  indexFile?: string
  /**
   * The extension added to the relative imports between generated files,
   * e.g. `.ts` or `.js`.  Defaults to none.
   */
  importExtension?: string
  /**
   * A function returning the name of the file (without the extension) for
   * a table.  Defaults to the table name.
   */
  tableFileName?: TableFileNameGenerator
}

/**
 * Options for the {@link typegen} function.
 */
export type TypeGenConfig = TypeGenOptions & OutputFilesConfig & {
  /**
   * The file to write the generated types to.
   */
  outputFile?: string
  /**
   * The directory to write the generated types to, as one file per table
   * and an index file.  This can't be used with `outputFile`.
   */
  outputDir?: string
}

/**
 * Record mapping the names of generated files to their contents.
 */
export type TypeGenFiles = Record<string, string>


