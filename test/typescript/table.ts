import { expect, test } from 'vitest'
import Database, { connect } from '../../src/Database.js'
import Table from '@/src/Table'
import { UsersTable } from './types/types'

let db: Database
let usersTable: Table<UsersTable>

const users = {
  table: 'users',
  columns: 'id:readonly name:required email:required'
}

test( 'connect',
  () => {
    db = connect({
      database: 'sqlite:memory',
      tables: {
        users
      }
    })
    expect(db.engine.engine).toBe('sqlite')
  }
)

test( 'create',
  async () => {
    const result = await db.run(`
    CREATE TABLE users (
        id        INTEGER PRIMARY KEY ASC,
        name      TEXT,
        email     TEXT
    )`)
    expect(result).toBeDefined()
  }
)

test( 'table',
  () => {
    usersTable = new Table<UsersTable>(
      db,
      users
    )
    expect(usersTable.columns).toEqual({
      id: {
        column: 'id',
        readonly: true,
        tableColumn: 'users.id'
      },
      name: {
        column: 'name',
        required: true,
        tableColumn: 'users.name'
      },
      email: {
        column: 'email',
        required: true,
        tableColumn: 'users.email'
      },
    })
  }
)

test( 'insert',
  async () => {
    const result = await usersTable.insertOne({
      name: 'Bobby Badger',
      email: 'bobby@badgerpower.com',
    })
    const id = result.id
    expect(id).toBeDefined()
  }
)

test( 'fetch',
  async () => {
    const user = await usersTable.fetchOne({
      name: 'Bobby Badger',
    })
    expect(user.name).toBe('Bobby Badger')
    expect(user.email).toBe('bobby@badgerpower.com')
    // @ts-expect-error: we should get a TS warning about `other`
    expect(user.other).toBeUndefined()
  }
)
