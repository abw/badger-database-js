import { snakeToStudlyPreserveCase } from '@/Utils/Case'
import { fail, isFunction, isString } from '@abw/badger-utils'
import { RelationConfig, TableActions, TableSpec, TablesConfig } from '../types'
import { relationConfig } from '../Utils/Relation'
import { prepareTableActionsColumnSpecs, prepareTableColumnSpecs } from './Prepare'
import {
  ClassModule, ColumnsTypeNameGenerator,
  DatabaseTypes, MethodTypeNameGenerator, TableActionsColumnSpecs, TypeGenSchema,
  TableActionTypes, TableColumnSpecs, TablesTypes, TableTypeNames, TableTypes, TypeGenOptions,
  TypeNameGenerator
} from './types'

export const defaultDatabaseTypeNameGenerator: TypeNameGenerator = name =>
  `${snakeToStudlyPreserveCase(name)}Database`

export const defaultTableTypeNameGenerator: TypeNameGenerator = name =>
  `${snakeToStudlyPreserveCase(name)}Table`

export const defaultTableMethodTypeNameGenerator: MethodTypeNameGenerator = (
  prefix: string,
  method: string,
  suffix: string = ''
) =>
  `${prefix}${snakeToStudlyPreserveCase(method)}${suffix}`

export const defaultTableColumnsTypeNameGenerator: ColumnsTypeNameGenerator = (
  prefix: string,
  action: string,
) =>
  defaultTableMethodTypeNameGenerator(prefix, action, 'Columns')

//--------------------------------------------------------------------------
// Database
//--------------------------------------------------------------------------
export const generateDatabaseTypes = (
  schema: TypeGenSchema,
  options: TypeGenOptions = { }
): DatabaseTypes => {
  const tables = schema.tables || { }
  return {
    databaseTypeName: generateDatabaseTypeName(options),
    tablesTypes: generateTablesTypes(tables, options),
    imports: generateClassImports(Object.keys(tables), options),
  }
}

//--------------------------------------------------------------------------
// Custom table and record classes
//--------------------------------------------------------------------------
/**
 * Generate the name used for a custom table class in the generated types,
 * e.g. `OrdersTableClass`.
 */
export const generateTableClassTypeName = (
  table: string,
  options: TypeGenOptions = { }
) =>
  `${generateTableTypeNames(table, options).table}Class`

/**
 * Generate the name used for a custom record class in the generated types,
 * e.g. `OrdersTableRecordClass`.
 */
export const generateRecordClassTypeName = (
  table: string,
  options: TypeGenOptions = { }
) =>
  `${generateTableTypeNames(table, options).table}RecordClass`

/**
 * Generate a type import for a class, e.g.
 * `import type OrdersTableClass from './Orders'`.
 */
export const generateClassImport = (
  typeName: string,
  classModule: ClassModule
) =>
  isString(classModule)
    ? `import type ${typeName} from '${classModule}'`
    : `import type { ${classModule.export} as ${typeName} } from '${classModule.module}'`

/**
 * Generate the type imports for the `tableClasses` and `recordClasses`
 * options.  Throws an error if a class is specified for a table that isn't
 * in the schema.
 */
export const generateClassImports = (
  tableNames: string[],
  options: TypeGenOptions = { }
): string[] => {
  const { tableClasses = { }, recordClasses = { } } = options
  const imports: string[] = [ ]
  for (const [classes, option, typeName] of [
    [tableClasses,  'tableClasses',  generateTableClassTypeName],
    [recordClasses, 'recordClasses', generateRecordClassTypeName],
  ] as const) {
    for (const [table, classModule] of Object.entries(classes)) {
      if (! tableNames.includes(table)) {
        fail(`Invalid table specified in ${option}: ${table}`)
      }
      imports.push(generateClassImport(typeName(table, options), classModule))
    }
  }
  return imports
}

/**
 * Generate the type imports for the custom table and record classes, if
 * any, of a single table.
 */
export const generateTableClassImports = (
  table: string,
  options: TypeGenOptions = { }
): string[] => {
  const tableClass  = options.tableClasses?.[table]
  const recordClass = options.recordClasses?.[table]
  return [
    ...(tableClass
      ? [ generateClassImport(generateTableClassTypeName(table, options), tableClass) ] : [ ]),
    ...(recordClass
      ? [ generateClassImport(generateRecordClassTypeName(table, options), recordClass) ] : [ ]),
  ]
}

export const generateDatabaseTypeName = (
  options: TypeGenOptions = { }
): string => {
  const {
    name,
    typeName,
    databaseTypeNameGenerator = defaultDatabaseTypeNameGenerator,
  } = options
  return typeName
    || (name && databaseTypeNameGenerator(name))
    || fail('No name or typeName specified for the database type')
}

//--------------------------------------------------------------------------
// Tables
//--------------------------------------------------------------------------
export const generateTablesTypes = (
  tables: TablesConfig,
  options?: TypeGenOptions
): TablesTypes => {
  const tableNames = Object.keys(tables)
  return Object.entries(tables).reduce(
    (tts, [name, spec]) => {
      if (isFunction(spec)) {
        fail(`Cannot generate types for the ${name} table which is defined as a class`)
      }
      tts[name] = generateTableTypes(name, spec as TableSpec, options, tableNames)
      return tts
    },
    { } as TablesTypes
  )
}

