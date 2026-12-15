// Regenerates ./types.ts and ./generated/ from ./schema.ts.  Run by
// `pnpm test:consumer`.
import { typegen } from '@abw/badger-database'
import { schema } from './schema.js'
import { fileURLToPath } from 'node:url'

await typegen(
  schema,
  {
    name:          'consumer',
    outputFile:    fileURLToPath(new URL('./types.ts', import.meta.url)),
    tableClasses:  { albums: './tables/Albums.js' },
    recordClasses: { artists: { module: './records.js', export: 'Artist' } },
  }
)

// The same types as one file per table in ./generated/, using .js
// extensions in the imports between them as NodeNext module resolution
// requires.  Class module paths are relative to the ./generated directory.
await typegen(
  schema,
  {
    name:            'consumer',
    outputDir:       fileURLToPath(new URL('./generated', import.meta.url)),
    importExtension: '.js',
    tableClasses:    { albums: '../tables/Albums.js' },
    recordClasses:   { artists: { module: '../records.js', export: 'Artist' } },
  }
)
