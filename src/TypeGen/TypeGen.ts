import { readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fail } from '@abw/badger-utils'
import { generateDatabaseTypes } from './Generate'
import { outputDatabaseTypes, outputDatabaseTypesFiles, DEFAULT_INDEX_FILE, WARNING } from './Output'
import { TypeGenConfig, TypeGenFiles, TypeGenSchema } from './types'

/**
 * Generate Typescript types for a database schema.  The schema is the same
 * configuration passed to `connect()`.  The generated types are returned as
 * a string, and written to the `outputFile` if specified.
 *
 * If `outputDir` is specified instead then the types are written to that
 * directory as one file per table and an index file (see
 * {@link typegenFiles}).  Any files left over from a previous run (e.g. for
 * a table that has since been removed) are deleted.  The contents of the
 * index file are returned.
 * @example
 * await typegen(
 *   { tables: { artists: { columns: 'id name:required' } } },
 *   { name: 'music', outputFile: 'src/music-types.ts' }
 * )
 */
export const typegen = async (
  schema: TypeGenSchema,
  config: TypeGenConfig = { }
): Promise<string> => {
  if (config.outputFile && config.outputDir) {
    fail('Cannot specify both outputFile and outputDir for typegen()')
  }
  if (config.outputDir) {
    const files = typegenFiles(schema, config)
    await writeTypeGenFiles(config.outputDir, files, config)
    return files[config.indexFile || DEFAULT_INDEX_FILE] as string
  }
  const types  = generateDatabaseTypes(schema, config)
  const output = outputDatabaseTypes(types, config)
  if (config.outputFile) {
    await writeFile(config.outputFile, output)
  }
  return output
}

/**
 * Generate Typescript types for a database schema as one file per table
 * and an index file which re-exports them all and defines the database
 * type.  Returns an object mapping file names to their contents.
 * @example
 * const files = typegenFiles(
 *   { tables: { artists: { columns: 'id name:required' } } },
 *   { name: 'music', importExtension: '.js' }
 * )
 * // { 'artists.ts': '...', 'index.ts': '...' }
 */
export const typegenFiles = (
  schema: TypeGenSchema,
  config: TypeGenConfig = { }
): TypeGenFiles =>
  outputDatabaseTypesFiles(generateDatabaseTypes(schema, config), config)

/**
 * Write the generated files to a directory, creating it if necessary.
 * Files that are unchanged aren't written.  Any other `.ts` files in the
 * directory that start with the warning comment are deleted, so that files
 * generated for tables that no longer exist don't get left behind.  Other
 * files are left alone.  If the warning is empty then no files are deleted.
 */
export const writeTypeGenFiles = async (
  dir: string,
  files: TypeGenFiles,
  config: TypeGenConfig = { }
) => {
  const { warning = WARNING } = config
  const changed  = { ...files }
  await mkdir(dir, { recursive: true })
  const existing = await readdir(dir, { withFileTypes: true })
  for (const entry of existing) {
    if (! entry.isFile() || ! entry.name.endsWith('.ts')) {
      continue
    }
    const path    = join(dir, entry.name)
    const content = await readFile(path, 'utf8')
    if (Object.hasOwn(files, entry.name)) {
      if (content === files[entry.name]) {
        delete changed[entry.name]
      }
    }
    else if (warning.trim() && content.startsWith(warning)) {
      await rm(path)
    }
  }
  for (const [name, content] of Object.entries(changed)) {
    await writeFile(join(dir, name), content)
  }
}

export default typegen