export const generateTableTypes = (
  tableName: string,
  tableSpec: TableSpec,
  options: TypeGenOptions = { },
  tableNames?: string[]
): TableTypes => {
  const typeNames = generateTableTypeNames(tableName, options)
  const relations = generateTableRelationTypes(tableName, tableSpec, options, tableNames)
  const classes   = [
    ...(options.tableClasses?.[tableName]
      ? [ `tableClass: ${generateTableClassTypeName(tableName, options)}` ] : [ ]),
    ...(options.recordClasses?.[tableName]
      ? [ `recordClass: ${generateRecordClassTypeName(tableName, options)}` ] : [ ]),
  ]
  const tableType = generateTableType(typeNames, relations, classes)
  const rowType   = generateTableActionType(
    typeNames.row,
    prepareTableColumnSpecs(tableName, tableSpec)
  )
  const actionTypes = generateTableActionsTypes(
    typeNames,
    prepareTableActionsColumnSpecs(tableName, tableSpec)
  )
  return {
    table: tableName,
    tableType,
    rowType,
    typeNames,
    actionTypes,
    relatedTables: generateTableRelatedTables(tableName, tableSpec, tableNames),
    imports: generateTableClassImports(tableName, options),
  }
}

export const generateTableTypeNames = (
  table: string,
  options: TypeGenOptions = { }
): TableTypeNames => {
  const {
    tableTypeNameGenerator = defaultTableTypeNameGenerator,
    tableMethodTypeNameGenerator = defaultTableMethodTypeNameGenerator,
    tableColumnsTypeNameGenerator = defaultTableColumnsTypeNameGenerator
  } = options
  const tableType = tableTypeNameGenerator(table)
  return {
    table:  tableType,
    row:    tableMethodTypeNameGenerator(tableType, 'row'),
    actions: {
      insert: tableColumnsTypeNameGenerator(tableType, 'insert'),
      update: tableColumnsTypeNameGenerator(tableType, 'update'),
      select: tableColumnsTypeNameGenerator(tableType, 'select'),
      delete: tableColumnsTypeNameGenerator(tableType, 'delete'),
    }
  }
}

//--------------------------------------------------------------------------
// Actions
//--------------------------------------------------------------------------
export const generateTableActionsTypes = (
  typeNames: TableTypeNames,
  actions: TableActionsColumnSpecs,
): TableActionTypes => {
  const actionNames = typeNames.actions
  return Object.entries(actions).reduce(
    (types, [action, spec]) => {
      const name = action as TableActions
      types[name] = generateTableActionType(actionNames[name], spec)
      return types
    },
    { } as TableActionTypes
  )
}

export const generateTableActionType = (
  name: string,
  types: TableColumnSpecs
) => [
  `export type ${name} = {`,
  ...types.map(
    spec => `  ${spec.name}${spec.optional ? '?' : ''}: ${spec.type}`
  ),
  `}`
].join('\n')

export const generateTableType = (
  typeNames: TableTypeNames,
  relations: string[] = [ ],
  classes: string[] = [ ]
) => {
  const actions = Object.entries(typeNames.actions).map(
    ([action, type]) => `  ${action}: ${type}`
  )
  const row = `  row:    ${typeNames.row}`

  return [
    `export type ${typeNames.table} = {`,
    ...actions,
    row,
    ...(
      relations.length
        ? [ '  relations: {', ...relations.map( r => `    ${r}` ), '  }' ]
        : [ ]
    ),
    ...classes.map( c => `  ${c}` ),
    `}`
  ].join('\n')
}

//--------------------------------------------------------------------------
// Relations
//--------------------------------------------------------------------------
type PreparedRelation = {
  name:     string
  relation: RelationConfig
  /** the related table, if the relation is known */
  table?:   string
}

/**
 * Prepare the relations defined for a table.  A relation is known if it
 * doesn't have a custom `load` function and refers to a table in the schema
 * (as listed in `tableNames`).
 */
const prepareTableRelations = (
  tableName: string,
  tableSpec: TableSpec,
  tableNames?: string[]
): PreparedRelation[] =>
  Object.entries(tableSpec.relations || { }).map(
    ([name, config]) => {
      // copy the config because relationConfig() modifies it
      const relation = relationConfig(
        tableName, name,
        isString(config) ? config : { ...config } as RelationConfig
      )
      const known = ! relation.load
        && relation.table
        && (! tableNames || tableNames.includes(relation.table))
      return known
        ? { name, relation, table: relation.table }
        : { name, relation }
    }
  )

/**
 * Generate the types for the relations defined for a table, e.g.
 * `albums: { type: 'many', table: AlbumsTable }`.  Relations with a custom
 * `load` function, or to tables that aren't in the schema (as listed in
 * `tableNames`), have a type of `unknown`.
 */
export const generateTableRelationTypes = (
  tableName: string,
  tableSpec: TableSpec,
  options: TypeGenOptions = { },
  tableNames?: string[]
): string[] =>
  prepareTableRelations(tableName, tableSpec, tableNames).map(
    ({ name, relation, table: related }) => {
      if (! related) {
        return `${name}: { type: 'unknown' }`
      }
      const table = generateTableTypeNames(related, options).table
      const value = relation.type === 'map' && relation.value
        ? `, value: '${relation.value}'`
        : ''
      return `${name}: { type: '${relation.type}', table: ${table}${value} }`
    }
  )

/**
 * Return the names of the other tables whose types are used in the types
 * for the relations of a table, in the order they're first used.  The table
 * itself isn't included.
 */
export const generateTableRelatedTables = (
  tableName: string,
  tableSpec: TableSpec,
  tableNames?: string[]
): string[] => [
  ...new Set(
    prepareTableRelations(tableName, tableSpec, tableNames)
      .map( ({ table }) => table )
      .filter( (table): table is string => Boolean(table) && table !== tableName )
  )
]
