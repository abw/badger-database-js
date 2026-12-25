import { isArray, isString, splitList } from '@abw/badger-utils'
import { SearchDefinitionError, SearchParamError } from '../Utils/Error'
import { expandFragments } from '../Utils/Queries'
import { relationConfig } from '../Utils/Relation'
import { searchTypes } from './ParamTypes'
import type Table from '../Table/Table'
import type {
  SearchJoinSpec, SearchOptions, SearchParams, SearchParamSpec, SearchQuery,
  SearchSpec, SearchTypes
} from './types'

const DEFAULT_PAGE_SIZE = 25
const MAX_PAGE_SIZE     = 500
const RESERVED          = ['order', 'page_no', 'page_size']
const JOINS             = { left: 'LEFT JOIN', inner: 'JOIN', right: 'RIGHT JOIN' }

type Join = {
  name:    string
  alias:   string
  table:   string
  // the alias and column that the join is from, and the column it joins to
  source:  string
  from:    string
  to:      string
  type:    string
  parent?: string | undefined
  on:      string[]
  where:   Record<string, unknown>
  select:  Record<string, string>
  auto:    boolean
  many:    boolean
}

// Values are bound while the SQL fragments are generated, which isn't the
// order that they appear in the query, so fragments contain markers which
// are replaced with placeholders when the query is complete
const MARKER       = '\u0000'
const MATCH_MARKER = new RegExp(`${MARKER}(\\d+)${MARKER}`, 'g')

class Values {
  values: unknown[] = [ ]

  bind = (value: unknown) =>
    `${MARKER}${this.values.push(value) - 1}${MARKER}`

  resolve(sql: string, placeholder: (n: number) => string) {
    const values: any[] = [ ]
    const resolved = sql.replace(
      MATCH_MARKER,
      (_match, n) => {
        values.push(this.values[Number(n)])
        return placeholder(values.length)
      }
    )
    return { sql: resolved, values }
  }
}

const definitionError = (message: string): never => {
  throw new SearchDefinitionError(message)
}

const toArray = (value: string | string[] | undefined): string[] =>
  value === undefined
    ? [ ]
    : isArray(value) ? value : [value]

/**
 * Generates and runs search queries for a table, from the `search` definition
 * in the table configuration and a set of search parameters.
 */
export class Search {
  table: Table<any>
  spec:  SearchSpec
  types: SearchTypes
  private joins?: Promise<Map<string, Join>>

  constructor(table: Table<any>, spec: SearchSpec, types: SearchTypes = { }) {
    this.table = table
    this.spec  = spec
    this.types = { ...searchTypes, ...types }
    RESERVED.forEach(
      name => spec.params && Object.hasOwn(spec.params, name)
        && definitionError(`"${name}" can't be used as a search parameter name`)
    )
  }

  //---------------------------------------------------------------------------
  // Joins
  //---------------------------------------------------------------------------
  // the joins are resolved once, when they're first needed, because the
  // related tables have to be loaded to find their names
  resolveJoins() {
    return this.joins ||= this.prepareJoins()
  }

  private async prepareJoins() {
    const specs = this.spec.joins || { }
    const joins = new Map<string, Join>()
    const pending = new Set<string>()
    const aliases = new Set<string>([this.table.table])

    const prepare = async (name: string): Promise<Join> => {
      const done = joins.get(name)
      if (done) {
        return done
      }
      const spec = Object.hasOwn(specs, name)
        ? specs[name]!
        : definitionError(`Unknown join "${name}" in the ${this.table.table} search`)
      if (pending.has(name)) {
        definitionError(`Circular join "${name}" in the ${this.table.table} search`)
      }
      pending.add(name)
      const join = await this.prepareJoin(name, spec, prepare)
      if (aliases.has(join.alias)) {
        definitionError(`Duplicate table alias "${join.alias}" in the ${this.table.table} search`)
      }
      aliases.add(join.alias)
      joins.set(name, join)
      return join
    }

    for (const name of Object.keys(specs)) {
      await prepare(name)
    }
    return joins
  }

