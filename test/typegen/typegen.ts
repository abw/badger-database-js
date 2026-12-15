import { expect, test } from 'vitest'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { typegen, typegenFiles } from '@/src/index'
import { schema, typegenConfig, typegenFilesConfig } from '@/test/typescript/types/schema'

const typesFile = new URL('../typescript/types/types.ts', import.meta.url).pathname
const typesDir  = new URL('../typescript/types/files/', import.meta.url).pathname
const outputDir = new URL('../../tmp/typegen/', import.meta.url).pathname

test( 'generated types in test/typescript/types/types.ts are up to date',
  async () => {
    // If this fails then run test/typescript/types/00_generate.ts to
    // regenerate the types after changing the schema or the type generator
    const output = await typegen(schema, typegenConfig)
    const types  = await readFile(typesFile, 'utf8')
    expect(output).toBe(types)
  }
)

test( 'generated types in test/typescript/types/files are up to date',
  async () => {
    // If this fails then run test/typescript/types/00_generate.ts
    const files = typegenFiles(schema, typegenFilesConfig)
    expect(Object.keys(files)).toStrictEqual(
      ['users.ts', 'artists.ts', 'albums.ts', 'index.ts']
    )
    for (const [name, content] of Object.entries(files)) {
      expect(await readFile(`${typesDir}/${name}`, 'utf8')).toBe(content)
    }
  }
)

test( 'typegen() writes the output file',
  async () => {
    await mkdir(outputDir, { recursive: true })
    const outputFile = `${outputDir}/music.ts`
    await rm(outputFile, { force: true })
    const output = await typegen(
      { tables: { artists: { columns: 'id name:required' } } },
      { name: 'music', outputFile }
    )
    expect(await readFile(outputFile, 'utf8')).toBe(output)
    expect(output).toMatch('export interface MusicDatabase {')
  }
)

test( 'typegen() with typeName',
  async () => {
    const output = await typegen(
      { tables: { artists: { columns: 'id name' } } },
      { typeName: 'MyMusic' }
    )
    expect(output).toMatch('export interface MyMusic {')
  }
)

test( 'typegen() ignores connection details in the schema',
  async () => {
    const output = await typegen(
      {
        database: 'sqlite:memory',
        tables: { artists: { columns: 'id name' } }
      } as Parameters<typeof typegen>[0],
      { name: 'music' }
    )
    expect(output).toMatch('export interface MusicDatabase {')
  }
)

test( 'typegen() without a name',
  async () => {
    await expect(
      typegen({ tables: { artists: { columns: 'id name' } } })
    ).rejects.toThrow('No name or typeName specified for the database type')
  }
)

test( 'typegen() with a table class',
  async () => {
    class Artists { }
    await expect(
      typegen(
        // @ts-expect-error: table classes aren't valid table configurations here
        { tables: { artists: Artists } },
        { name: 'music' }
      )
    ).rejects.toThrow('Cannot generate types for the artists table which is defined as a class')
  }
)
