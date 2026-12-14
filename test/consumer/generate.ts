// Regenerates ./types.ts from ./schema.ts.  Run by `pnpm test:consumer`.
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
