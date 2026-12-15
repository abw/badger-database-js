# TypeScript

Version 2 is written in TypeScript and includes type declarations.  You can
use it from Javascript exactly as before.  If you're using TypeScript then you
can also generate types from your database schema so that table names, table
method parameters, rows and records are all type checked.

The approach is a pragmatic one.  The table methods (`insert()`, `update()`,
`fetchOne()`, etc.) and the rows and records they return are typed.  Raw SQL
queries can return data from any number of tables, so they can't be typed
automatically.  If you need to, you can specify the type of the rows they
return yourself.

## Generating Types

The column types for each table are generated from the same schema
specification that you pass to `connect()`.  Here's a schema for a music
database with `artists` and `albums` tables.  The `type` of a column
defaults to `string`.  See [Column Types](table-columns#column-types) for more
details.

```ts
import type { TypeGenSchema } from '@abw/badger-database'

export const databaseSchema = {
  tables: {
    artists: {
      // short form
      columns: 'id:fixed:type=number name:required label volume:type=number'
    },
    albums: {
      // long form
      columns: {
        album_id: {
          id:       true,
          readonly: true,
          type:     'number',
        },
        artist_id: {
          required: true,
          type:     'number',
        },
        name: 'required',
        year: { },
      }
    }
  }
} satisfies TypeGenSchema
```

Using `satisfies TypeGenSchema` checks that the schema is valid without
losing any literal types.  This is important if you define relations, as
described below.

Call the `typegen()` function to generate the types.  Pass it the schema and
a `name` for the database.  This is used to name the database type, e.g.
`music` generates a `MusicDatabase` type.  You can specify the type name
directly with the `typeName` option.

```ts
import { typegen } from '@abw/badger-database'
import { databaseSchema } from './schema'

await typegen(
  databaseSchema,
  {
    name:       'music',
    outputFile: 'src/music-types.ts'
  }
)
```

The types are written to the `outputFile`.  They're also returned as a string.

For each table there are types for the columns that can be passed to each of
the table methods and for the rows returned.  For example, the `artists`
table gets these types:

```ts
export type ArtistsTableInsertColumns = {
  id?: number
  name: string
  label?: string
  volume?: number
}
export type ArtistsTableUpdateColumns = {
  name?: string
  label?: string
  volume?: number
}
export type ArtistsTableSelectColumns = {
  id?: number
  name?: string
  label?: string
  volume?: number
}
export type ArtistsTableDeleteColumns = {
  id: number
}
export type ArtistsTableRow = {
  id: number
  name: string
  label?: string
  volume?: number
}
export type ArtistsTable = {
  insert: ArtistsTableInsertColumns
  update: ArtistsTableUpdateColumns
  select: ArtistsTableSelectColumns
  delete: ArtistsTableDeleteColumns
  row:    ArtistsTableRow
}
```

The database type lists all the tables.

```ts
export interface MusicDatabase {
  tables: {
    artists: ArtistsTable
    albums: AlbumsTable
  }
}
```

You'll need to run the type generator again whenever you change the schema.
If you define your schema in YAML or JSON files, or some other format, then
you can write a short script to load the schema and call `typegen()`, and
run it whenever those files change.

## Using the Types

Pass the database type as the type parameter for `connect()`.

```ts
import { connect } from '@abw/badger-database'
import type { MusicDatabase } from './music-types'
import { databaseSchema } from './schema'

const db = connect<MusicDatabase>({
  database: 'sqlite://music.db',
  tables:   databaseSchema.tables,
})
```

The table names are now checked, and each table is typed.

```ts
const artists = await db.table('artists')

// Error: there's no 'singers' table
const singers = await db.table('singers')
```

The parameters passed to the table methods are checked.  You can't insert or
update columns that don't exist or are read-only, you must provide values
for required columns, and so on.

```ts
await artists.insert({ id: 11, name: 'Spinal Tap', volume: 11 })
await artists.update({ volume: 12 }, { id: 11 })
await artists.delete({ id: 11 })

// Error: the name column is required
await artists.insert({ volume: 11 })

// Error: there's no 'colour' column
await artists.fetchAll({ colour: 'black' })
```

Rows and records are typed too.

```ts
// ArtistsTableRow
const spinal = await artists.fetchOne({ id: 11 })

// A record with the ArtistsTableRow columns
const record = await artists.oneRecord({ id: 11 })
console.log(record.name)

// update() parameters are typed
await record.update({ volume: 12 })
```

The same applies to the database [model](model), e.g. `await db.model.artists`.

### Option-dependent Results

Some methods return different things depending on the options passed to
them.  For example, `insertOne()` returns the result from the database by
default, the inserted row with the `reload` option, or a record with the
`record` option.  The return types follow the options.

```ts
// InsertResult
const result = await artists.insertOne({ name: 'Bobby' })

// ArtistsTableRow
const row = await artists.insertOne({ name: 'Bobby' }, { reload: true })

// A record for the artists table
const rec = await artists.insertOne({ name: 'Bobby' }, { record: true })
```

This works when the option value is the literal `true`.  If you set the
option from a variable then TypeScript only knows that it's a `boolean` and
can't tell which type will be returned.

## Relations

Relations are typed too.  Define them in the schema in the usual way (see
[Relations](relations)).

```ts
export const databaseSchema = {
  tables: {
    artists: {
      columns: 'id:fixed:type=number name:required',
      relations: {
        albums: 'id => albums.artist_id',
      }
    },
    albums: {
      columns: 'id:readonly:type=number artist_id:required:type=number title:required',
      relations: {
        artist: 'artist_id -> artists.id',
      }
    },
  }
} satisfies TypeGenSchema
```

The type generator adds them to the table types.

```ts
export type ArtistsTable = {
  ...
  relations: {
    albums: { type: 'many', table: AlbumsTable }
  }
}
```

Fetching a relation from a record returns the right type: an array of album
records for `artist.albums` and a single artist record for `album.artist`.

```ts
const artist = await artists.oneRecord({ id: 11 })
const albums = await artist.albums
console.log(albums[0].title)
```

Relations with a custom `load` function, or to tables that aren't in the
schema, can't be typed.  They return `unknown`.

## Custom Table and Record Classes

If a table has a custom [table class](table-class) (`tableClass`) or
[record class](record-class) (`recordClass`) then tell the type generator
where to find them with the `tableClasses` and `recordClasses` options.  These
map table names to the module that defines the class, relative to the output
file.  Use a string for a default export, or an object with `module` and
`export` for a named export.

```ts
await typegen(
  databaseSchema,
  {
    name:          'music',
    outputFile:    'src/music-types.ts',
    tableClasses:  { albums: './tables/Albums' },
    recordClasses: { artists: { module: './records', export: 'Artist' } },
  }
)
```

The classes can use the generated types themselves.

```ts
import { Table } from '@abw/badger-database'
import type { AlbumsTable } from '../music-types'

export class Albums extends Table<AlbumsTable> {
  async titles(): Promise<string[]> {
    const albums = await this.fetchAll({ }, { order: 'year' })
    return albums.map( album => album.title )
  }
}

export default Albums
```

```ts
import { Record } from '@abw/badger-database'
import type { ArtistsTable } from './music-types'

export class Artist extends Record<ArtistsTable> {
  greeting(): string {
    return `Hello ${this.row.name}`
  }
}
```

The generated types import the classes, so `db.table('albums')` returns an
`Albums` object with the `titles()` method, and artist records have the
`greeting()` method.

## One File per Table

For a database with many tables you can write the types to a directory
instead, with one file for each table, by setting `outputDir` instead of
`outputFile`.  You can't set both.

```ts
await typegen(
  databaseSchema,
  {
    name:            'music',
    outputDir:       'src/music-types',
    importExtension: '.js',
    tableClasses:    { albums: '../tables/Albums.js' },
    recordClasses:   { artists: { module: '../records.js', export: 'Artist' } },
  }
)
```

This writes a file for each table, named after the table, e.g.
`src/music-types/artists.ts`, containing the types for that table.  It
imports the table types for any related tables from their files.  There's
also an index file, `src/music-types/index.ts`, which re-exports the types
from all of the table files and defines the database type.  The contents of
the index file are returned.

You can import types from either.

```ts
import type { MusicDatabase } from './music-types/index.js'
import type { ArtistsTable } from './music-types/artists.js'
```

These options can be used with `outputDir`.

| Option            | Default    | Description |
|-------------------|------------|-------------|
| `indexFile`       | `index.ts` | The name of the index file. |
| `importExtension` | none       | The extension added to the imports between the generated files, e.g. `.js` for `NodeNext` module resolution, or `.ts` if you run TypeScript files directly with Node. |
| `tableFileName`   | the table name | A function which returns the name of the file for a table, without the extension, e.g. `table => table.replaceAll('_', '-')`. |

The `tableClasses` and `recordClasses` module paths are relative to the
`outputDir`.  The type generator doesn't add the `importExtension` to them,
so include it in the paths if you need one.

Every generated file starts with a warning comment.  When you run the
type generator again, any other `.ts` files in the directory that start
with the same warning are deleted, e.g. the file for a table you've
removed.  Other files in the directory are left alone.  If you set the
`warning` option to an empty string then no files are deleted.  Files
whose contents haven't changed aren't written again.

The index file uses `export type * from ...`, which requires TypeScript 5.0
or later.

Use the `typegenFiles()` function if you want the contents of the files
without writing them.  It takes the same arguments as `typegen()` and
returns an object mapping file names to their contents.

```ts
import { typegenFiles } from '@abw/badger-database'

const files = typegenFiles(databaseSchema, { name: 'music' })
// { 'artists.ts': '...', 'albums.ts': '...', 'index.ts': '...' }
```

## Limitations

The types for raw SQL queries and named queries can't be generated
automatically.  The `one()`, `any()` and `all()` methods return untyped rows.
You can cast them to your own types if you need to.

```ts
type AlbumTitle = {
  artist: string
  title:  string
}
const titles = await db.all(
  'SELECT artists.name AS artist, albums.title FROM artists JOIN albums ON ...'
) as AlbumTitle[]
```

A [named query](named-queries) can be a SQL string or a function that
returns a query builder.  The `query()` method returns the named query, so
its type is `string | BuilderProxy`.  If you want to build on a named query
that you know is a query builder then you'll need to cast it.

```ts
import { connect, BuilderProxy } from '@abw/badger-database'

const db = connect({
  database: 'sqlite:memory',
  queries: {
    selectUsers:
      db => db.select('*').from('users'),
    selectByName:
      db => (db.query('selectUsers') as BuilderProxy).where('name'),
  }
})
```

Dates and timestamps are returned by the database drivers as strings or
`Date` objects, depending on the driver and its configuration.  The type
generator doesn't know which, so specify the `type` for these columns
yourself.
