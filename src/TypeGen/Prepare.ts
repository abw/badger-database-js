import { fail, isString } from '@abw/badger-utils'
import { TableColumn, TableSpec, TablesSpec } from '../types'
import { prepareColumns, prepareKeys, throwColumnValidationError } from '../Utils'
import { TableColumnSpecs, TableActionsColumnSpecs, TablesActionsColumnSpecs } from './types'

/**
 * Returns the Typescript type for a column.  This is the `type` specified
 * for the column, defaulting to `string`.  If the column has a list of
 * `values` then a union type is generated from them, e.g. `'a' | 'b'`, or
 * `1 | 2` for a column with `type=number`.  If the column is `nullable`
 * then `| null` is added, e.g. `string | null`.
 */
export const prepareColumnType = (
  table: string,
  name: string,
  column: Partial<TableColumn>
): string => {
  const type = prepareColumnBaseType(table, name, column)
  if (! column.nullable) {
    return type
  }
  // a function type must be in parentheses, e.g. `(() => void) | null`,
  // otherwise the null is part of the function's return type
  return type.includes('=>')
    ? `(${type}) | null`
    : `${type} | null`
}

/**
 * Returns the Typescript type for a column without any `| null` for a
 * nullable column.
 */
export const prepareColumnBaseType = (
  table: string,
  name: string,
  column: Partial<TableColumn>
): string => {
  const { type, values } = column
  if (values === undefined) {
    return type || 'string'
  }
  // values can be an array, or a string of values separated by '|', commas or
  // whitespace.  Note that the short form for table columns (e.g.
  // 'id genre:values=rock|metal') must use '|' because the column string is
  // split on commas and whitespace.
  const list = isString(values)
    ? values.split(/[\s,|]+/).filter( value => value.length )
    : values
  if (! list.length) {
    fail(`No values specified for the ${table}.${name} column`)
  }
  if (! type || type === 'string') {
    // quote each value, escaping any backslashes or single quotes
    return list.map(
      value => `'${value.replace(/[\\']/g, '\\$&')}'`
    ).join(' | ')
  }
  if (type === 'number') {
    const invalid = list.filter( value => isNaN(Number(value)) )
    if (invalid.length) {
      fail(`Invalid number value for the ${table}.${name} column: ${invalid.join(', ')}`)
    }
    return list.join(' | ')
  }
  return fail(`Values can only be specified for string or number columns, not ${type} (${table}.${name})`)
}

export const prepareTablesActionsColumnSpecs = (
  tables: TablesSpec
): TablesActionsColumnSpecs =>
  Object.entries(tables).reduce(
    (tableTypes, [table, spec]) => {
      tableTypes[table] = prepareTableActionsColumnSpecs(table, spec)
      return tableTypes
    },
    { } as TablesActionsColumnSpecs
  )

/**
 * Prepare the column specifications for the type of a row returned from a
 * table.  Required columns and key columns (including the id) are always
 * present in a row fetched from the database, so they're not optional.
 */
export const prepareTableColumnSpecs = (
  table: string,
  spec: TableSpec
): TableColumnSpecs => {
  const columns  = prepareColumns(table, spec.columns)
  const { keys } = prepareKeys(table, spec, columns)

  return Object.entries(columns).reduce(
    (columns, [name, column]) => {
      const { required=false } = column
      const type = prepareColumnType(table, name, column)
      columns.push({ name, type, optional: ! required && ! keys.includes(name) })
      return columns
    },
    [ ] as TableColumnSpecs
  )
}


export const prepareTableActionsColumnSpecs = (
  table: string,
  spec: TableSpec
): TableActionsColumnSpecs => {
  const columns = prepareColumns(table, spec.columns)
  const { keys } = prepareKeys(table, spec, columns)

  const insertColumns = Object.entries(columns).reduce(
    (columns, [name, column]) => {
      const { readonly=false, required=false } = column
      const type = prepareColumnType(table, name, column)
      if (! readonly) {
        columns.push({ name, type, optional: ! required })
      }
      return columns
    },
      [ ] as TableColumnSpecs
  )

  const updateColumns = Object.entries(columns).reduce(
    (columns, [name, column]) => {
      const { readonly=false, fixed=false } = column
      const type = prepareColumnType(table, name, column)
      if (! readonly && ! fixed) {
        columns.push({ name, type, optional: true })
      }
      return columns
    },
      [ ] as TableColumnSpecs
  )

  const selectColumns = Object.entries(columns).reduce(
    (columns, [name, column]) => {
      const type = prepareColumnType(table, name, column)
      columns.push({ name, type, optional: true })
      return columns
    },
      [ ] as TableColumnSpecs
  )

  const deleteColumns = keys.reduce(
    (deleteColumns, name: string) => {
      const column = columns[name]
          || throwColumnValidationError(
            'invalidKey', { table, key: name }
          )
      const type = prepareColumnType(table, name, column)
      deleteColumns.push({ name, type, optional: false })
      return deleteColumns
    },
      [ ] as TableColumnSpecs
  )

  return {
    insert: insertColumns,
    update: updateColumns,
    select: selectColumns,
    delete: deleteColumns,
  }
}