  private async prepareJoin(
    name: string,
    spec: SearchJoinSpec,
    prepare: (name: string) => Promise<Join>
  ): Promise<Join> {
    let { table, from, to, with: parentName } = spec
    let where: Record<string, unknown> = { }
    let many = false

    if (spec.relation) {
      const parts    = spec.relation.split('.')
      const relName  = parts.pop()!
      let relTable   = this.table.table
      let relations  = this.table.relations
      if (parts.length) {
        parentName = parts.join('.')
        relTable   = (await prepare(parentName)).table
        relations  = (await this.relatedTable(parentName)).relations
      }
      const raw = relations[relName]
        || definitionError(`Unknown relation "${relName}" for the ${relTable} table`)
      const relation = relationConfig(
        relTable, relName, isString(raw) ? raw : { ...raw }
      )
      if (relation.load) {
        definitionError(`The "${relName}" relation has a load function so it can't be joined`)
      }
      table  = relation.table
      from ||= relation.from
      to   ||= relation.to
      where  = relation.where || { }
      many   = relation.type === 'many' || relation.type === 'map'
    }

    if (! (table && from && to)) {
      definitionError(`The "${name}" join needs a "relation", or "table", "from" and "to"`)
    }

    const parent = parentName ? await prepare(parentName) : undefined
    const [source, column] = from!.includes('.')
      ? from!.split('.') as [string, string]
      : [parent?.alias || this.table.table, from!]

    // a relation names a table configuration, which may have a different
    // table name
    const tableName = spec.relation
      ? (await this.loadTable(table!)).table
      : table!

    if (spec.relation) {
      this.tables.set(name, table!)
    }

    return {
      name,
      alias:  spec.as || name,
      table:  tableName,
      source,
      from:   source === this.table.table ? this.dbColumn(column) : column,
      to:     to!,
      type:   JOINS[spec.type || 'left']
        || definitionError(`Invalid join type "${spec.type}" for the "${name}" join`),
      parent: parent?.name,
      on:     toArray(spec.on),
      where,
      select: spec.select || { },
      auto:   spec.auto ?? Boolean(spec.select),
      many:   spec.many ?? many,
    }
  }

  // the table configuration names of joins defined by relations
  private tables = new Map<string, string>()

  private loadTable(name: string) {
    return this.table.database.table(name as never) as unknown as Promise<Table<any>>
  }

  private relatedTable(join: string) {
    const name = this.tables.get(join)
      || definitionError(`The "${join}" join must use a relation to join its relations`)
    return this.loadTable(name)
  }

  //---------------------------------------------------------------------------
  // Columns and SQL
  //---------------------------------------------------------------------------
  private dbColumn(name: string) {
    const column = this.table.columns[name]
      || definitionError(`Unknown column "${name}" in the ${this.table.table} search`)
    return column.column
  }

  private quote(alias: string, column: string) {
    return this.table.engine.quote(`${alias}.${column}`) as string
  }

  // a column name in the table, or alias.column for a joined table
  private column(name: string, joins: Map<string, Join>) {
    const [first, second] = name.split('.') as [string, string?]
    if (second === undefined) {
      return this.quote(this.table.table, this.dbColumn(first))
    }
    if (first === this.table.table) {
      return this.quote(first, this.dbColumn(second))
    }
    if (! [...joins.values()].some( join => join.alias === first )) {
      definitionError(`Unknown table alias in "${name}" in the ${this.table.table} search`)
    }
    return this.quote(first, second)
  }

  private expand(sql: string) {
    return expandFragments(sql, this.table)
  }

  // the joins whose aliases appear in some SQL
  private referenced(sql: string, joins: Map<string, Join>) {
    return [...joins.values()].filter(
      join => new RegExp(`(?<![\\w.])["\`]?${join.alias}["\`]?\\.`).test(sql)
    )
  }

