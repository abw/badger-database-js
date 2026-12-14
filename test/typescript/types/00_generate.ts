#!/usr/bin/env tsx
// Regenerates ./types.ts from the schema in ./schema.ts
import { typegen } from '../../../src/TypeGen'
import { schema, typegenConfig } from './schema'

await typegen(
  schema,
  {
    ...typegenConfig,
    outputFile: new URL('./types.ts', import.meta.url).pathname
  }
)
