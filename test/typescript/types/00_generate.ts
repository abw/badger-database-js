#!/usr/bin/env tsx
import { generateDatabaseTypes } from '../../../src/TypeGen/Generate'
import { outputDatabaseTypes } from '../../../src/TypeGen/Output'

const types = generateDatabaseTypes({
  name: 'demo',
  tables: {
    users: {
      columns: 'id:readonly name:required email:required'
    }
  }
})

// console.log(`types: `, types);
const output = outputDatabaseTypes(types)
console.log(output)