  // a join and the joins it depends on, starting with the first one
  private chain(join: Join, joins: Map<string, Join>) {
    const chain = [join]
    let parent = join.parent
    while (parent) {
      const next = joins.get(parent)!
      chain.unshift(next)
      parent = next.parent
    }
    return chain
  }

  private joinConditions(join: Join, values: Values) {
    const conditions = [
      `${this.quote(join.alias, join.to)} = ${this.quote(join.source, join.from)}`
    ]
    Object.entries(join.where).forEach(
      ([column, value]) => {
        const quoted = this.quote(join.alias, column)
        conditions.push(
          value === null
            ? `${quoted} IS NULL`
            : isArray(value)
              ? `${quoted} IN (${value.map(values.bind).join(', ')})`
              : `${quoted} = ${values.bind(value)}`
        )
      }
    )
    join.on.forEach(
      sql => conditions.push(`(${this.expand(sql)})`)
    )
    return conditions
  }

  private tableAs(join: Join) {
    const quote = (name: string) => this.table.engine.quote(name) as string
    return join.alias === join.table
      ? quote(join.table)
      : `${quote(join.table)} AS ${quote(join.alias)}`
  }

  //---------------------------------------------------------------------------
  // Query
  //---------------------------------------------------------------------------
  async query(
    params: SearchParams = { },
    options: SearchOptions = { }
  ): Promise<SearchQuery> {
    const joins  = await this.resolveJoins()
    const spec   = this.spec
    const table  = this.table
    const values = new Values()
    const used   = new Set<Join>()
    const where: string[] = [ ]
    const select: string[] = [ ]

    const use = (join: Join) =>
      this.chain(join, joins).forEach( item => used.add(item) )

    // join any tables referenced in SQL which applies to the whole query
    const useReferenced = (sql: string) =>
      this.referenced(sql, joins).forEach(
        join => {
          if (this.chain(join, joins).some( item => item.many && ! item.auto )) {
            definitionError(`The "${join.name}" join has many rows so it must be "auto" to be used in the ${table.table} search`)
          }
          use(join)
        }
      )

    joins.forEach( join => join.auto && use(join) )

    // columns to select
    const columns = spec.columns
      ? splitList(spec.columns) as string[]
      : Object.keys(table.columns)
    columns.forEach(
      name => {
        const column = this.dbColumn(name)
        const quoted = this.quote(table.table, column)
        select.push(
          column === name
            ? quoted
            : `${quoted} AS ${table.engine.quote(name)}`
        )
      }
    )
    const addSelect = (items: Record<string, string>) =>
      Object.entries(items).forEach(
        ([name, sql]) => {
          const expanded = this.expand(sql)
          useReferenced(expanded)
          select.push(`${expanded} AS ${table.engine.quote(name)}`)
        }
      )
    addSelect(spec.select || { })

    // conditions that always apply
    toArray(spec.where).forEach(
      sql => {
        const expanded = this.expand(sql)
        useReferenced(expanded)
        where.push(`(${expanded})`)
      }
    )

    // conditions for the search parameters
    Object.entries(spec.params || { }).forEach(
      ([name, definition]) => {
        const value = Object.hasOwn(params, name) ? params[name] : undefined
        if (value === undefined || value === null || value === '' || (isArray(value) && ! value.length)) {
          return
        }
        const condition = this.condition(name, definition, value, joins, values, options)
        if (condition) {
          where.push(this.wrapCondition(condition, joins, values, use))
        }
      }
    )

    // sort order, which may require joins
    const order = this.order(params.order, joins, use)

    // add the display columns of all the joins that are used
    joins.forEach(
      join => used.has(join) && addSelect(join.select)
    )

    // the joins are in the order they were prepared, so each one follows
    // any that it depends on
    const joinSql = [...joins.values()]
      .filter( join => used.has(join) )
      .map(
        join => `${join.type} ${this.tableAs(join)} ON ${this.joinConditions(join, values).join(' AND ')}`
      )

    const group = toArray(spec.group)
      .flatMap( item => splitList(item) as string[] )
      .map( name => this.column(name, joins) )

    const keys = table.keys.map(
      key => this.quote(table.table, this.dbColumn(key))
    )

    const { page_no, page_size } = this.paging(params)
    const limit  = options.all ? undefined : page_size
    const offset = options.all ? 0 : (page_no - 1) * page_size

    const build = (columns: string[]) => {
      let query: any = table.build
        .select(...columns.map( sql => ({ sql }) ) as [{ sql: string }])
        .from(table.table)
      if (joinSql.length) {
        query = query.join(...joinSql.map( sql => ({ sql }) ))
      }
      if (where.length) {
        query = query.where(...where.map( sql => ({ sql }) ))
      }
      if (group.length) {
        query = query.group(...group.map( sql => ({ sql }) ))
      }
      return query
    }

    let query = build(select)
    if (order.length) {
      query = query.order(...order.map( sql => ({ sql }) ))
    }
    if (limit !== undefined) {
      query = query.limit(limit).offset(offset)
    }

    const placeholder = (n: number) => table.engine.formatPlaceholder(n)
    const main  = values.resolve(query.sql(), placeholder)
    const count = values.resolve(build(keys).sql(), placeholder)
    const quote = (name: string) => table.engine.quote(name) as string

    return {
      sql:         main.sql,
      values:      main.values,
      countSql:    `SELECT COUNT(*) AS ${quote('total')}\nFROM (\n${count.sql}\n) AS ${quote('counted')}`,
      countValues: count.values,
      page_no:     options.all ? 1 : page_no,
      page_size,
      limit,
      offset,
    }
  }

