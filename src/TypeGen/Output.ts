import { fail } from '@abw/badger-utils'
import {
  DatabaseTypes, OutputFilesConfig, OutputTypesConfig, TableFileNameGenerator,
  TablesTypes, TableTypes, TypeGenFiles
} from './types'

export const WARNING = [
  '//==========================================================================',
  '// WARNING:',
  '//   These types are generated automatically from the database schema.',
  '//   Any changes you make here may be lost.',
  '//==========================================================================',
  ''
].join("\n")

export const DEFAULT_INDEX_FILE = 'index.ts'

export const defaultTableFileName: TableFileNameGenerator = table => table

export const outputDatabaseTypes = (
  types: DatabaseTypes,
  options: OutputTypesConfig = { }
) => {
  const { warning = WARNING } = options
  const imports = types.imports || [ ]
  return [
    warning,
    ...(imports.length ? [ ...imports, '' ] : [ ]),
    outputTablesTypes(types.tablesTypes),
    outputDatabaseType(types, options)
  ].join('\n')
}

export const outputTablesTypes = (
  tablesTypes: TablesTypes
) => {
  return Object.values(tablesTypes).map(
    tableType => outputTableTypes(tableType)
  ).join('\n')
}

export const outputTableTypes = (
  tableTypes: TableTypes
) => {
  return [
    '//---------------------------------------------------------------------------',
    `// Table: ${tableTypes.table}`,
    '//---------------------------------------------------------------------------',
    ...Object.values(tableTypes.actionTypes),
    tableTypes.rowType,
    tableTypes.tableType,
    ''
  ].join('\n')
}

export const outputDatabaseType = (
  types: DatabaseTypes,
  _options: OutputTypesConfig = { }
) => {
  return [
    '//---------------------------------------------------------------------------',
    `// Database`,
    '//---------------------------------------------------------------------------',
    `export interface ${types.databaseTypeName} {`,
    `  tables: {`,
    ...Object.values(types.tablesTypes).map(
      tableType => `    ${tableType.table}: ${tableType.typeNames.table}`,
    ),
    '  }',
    '}',
    ''
  ].join('\n')
}

//--------------------------------------------------------------------------
// One file per table
//--------------------------------------------------------------------------
/**
 * Generate the contents of the files for the types, with one file for each
 * table and an index file which re-exports them all and defines the
 * database type.  Returns an object mapping file names to their contents.
 */
export const outputDatabaseTypesFiles = (
  types: DatabaseTypes,
  options: OutputFilesConfig = { }
): TypeGenFiles => {
  const { indexFile = DEFAULT_INDEX_FILE } = options
  const files: TypeGenFiles = { }
  for (const tableTypes of Object.values(types.tablesTypes)) {
    const file = `${tableFileModule(tableTypes.table, options)}.ts`
    if (file === indexFile || files[file] !== undefined) {
      fail(`Duplicate file name for the ${tableTypes.table} table: ${file}`)
    }
    files[file] = outputTableFile(tableTypes, types.tablesTypes, options)
  }
  files[indexFile] = outputIndexFile(types, options)
  return files
}

/**
 * Generate the contents of the file for a table.  It imports the types for
 * related tables from their files, and any custom table and record classes.
 */
export const outputTableFile = (
  tableTypes: TableTypes,
  tablesTypes: TablesTypes,
  options: OutputFilesConfig = { }
) => {
  const { warning = WARNING } = options
  const imports = [
    ...tableTypes.imports,
    ...tableTypes.relatedTables.map(
      table => outputTableTypeImport(table, tablesTypes, options)
    )
  ]
  return [
    warning,
    ...(imports.length ? [ ...imports, '' ] : [ ]),
    outputTableTypes(tableTypes),
  ].join('\n')
}

/**
 * Generate the contents of the index file which re-exports the types from
 * the table files and defines the database type.
 */
export const outputIndexFile = (
  types: DatabaseTypes,
  options: OutputFilesConfig = { }
) => {
  const { warning = WARNING } = options
  const tables = Object.keys(types.tablesTypes)
  return [
    warning,
    ...tables.map(
      table => `export type * from '${tableImportPath(table, options)}'`
    ),
    '',
    ...tables.map(
      table => outputTableTypeImport(table, types.tablesTypes, options)
    ),
    '',
    outputDatabaseType(types, options)
  ].join('\n')
}

/**
 * Generate an import for the table type of a table from its file, e.g.
 * `import type { AlbumsTable } from './albums'`.
 */
export const outputTableTypeImport = (
  table: string,
  tablesTypes: TablesTypes,
  options: OutputFilesConfig = { }
) => {
  const tableTypes = tablesTypes[table]
    || fail(`No types generated for the ${table} table`)
  return `import type { ${tableTypes.typeNames.table} } from '${tableImportPath(table, options)}'`
}

const tableFileModule = (
  table: string,
  options: OutputFilesConfig
) => (options.tableFileName || defaultTableFileName)(table)

const tableImportPath = (
  table: string,
  options: OutputFilesConfig
) => `./${tableFileModule(table, options)}${options.importExtension || ''}`
