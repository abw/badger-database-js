#!/usr/bin/env tsx
// Regenerates ./types.ts and ./files/ from the schema in ./schema.ts
import { typegen } from '../../../src/TypeGen'
import { schema, typegenConfig, typegenFilesConfig } from './schema'

await typegen(
  schema,
  {
    ...typegenConfig,
    outputFile: new URL('./types.ts', import.meta.url).pathname
  }
)

await typegen(
  schema,
  {
    ...typegenFilesConfig,
    outputDir: new URL('./files', import.meta.url).pathname
  }
)
