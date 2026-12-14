import { expect, test } from 'vitest'
import { connect } from '../../src/Database.js'

// A database without any named queries or fragments should still report
// invalid names with a helpful error message

const db = connect({ database: 'sqlite:memory' })

test( 'invalid named query',
  () => {
    expect( () => db.query('nope') ).toThrowError(
      'Invalid named query specified: nope'
    )
  }
)

test( 'invalid fragment',
  async () => {
    await expect( db.run('SELECT <nope>') ).rejects.toThrowError(
      'Invalid query fragment in SQL expansion: <nope>'
    )
  }
)

test( 'disconnect',
  () => db.disconnect()
)