  private condition(
    name: string,
    definition: string | SearchParamSpec | null,
    value: unknown,
    joins: Map<string, Join>,
    values: Values,
    options: SearchOptions
  ) {
    const param: SearchParamSpec = isString(definition)
      ? { type: definition }
      : definition || { }
    const typeName = param.type || 'equals'
    const type = Object.hasOwn(this.types, typeName)
      ? this.types[typeName]!
      : definitionError(`Unknown type "${typeName}" for the "${name}" search parameter`)

    // the column is only resolved if the type uses it
    const column = () => param.sql
      ? `(${this.expand(param.sql)})`
      : this.column(param.column || name, joins)

    const engine = this.table.engine
    const sql = type(value, {
      name,
      param,
      now:  options.now || new Date(),
      bind: values.bind,
      like: pattern => engine.formatLike(column(), values.bind(pattern)),
      get column() {
        return column()
      }
    })
    return sql && this.expand(sql)
  }

  // A condition on a table with many rows for each result is moved into an
  // EXISTS subquery, along with the joins from that table onwards
  private wrapCondition(
    condition: string,
    joins: Map<string, Join>,
    values: Values,
    use: (join: Join) => void
  ) {
    const subqueries = new Map<Join, Set<Join>>()

    this.referenced(condition, joins).forEach(
      join => {
        const chain = this.chain(join, joins)
        const start = chain.findIndex( item => item.many )
        if (start < 0) {
          use(join)
          return
        }
        if (start > 0) {
          use(chain[start - 1]!)
        }
        const root  = chain[start]!
        const items = subqueries.get(root) || new Set<Join>()
        chain.slice(start).forEach( item => items.add(item) )
        subqueries.set(root, items)
      }
    )

    if (subqueries.size > 1) {
      definitionError(`A search parameter can only refer to one table with many rows: ${condition}`)
    }

    const [subquery] = subqueries
    if (! subquery) {
      return `(${condition})`
    }

    const [root, items] = subquery
    const inner = [...joins.values()]
      .filter( join => join !== root && items.has(join) )
      .map(
        join => `\nJOIN ${this.tableAs(join)} ON ${this.joinConditions(join, values).join(' AND ')}`
      )
    const conditions = [
      ...this.joinConditions(root, values),
      `(${condition})`
    ]
    return `EXISTS (SELECT 1 FROM ${this.tableAs(root)}${inner.join('')}\nWHERE ${conditions.join(' AND ')})`
  }

