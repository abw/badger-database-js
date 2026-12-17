import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { connect } from '../../src/Database'
import type { SearchTypeContext } from '../../src/Search/types'
import { Table } from '../../src/Table/Table'
import { SearchDefinitionError, SearchParamError } from '../../src/Utils/Error'
import { databaseConfig } from './database'

const drop = ['s_authors', 's_countries', 's_books', 's_tags', 's_awards']

const schema = (engine: string) => {
  const time = engine === 'mysql' ? 'DATETIME' : 'TIMESTAMP'
  return [
    `CREATE TABLE s_countries (id INTEGER PRIMARY KEY, name VARCHAR(64))`,
    `CREATE TABLE s_authors (
      id         INTEGER PRIMARY KEY,
      name       VARCHAR(64),
      status     VARCHAR(16),
      type       VARCHAR(16),
      joined     ${time},
      country_id INTEGER
    )`,
    `CREATE TABLE s_books (id INTEGER PRIMARY KEY, author_id INTEGER, title VARCHAR(64), active INTEGER, price INTEGER)`,
    `CREATE TABLE s_tags (id INTEGER PRIMARY KEY, book_id INTEGER, name VARCHAR(64))`,
    `CREATE TABLE s_awards (id INTEGER PRIMARY KEY, author_id INTEGER, name VARCHAR(64))`,
    `INSERT INTO s_countries VALUES (1, 'England'), (2, 'France')`,
    `INSERT INTO s_authors VALUES
      (1, 'Alice',     'active',  'login',  '2025-01-15 10:00:00', 1),
      (2, 'Bob',       'pending', 'login',  '2025-03-31 23:30:00', 2),
      (3, 'Carol',     'retired', 'login',  '2026-06-01 00:00:00', 1),
      (4, 'Robot',     'active',  'system', '2026-06-01 00:00:00', 1),
      (5, '100% Dave', 'active',  'login',  '2026-12-17 09:00:00', NULL)`,
    `INSERT INTO s_books VALUES
      (1, 1, 'Red',     1, 10),
      (2, 1, 'Green',   1, 20),
      (3, 2, 'Red Two', 1, 30),
      (4, 3, 'Old',     0,  5)`,
    `INSERT INTO s_tags VALUES (1, 1, 'fiction'), (2, 2, 'poetry'), (3, 3, 'poetry'), (4, 4, 'fiction')`,
    `INSERT INTO s_awards VALUES (1, 2, 'Booker')`,
  ]
}

const tables = () => ({
  countries: {
    table:   's_countries',
    columns: 'id name',
  },
  books: {
    table:     's_books',
    columns:   'id author_id title active price',
    relations: {
      tags: 'id => tags.book_id',
    },
  },
  tags: {
    table:   's_tags',
    columns: 'id book_id name',
  },
  authors: {
    table:     's_authors',
    columns:   'id name status type joined country_id',
    fragments: {
      login: `s_authors.type = 'login'`,
    },
    relations: {
      country: 'country_id -> countries.id',
      books:   { relation: 'id => books.author_id', where: { active: 1 } },
    },
    searchTypes: {
      initial: (value: string, { column, bind }: any) =>
        `substr(${column}, 1, 1) = ${bind(value)}`,
    },
    search: {
      columns: 'id name status',
      select:  { label: 'upper(s_authors.name)' },
      where:   '<login>',
      group:   'id country.name',
      joins: {
        country: { relation: 'country', select: { country: 'country.name' } },
        counted: { relation: 'books', auto: true, select: { n_books: 'COUNT(counted.id)' } },
        books:   { relation: 'books' },
        tags:    { relation: 'books.tags' },
        awards:  { table: 's_awards', from: 'id', to: 'author_id', many: true },
      },
      params: {
        id:          'equals',
        name:        'contains',
        starts:      { type: 'starts', column: 'name' },
        ends:        { type: 'ends', column: 'name' },
        status:      { type: 'in', values: ['active', 'pending', 'retired'] },
        country:     { column: 'country.name' },
        shouted:     { sql: 'upper(country.name)' },
        book:        { type: 'contains', column: 'books.title' },
        min_price:   { type: 'min', column: 'books.price' },
        max_price:   { type: 'max', column: 'books.price' },
        tag:         { column: 'tags.name' },
        counted:     { column: 'counted.title' },
        award:       { column: 'awards.name' },
        joined:      'since',
        joined_from: { type: 'date_from', column: 'joined' },
        joined_to:   { type: 'date_to', column: 'joined' },
        initial:     { type: 'initial', column: 'name' },
        published: {
          type:    'choice',
          choices: {
            yes:     { sql: 'books.id IS NOT NULL' },
            pricey:  { sql: 'books.price > ? AND books.price < ?', values: [15, 100] },
          },
        },
        progress: {
          type:    'choice',
          column:  'status',
          choices: { open: ['active', 'pending'], closed: 'retired' },
        },
      },
      sorts: {
        name:    'name',
        country: 'country.name, name desc',
        books:   'n_books desc',
        label:   'label',
      },
      sort: 'name',
    },
  },
})

