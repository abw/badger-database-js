import { expect, test } from 'vitest'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { typegen, typegenFiles, WARNING } from '@/src/index'

const outputDir = new URL('../../tmp/typegen/files/', import.meta.url).pathname

// users and posts refer to each other, and users has a relation to itself
const schema = {
  tables: {
    users: {
      columns: 'id:readonly:type=number name:required manager_id:type=number',
      relations: {
        posts:   'id => posts.user_id',
        manager: 'manager_id -> users.id',
        reports: 'id => users.manager_id',
        notes:   { load: async () => [ ] },
      }
    },
    posts: {
      columns: 'id:readonly:type=number user_id:required:type=number title:required',
      relations: {
        author: 'user_id -> users.id',
      }
    },
    tags: {
      columns: 'id:readonly:type=number name:required',
    }
  }
} as const

test( 'typegenFiles() returns a file for each table and an index',
  () => {
    const files = typegenFiles(schema, { name: 'blog' })
    expect(Object.keys(files)).toStrictEqual(
      ['users.ts', 'posts.ts', 'tags.ts', 'index.ts']
    )
  }
)

test( 'typegenFiles() table file imports related tables',
  () => {
    const files = typegenFiles(schema, { name: 'blog' })
    const users = files['users.ts'] as string
    expect(users.startsWith(WARNING)).toBe(true)
    // one import for posts, none for the relation to itself or for the
    // relation with a load function
    expect(users).toMatch(
      `${WARNING}\nimport type { PostsTable } from './posts'\n\n` +
      '//---------------------------------------------------------------------------\n' +
      '// Table: users\n'
    )
    expect(users).not.toMatch(`from './users'`)
    expect(users).toMatch('export type UsersTable = {')
    expect(users).toMatch('    posts: { type: \'many\', table: PostsTable }')
    expect(users).toMatch('    manager: { type: \'one\', table: UsersTable }')
    expect(users).not.toMatch('PostsTableRow =')
    expect(files['posts.ts']).toMatch(`import type { UsersTable } from './users'\n`)
    // no imports at all
    expect(files['tags.ts']).toMatch(`${WARNING}\n//------`)
  }
)

test( 'typegenFiles() index file',
  () => {
    const files = typegenFiles(schema, { name: 'blog' })
    expect(files['index.ts']).toBe(
      WARNING + '\n' +
      `export type * from './users'\n` +
      `export type * from './posts'\n` +
      `export type * from './tags'\n` +
      '\n' +
      `import type { UsersTable } from './users'\n` +
      `import type { PostsTable } from './posts'\n` +
      `import type { TagsTable } from './tags'\n` +
      '\n' +
      '//---------------------------------------------------------------------------\n' +
      '// Database\n' +
      '//---------------------------------------------------------------------------\n' +
      'export interface BlogDatabase {\n' +
      '  tables: {\n' +
      '    users: UsersTable\n' +
      '    posts: PostsTable\n' +
      '    tags: TagsTable\n' +
      '  }\n' +
      '}\n'
    )
  }
)

test( 'typegenFiles() with importExtension, tableFileName and indexFile',
  () => {
    const files = typegenFiles(
      schema,
      {
        name:            'blog',
        importExtension: '.js',
        tableFileName:   table => `${table}-types`,
        indexFile:       'all.ts',
      }
    )
    expect(Object.keys(files)).toStrictEqual(
      ['users-types.ts', 'posts-types.ts', 'tags-types.ts', 'all.ts']
    )
    expect(files['users-types.ts']).toMatch(
      `import type { PostsTable } from './posts-types.js'\n`
    )
    expect(files['all.ts']).toMatch(`export type * from './users-types.js'\n`)
    expect(files['all.ts']).toMatch(`import type { UsersTable } from './users-types.js'\n`)
  }
)