  private order(
    value: unknown,
    joins: Map<string, Join>,
    use: (join: Join) => void
  ) {
    const sorts = this.spec.sorts || { }
    let name = isString(value) ? value : ''
    let reverse = false

    if (! Object.hasOwn(sorts, name)) {
      const match = name.match(/^(.+)_(desc|reverse)$/)
      if (match && Object.hasOwn(sorts, match[1]!)) {
        name = match[1]!
        reverse = true
      }
      else {
        name = this.spec.sort || ''
        if (name && ! Object.hasOwn(sorts, name)) {
          definitionError(`Unknown default sort order "${name}" in the ${this.table.table} search`)
        }
      }
    }

    // parse e.g. "surname, added desc" into columns and directions
    const items: Array<{ column: string, desc: boolean }> = [ ]
    toArray(sorts[name])
      .flatMap( item => splitList(item) as string[] )
      .forEach(
        word => {
          if (/^(asc|desc)$/i.test(word) && items.length) {
            items.at(-1)!.desc = word.toLowerCase() === 'desc'
          }
          else {
            items.push({ column: word, desc: false })
          }
        }
      )

    // the columns selected by the query which can be used to sort it
    const selected = new Set([
      ...Object.keys(this.spec.select || { }),
      ...[...joins.values()].flatMap( join => Object.keys(join.select) )
    ])

    const order = items.map(
      ({ column, desc }) => {
        let sql
        if (selected.has(column)) {
          sql = this.table.engine.quote(column) as string
          const owner = [...joins.values()].find( join => Object.hasOwn(join.select, column) )
          owner && this.useForOrder(owner, joins, use)
        }
        else {
          sql = this.column(column, joins)
          this.referenced(sql, joins).forEach(
            join => this.useForOrder(join, joins, use)
          )
        }
        return desc !== reverse ? `${sql} DESC` : sql
      }
    )

    // sort by the keys as well so that rows are in the same order for
    // every page
    const keys = this.table.keys.map(
      key => this.quote(this.table.table, this.dbColumn(key))
    )
    keys.forEach(
      key => order.some( item => item === key || item === `${key} DESC` )
        || order.push(reverse ? `${key} DESC` : key)
    )
    return order
  }

  private useForOrder(
    join: Join,
    joins: Map<string, Join>,
    use: (join: Join) => void
  ) {
    if (this.chain(join, joins).some( item => item.many && ! item.auto )) {
      definitionError(`The "${join.name}" join has many rows so it can't be used to sort the results`)
    }
    use(join)
  }

  private paging(params: SearchParams) {
    const integer = (name: string, fallback: number) => {
      const value = params[name]
      if (value === undefined || value === null || value === '') {
        return fallback
      }
      const n = Number(value)
      if (! (Number.isSafeInteger(n) && n > 0)) {
        throw new SearchParamError(name, value)
      }
      return n
    }
    const page_size = Math.min(
      integer('page_size', this.spec.page_size || DEFAULT_PAGE_SIZE),
      this.spec.max_page_size || MAX_PAGE_SIZE
    )
    const page_no = integer('page_no', 1)
    if (! Number.isSafeInteger(page_no * page_size)) {
      throw new SearchParamError('page_no', page_no)
    }
    return { page_no, page_size }
  }

  async search(params: SearchParams = { }, options: SearchOptions = { }) {
    const query   = await this.query(params, options)
    const results = await this.table.all(query.sql, query.values)
    const total   = options.all
      ? results.length
      : Number((await this.table.one(query.countSql, query.countValues)).total)
    const size    = results.length
    const { page_no, offset } = query
    const page_size = options.all ? size : query.page_size

    return {
      results,
      size,
      total,
      limit:     options.all ? size : query.limit!,
      offset,
      page_no,
      page_size,
      last_page: options.all ? 1 : Math.max(1, Math.ceil(total / page_size)),
      more:      offset + size < total,
      less:      offset > 0,
      from:      size ? offset + 1 : 0,
      to:        size ? offset + size : 0,
    }
  }
}

export default Search
