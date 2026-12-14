import { expect, test } from 'vitest'
import { snakeToStudly } from '@abw/badger-utils'
import {
  defaultDatabaseTypeNameGenerator,
  defaultTableColumnsTypeNameGenerator,
  defaultTableTypeNameGenerator,
  generateClassImports,
  generateDatabaseTypes,
  generateTableRelationTypes,
  generateTableTypeNames
} from '@/src/TypeGen'

test( 'defaultDatabaseTypeNameGenerator("music")',
  () => expect(
    defaultDatabaseTypeNameGenerator('music')
  ).toEqual(
    'MusicDatabase'
  )
)

test( 'defaultTableTypeNameGenerator("artists")',
  () => expect(
    defaultTableTypeNameGenerator('artists')
  ).toEqual(
    'ArtistsTable'
  )
)

test( 'generateTableTypeName("space_cadets")',
  () => expect(
    defaultTableTypeNameGenerator('space_cadets')
  ).toEqual(
    'SpaceCadetsTable'
  )
)

test( 'generateTableTypeName("MyDiningRoom")',
  () => expect(
    defaultTableTypeNameGenerator('MyDiningRoom')
  ).toEqual(
    'MyDiningRoomTable'
  )
)

test( 'defaultTableColumnsTypeNameGenerator("ArtistsTable", "select")',
  () => expect(
    defaultTableColumnsTypeNameGenerator('ArtistsTable', 'select')
  ).toEqual(
    'ArtistsTableSelectColumns'
  )
)

test( 'defaultTableColumnsTypeNameGenerator("ArtistsTable", "funky_monkey")',
  () => expect(
    defaultTableColumnsTypeNameGenerator('ArtistsTable', 'funky_monkey')
  ).toEqual(
    'ArtistsTableFunkyMonkeyColumns'
  )
)

test( 'generateTableTypeNames("artists")',
  () => expect(
    generateTableTypeNames('artists')
  ).toStrictEqual({
    table: 'ArtistsTable',
    row:   'ArtistsTableRow',
    actions: {
      insert: 'ArtistsTableInsertColumns',
      update: 'ArtistsTableUpdateColumns',
      select: 'ArtistsTableSelectColumns',
      delete: 'ArtistsTableDeleteColumns',
    }
  })
)

test( 'generateTableTypeNames("artists") with custom table type generator',
  () => expect(
    generateTableTypeNames(
      'artists',
      {
        tableTypeNameGenerator: name =>
          `Table${snakeToStudly(name)}`
      }
    )
  ).toStrictEqual({
    table: 'TableArtists',
    row:   'TableArtistsRow',
    actions: {
      insert: 'TableArtistsInsertColumns',
      update: 'TableArtistsUpdateColumns',
      select: 'TableArtistsSelectColumns',
      delete: 'TableArtistsDeleteColumns',
    }
  })
)

test( 'generateTableTypeNames("artists") with custom table columns type generator',
  () => expect(
    generateTableTypeNames(
      'artists',
      {
        tableTypeNameGenerator: name =>
          `Table${snakeToStudly(name)}`,
        tableColumnsTypeNameGenerator: (name, action) =>
          `${name}${snakeToStudly(action)}Action`
      }
    )
  ).toStrictEqual({
    table: 'TableArtists',
    row:   'TableArtistsRow',
    actions: {
      insert: 'TableArtistsInsertAction',
      update: 'TableArtistsUpdateAction',
      select: 'TableArtistsSelectAction',
      delete: 'TableArtistsDeleteAction',
    }
  })
)
test( 'generateDatabaseTypes() passes options to table type generators',
  () => {
    const types = generateDatabaseTypes(
      {
        tables: {
          artists: { columns: 'id name' }
        }
      },
      {
        name: 'music',
        tableTypeNameGenerator: name =>
          `Table${snakeToStudly(name)}`
      }
    )
    expect(types.databaseTypeName).toBe('MusicDatabase')
    expect(types.tablesTypes.artists.typeNames.table).toBe('TableArtists')
  }
)

//--------------------------------------------------------------------------
// generateTableRelationTypes()
//--------------------------------------------------------------------------
test( 'generateTableRelationTypes() for relation types',
  () => expect(
    generateTableRelationTypes(
      'artists',
      {
        columns: 'id name',
        relations: {
          albums:  'id => albums.artist_id',
          label:   'label_id -> labels.id',
          latest:  'id ~> albums.artist_id',
          titles:  { relation: 'id #> albums.artist_id', value: 'title' },
        }
      },
      { },
      ['artists', 'albums', 'labels']
    )
  ).toStrictEqual([
    "albums: { type: 'many', table: AlbumsTable }",
    "label: { type: 'one', table: LabelsTable }",
    "latest: { type: 'any', table: AlbumsTable }",
    "titles: { type: 'map', table: AlbumsTable, value: 'title' }",
  ])
)

test( 'generateTableRelationTypes() for a table not in the schema',
  () => expect(
    generateTableRelationTypes(
      'artists',
      { columns: 'id', relations: { albums: 'id => albums.artist_id' } },
      { },
      ['artists']
    )
  ).toStrictEqual([
    "albums: { type: 'unknown' }",
  ])
)

test( 'generateTableRelationTypes() assumes tables exist without tableNames',
  () => expect(
    generateTableRelationTypes(
      'artists',
      { columns: 'id', relations: { albums: 'id => albums.artist_id' } },
    )
  ).toStrictEqual([
    "albums: { type: 'many', table: AlbumsTable }",
  ])
)

test( 'generateTableRelationTypes() does not modify the relation config',
  () => {
    const relation = { type: 'many' as const, table: 'albums', from: 'id', to: 'artist_id' }
    generateTableRelationTypes('artists', { columns: 'id', relations: { albums: relation } })
    expect(relation).toStrictEqual({ type: 'many', table: 'albums', from: 'id', to: 'artist_id' })
  }
)

//--------------------------------------------------------------------------
// generateClassImports()
//--------------------------------------------------------------------------
test( 'generateClassImports() for default and named exports',
  () => expect(
    generateClassImports(
      ['orders', 'users'],
      {
        tableClasses:  { orders: '../tables/Orders' },
        recordClasses: {
          orders: { module: '../records', export: 'Order' },
          users:  '../records/User',
        },
      }
    )
  ).toStrictEqual([
    "import type OrdersTableClass from '../tables/Orders'",
    "import type { Order as OrdersTableRecordClass } from '../records'",
    "import type UsersTableRecordClass from '../records/User'",
  ])
)

test( 'generateClassImports() for a table not in the schema',
  () => expect(
    () => generateClassImports(['users'], { tableClasses: { orders: './Orders' } })
  ).toThrow('Invalid table specified in tableClasses: orders')
)

test( 'generateDatabaseTypes() with table and record classes',
  () => {
    const types = generateDatabaseTypes(
      { tables: { orders: { columns: 'id total' } } },
      {
        name: 'shop',
        tableClasses:  { orders: './Orders' },
        recordClasses: { orders: './Order' },
      }
    )
    expect(types.imports).toStrictEqual([
      "import type OrdersTableClass from './Orders'",
      "import type OrdersTableRecordClass from './Order'",
    ])
    expect(types.tablesTypes.orders.tableType).toMatch('  tableClass: OrdersTableClass\n')
    expect(types.tablesTypes.orders.tableType).toMatch('  recordClass: OrdersTableRecordClass\n')
  }
)
