import { writeFile } from 'node:fs/promises'
import { generateDatabaseTypes } from './Generate'
import { outputDatabaseTypes } from './Output'
import { TypeGenConfig, TypeGenSchema } from './types'

/**
 * Generate Typescript types for a database schema.  The schema is the same
 * configuration passed to `connect()`.  The generated types are returned as
 * a string, and written to the `outputFile` if specified.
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
  const types  = generateDatabaseTypes(schema, config)
  const output = outputDatabaseTypes(types, config)
  if (config.outputFile) {
    await writeFile(config.outputFile, output)
  }
  return output
}

export default typegen