export function runSearchTests(engine: 'sqlite' | 'mysql' | 'postgres') {
  describe(`search on ${engine}`, () => {
    let db: any
    let authors: any

    beforeAll(async () => {
      db = connect({ database: databaseConfig(engine), tables: tables() })
      for (const table of drop) {
        await db.run(`DROP TABLE IF EXISTS ${table}`)
      }
      for (const sql of schema(engine)) {
        await db.run(sql)
      }
      authors = await db.table('authors')
    })

    afterAll(async () => {
      for (const table of drop) {
        await db.run(`DROP TABLE IF EXISTS ${table}`)
      }
      await db.disconnect()
    })

    const names = async (params = { }, options = { }) =>
      (await authors.search(params, options)).results.map( (row: any) => row.name )

    test('no parameters', async () => {
      const result = await authors.search()
      expect(result.results.map( (row: any) => row.name ))
        .toStrictEqual(['100% Dave', 'Alice', 'Bob', 'Carol'])
      expect(Object.keys(result.results[1]))
        .toStrictEqual(['id', 'name', 'status', 'label', 'country', 'n_books'])
      expect(result.results[1].label).toBe('ALICE')
      expect(result.results[1].country).toBe('England')
      expect(Number(result.results[1].n_books)).toBe(2)
      expect(result).toMatchObject({
        size: 4, total: 4, limit: 25, offset: 0, page_no: 1, page_size: 25,
        last_page: 1, more: false, less: false, from: 1, to: 4,
      })
    })

    test('empty and undeclared parameters are ignored', async () => {
      expect(await names({ name: '', id: null, status: [ ], type: 'system', nope: 1 }))
        .toHaveLength(4)
    })

    test('equals', async () => {
      expect(await names({ id: '2' })).toStrictEqual(['Bob'])
      expect(await names({ id: [1, 3] })).toStrictEqual(['Alice', 'Carol'])
    })

    test('text matches', async () => {
      expect(await names({ name: 'li' })).toStrictEqual(['Alice'])
      expect(await names({ name: 'LI' })).toStrictEqual(['Alice'])
      expect(await names({ starts: 'car' })).toStrictEqual(['Carol'])
      expect(await names({ ends: 'ob' })).toStrictEqual(['Bob'])
    })

    test('wildcards in text are escaped', async () => {
      expect(await names({ name: '%' })).toStrictEqual(['100% Dave'])
      expect(await names({ name: '_' })).toStrictEqual([ ])
      expect(await names({ name: '!' })).toStrictEqual([ ])
    })

    test('text match on a number column', async () => {
      const result = await authors.search({ name: 'bob', id: 2 })
      expect(result.total).toBe(1)
    })

    test('in', async () => {
      expect(await names({ status: 'pending, retired' })).toStrictEqual(['Bob', 'Carol'])
      expect(await names({ status: ['retired'] })).toStrictEqual(['Carol'])
    })

    test('joined column and SQL expression', async () => {
      expect(await names({ country: 'France' })).toStrictEqual(['Bob'])
      expect(await names({ shouted: 'ENGLAND' })).toStrictEqual(['Alice', 'Carol'])
    })

    test('filtering on many rows does not change the other values', async () => {
      const result = await authors.search({ book: 'green' })
      expect(result.total).toBe(1)
      expect(Number(result.results[0].n_books)).toBe(2)
    })

    test('filtering on a join which is also selected', async () => {
      const result = await authors.search({ counted: 'Red' })
      expect(result.results.map( (row: any) => [row.name, Number(row.n_books)] ))
        .toStrictEqual([['Alice', 2]])
    })

    test('a table subclass can define search types', async () => {
      class Authors extends Table {
        searchTypes = {
          initial: (_value: unknown, { like }: SearchTypeContext) => like('b%')
        }
      }
      const table = new Authors(db, tables().authors as any)
      const result = await table.search({ initial: 'x' })
      expect(result.results.map( (row: any) => row.name )).toStrictEqual(['Bob'])
    })

    test('the relation where clause applies to filters', async () => {
      expect(await names({ book: 'Old' })).toStrictEqual([ ])
      expect(await names({ book: 'Red' })).toStrictEqual(['Alice', 'Bob'])
    })

    test('nested and explicit many joins', async () => {
      expect(await names({ tag: 'poetry' })).toStrictEqual(['Alice', 'Bob'])
      expect(await names({ tag: 'fiction' })).toStrictEqual(['Alice'])
      expect(await names({ award: 'Booker' })).toStrictEqual(['Bob'])
    })

    test('values in joins and conditions are in the right order', async () => {
      expect(await names({
        name: 'o', tag: 'poetry', min_price: 25, max_price: 35, country: 'France'
      })).toStrictEqual(['Bob'])
    })

    test('dates include the whole day', async () => {
      expect(await names({ joined_from: '2025-03-31', joined_to: '2025-03-31' }))
        .toStrictEqual(['Bob'])
      expect(await names({ joined_to: '2025-01-15' })).toStrictEqual(['Alice'])
    })

    test('since', async () => {
      // a Thursday
      const now = new Date(2026, 11, 17, 12, 0, 0)
      const since = (joined: string) => names({ joined }, { now })
      expect(await since('today')).toStrictEqual(['100% Dave'])
      expect(await since('week')).toStrictEqual(['100% Dave'])
      expect(await since('4hours')).toStrictEqual(['100% Dave'])
      expect(await since('2hours')).toStrictEqual([ ])
      expect(await since('year')).toStrictEqual(['100% Dave', 'Carol'])
      expect(await since('last_year')).toHaveLength(4)
      expect(await since('200days')).toStrictEqual(['100% Dave', 'Carol'])
      expect(await since('2026-12-18')).toStrictEqual([ ])
    })

    test('choice', async () => {
      expect(await names({ progress: 'open' })).toStrictEqual(['100% Dave', 'Alice', 'Bob'])
      expect(await names({ progress: 'closed' })).toStrictEqual(['Carol'])
      expect(await names({ published: 'yes' })).toStrictEqual(['Alice', 'Bob'])
      expect(await names({ published: 'pricey' })).toStrictEqual(['Alice', 'Bob'])
    })

    test('custom type', async () => {
      expect(await names({ initial: 'C' })).toStrictEqual(['Carol'])
    })

    test('invalid values', async () => {
      const bad = [
        { status: 'system' },
        { status: ',' },
        { min_price: 'lots' },
        { min_price: ' ' },
        { joined_from: '2025-02-30' },
        { joined_to: 'today' },
        { joined: 'ages' },
        { progress: 'constructor' },
        { name: ['a', 'b'] },
        { id: { sql: '1' } },
        { page_no: 0 },
        { page_size: '1; DROP TABLE s_authors' },
      ]
      for (const params of bad) {
        await expect(authors.search(params)).rejects.toThrow(SearchParamError)
      }
    })

    test('values are never part of the SQL', async () => {
      const { sql, values } = await authors.searchQuery({ name: `x' OR 1=1`, order: 'id; DROP' })
      expect(sql).not.toContain('OR 1=1')
      expect(sql).not.toContain('DROP')
      expect(values).toContain(`%x' OR 1=1%`)
    })

    test('sorting', async () => {
      expect(await names({ order: 'name_desc' })).toStrictEqual(['Carol', 'Bob', 'Alice', '100% Dave'])
      expect(await names({ order: 'name_reverse' })).toStrictEqual(['Carol', 'Bob', 'Alice', '100% Dave'])
      expect((await names({ order: 'country', country: 'England' }))).toStrictEqual(['Carol', 'Alice'])
      expect((await names({ order: 'books' }))[0]).toBe('Alice')
      expect((await names({ order: 'label_desc' }))[0]).toBe('Carol')
      expect((await names({ order: 'nope' }))[0]).toBe('100% Dave')
    })

    test('paging', async () => {
      const result = await authors.search({ page_size: '3', page_no: 2 })
      expect(result).toMatchObject({
        size: 1, total: 4, limit: 3, offset: 3, page_no: 2, page_size: 3,
        last_page: 2, more: false, less: true, from: 4, to: 4,
      })
      expect(await authors.search({ page_size: 3, page_no: 9 }))
        .toMatchObject({ size: 0, total: 4, from: 0, to: 0, results: [ ] })
      expect((await authors.search({ page_size: 100000 })).page_size).toBe(500)
    })

    test('all results', async () => {
      expect(await authors.search({ page_size: 1 }, { all: true }))
        .toMatchObject({ size: 4, total: 4, page_no: 1, page_size: 4, last_page: 1 })
    })
  })

  describe(`search definition errors on ${engine}`, () => {
    const search = async (spec: any, params = { }) => {
      const config: any = tables()
      config.authors.search = spec
      const db = connect({ database: databaseConfig(engine), tables: config }) as any
      try {
        return await (await db.table('authors')).searchQuery(params)
      }
      finally {
        await db.disconnect()
      }
    }

    test.each([
      [{ params: { a: 'wibble' } }, { a: 1 }, 'Unknown type "wibble"'],
      [{ params: { a: 'equals' } }, { a: 1 }, 'Unknown column "a"'],
      [{ params: { a: { column: 'x.y' } } }, { a: 1 }, 'Unknown table alias'],
      [{ params: { order: 'equals' } }, { }, `can't be used as a search parameter`],
      [{ joins: { a: { relation: 'nope' } } }, { }, 'Unknown relation "nope"'],
      [{ joins: { a: { table: 'x' } } }, { }, 'needs a "relation"'],
      [{ joins: { a: { with: 'a', table: 'x', from: 'id', to: 'id' } } }, { }, 'Circular join'],
      [{ joins: { a: { relation: 'books' } }, where: 'a.id > 0' }, { }, 'must be "auto"'],
    ])('%j', async (spec, params, message) => {
      const result = search(spec, params)
      await expect(result).rejects.toThrow(SearchDefinitionError)
      await expect(search(spec, params)).rejects.toThrow(message)
    })

    test('no definition', async () => {
      await expect(search(undefined)).rejects.toThrow('No search definition')
    })
  })
}
