import { snakeToStudlyPreserveCase } from '@/Utils/Case'
import { fail, isFunction } from '@abw/badger-utils'
import { TableSpec, TablesConfig } from '../types'
import { prepareTableActionsColumnSpecs, prepareTableColumnSpecs } from './Prepare'
import {
  ColumnsTypeNameGenerator,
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
  return {
    databaseTypeName: generateDatabaseTypeName(options),
    tablesTypes: generateTablesTypes(schema.tables || { }, options)
  }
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
  return Object.entries(tables).reduce(
    (tts, [name, spec]) => {
      if (isFunction(spec)) {
        fail(`Cannot generate types for the ${name} table which is defined as a class`)
      }
      tts[name] = generateTableTypes(name, spec as TableSpec, options)
      return tts
    },
    { } as TablesTypes
  )
}

export const generateTableTypes = (
  tableName: string,
  tableSpec: TableSpec,
  options: TypeGenOptions = { }
): TableTypes => {
  const typeNames = generateTableTypeNames(tableName, options)
  const tableType = generateTableType(typeNames)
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
    actionTypes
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
      types[action] = generateTableActionType(actionNames[action], spec)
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
  typeNames: TableTypeNames
) => {
  // console.log(`tableType ${name}: `, actionTypes)
  const actions = Object.entries(typeNames.actions).map(
    ([action, type]) => `  ${action}: ${type}`
  )
  const row = `  row:    ${typeNames.row}`

  return [
    `export type ${typeNames.table} = {`,
    ...actions,
    row,
    `}`
  ].join('\n')
}
