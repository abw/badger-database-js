import { expect, test } from 'vitest'
import Table from '../../src/Table/Table.js'
import Tables from '../../src/Tables.js'
import { TableSpec } from '../../src/types'
import { connect } from '../../src/Database.js'

let db;
let fetchedTable = '';

// dummy Tables class which sets fetchTable so we can check
// it's being called
class MyTables extends Tables {
  async table(name) {
    fetchedTable = name;
    return this.tables[name] as TableSpec;
  }
}

const tables = {
  users: {
    columns: 'id name email'
  }
};

test( 'connect',
  () => {
    db = connect({
      database: 'sqlite:memory',
      tablesObject: new MyTables(tables),
    })
    expect(db.engine.engine).toBe('sqlite')
  }
)

test( 'model.artists',
  async () => {
    const users = await db.table('users');
    expect(users).toBeInstanceOf(Table)
    expect(fetchedTable).toBe('users')
  }
)

test( 'disconnect',
  () => db.disconnect()
)