test( 'typegenFiles() with table and record classes',
  () => {
    const files = typegenFiles(
      schema,
      {
        name:          'blog',
        tableClasses:  { posts: '../Posts' },
        recordClasses: { posts: { module: '../records', export: 'Post' }, users: '../User' },
      }
    )
    expect(files['posts.ts']).toMatch(
      `${WARNING}\n` +
      `import type PostsTableClass from '../Posts'\n` +
      `import type { Post as PostsTableRecordClass } from '../records'\n` +
      `import type { UsersTable } from './users'\n\n`
    )
    expect(files['posts.ts']).toMatch('  tableClass: PostsTableClass\n')
    expect(files['users.ts']).toMatch(`import type UsersTableRecordClass from '../User'\n`)
    expect(files['tags.ts']).not.toMatch('import')
    expect(files['index.ts']).not.toMatch('Class')
  }
)

test( 'typegenFiles() with a class for an invalid table',
  () => {
    expect(
      () => typegenFiles(schema, { name: 'blog', tableClasses: { comments: '../Comments' } })
    ).toThrow('Invalid table specified in tableClasses: comments')
  }
)

test( 'typegenFiles() with duplicate file names',
  () => {
    expect(
      () => typegenFiles(schema, { name: 'blog', tableFileName: () => 'same' })
    ).toThrow('Duplicate file name for the posts table: same.ts')
    expect(
      () => typegenFiles(schema, { name: 'blog', indexFile: 'tags.ts' })
    ).toThrow('Duplicate file name for the tags table: tags.ts')
  }
)

test( 'typegen() with outputFile and outputDir',
  async () => {
    await expect(
      typegen(schema, { name: 'blog', outputFile: 'blog.ts', outputDir })
    ).rejects.toThrow('Cannot specify both outputFile and outputDir for typegen()')
  }
)

test( 'typegen() writes the files to outputDir',
  async () => {
    await rm(outputDir, { recursive: true, force: true })
    const index = await typegen(schema, { name: 'blog', outputDir })
    const files = typegenFiles(schema, { name: 'blog' })
    expect(index).toBe(files['index.ts'])
    expect((await readdir(outputDir)).sort()).toStrictEqual(
      ['index.ts', 'posts.ts', 'tags.ts', 'users.ts']
    )
    for (const [name, content] of Object.entries(files)) {
      expect(await readFile(`${outputDir}/${name}`, 'utf8')).toBe(content)
    }
  }
)

test( 'typegen() removes stale generated files and keeps others',
  async () => {
    await rm(outputDir, { recursive: true, force: true })
    await typegen(schema, { name: 'blog', outputDir })
    await writeFile(`${outputDir}/helpers.ts`, 'export const x = 1\n')
    await mkdir(`${outputDir}/sub.ts`)
    const before = await stat(`${outputDir}/users.ts`)

    // remove the tags table
    const { tags: _tags, ...tables } = schema.tables
    void _tags
    await new Promise( resolve => setTimeout(resolve, 20) )
    const index = await typegen({ tables }, { name: 'blog', outputDir })
    expect(index).toMatch('export interface BlogDatabase {')
    expect((await readdir(outputDir)).sort()).toStrictEqual(
      ['helpers.ts', 'index.ts', 'posts.ts', 'sub.ts', 'users.ts']
    )
    expect(await readFile(`${outputDir}/index.ts`, 'utf8')).not.toMatch('tags')
    // unchanged files aren't rewritten
    expect((await stat(`${outputDir}/users.ts`)).mtimeMs).toBe(before.mtimeMs)
  }
)

test( 'typegen() with an empty warning does not remove files',
  async () => {
    await rm(outputDir, { recursive: true, force: true })
    await typegen(schema, { name: 'blog', outputDir, warning: '' })
    const { tags: _tags, ...tables } = schema.tables
    void _tags
    await typegen({ tables }, { name: 'blog', outputDir, warning: '' })
    expect((await readdir(outputDir)).sort()).toStrictEqual(
      ['index.ts', 'posts.ts', 'tags.ts', 'users.ts']
    )
  }
)
