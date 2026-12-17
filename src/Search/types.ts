import type { QueryRow } from '../types'

export type SearchParams = Record<string, unknown>

export type SearchJoinSpec = {
  /** A relation of the table, or `join.relation` for a relation of a joined table */
  relation?: string
  /** The table to join, for a join without a relation */
  table?: string
  /** The column to join from, e.g. `id` or `alias.column` */
  from?: string
  /** The column of the joined table to join to */
  to?: string
  /** The alias of the joined table, which defaults to the name of the join */
  as?: string
  type?: 'left' | 'inner' | 'right'
  /** The name of a join that this one depends on */
  with?: string
  /** Additional SQL conditions for the join */
  on?: string | string[]
  /** Additional columns to select, as `{ name: sql }` */
  select?: Record<string, string>
  /** Always join the table.  The default is true if there's a `select` */
  auto?: boolean
  /** There can be many joined rows, so filters use `EXISTS` */
  many?: boolean
}

export type SearchChoice =
  string | number | Array<string | number> | { sql: string, values?: unknown[] }

export type SearchParamSpec = {
  type?: string
  /** The column to search, e.g. `name` or `alias.column` */
  column?: string
  /** An SQL expression to search, instead of a column */
  sql?: string
  /** The allowed values for the `in` type */
  values?: Array<string | number>
  /** The values allowed by the `choice` type, and what each one matches */
  choices?: Record<string, SearchChoice>
}

export type SearchSpec = {
  /** The columns of the table to select, which defaults to all of them */
  columns?: string | string[]
  /** Additional columns to select, as `{ name: sql }` */
  select?: Record<string, string>
  /** SQL conditions which always apply */
  where?: string | string[]
  /** Columns to group by */
  group?: string | string[]
  joins?: Record<string, SearchJoinSpec>
  /** The parameters that can be searched.  A string is the parameter type */
  params?: Record<string, string | SearchParamSpec | null>
  /** The sort orders, as `{ name: columns }` */
  sorts?: Record<string, string | string[]>
  /** The default sort order */
  sort?: string
  page_size?: number
  max_page_size?: number
}

export type SearchTypeContext = {
  /** The name of the parameter */
  name: string
  /** The quoted column or SQL expression to search */
  readonly column: string
  /** The parameter definition */
  param: SearchParamSpec
  /** The current time, for relative dates */
  now: Date
  /** Returns the placeholder to use in the SQL for a value */
  bind: (value: unknown) => string
  /**
   * Returns a case-insensitive `LIKE` condition for the column.  `!` escapes
   * the wildcard characters in the pattern.
   */
  like: (pattern: string) => string
}

/**
 * A function to generate the SQL condition for a search parameter.  Values
 * must be added to the SQL with `bind()`.  It can return nothing if there's no
 * condition to apply.
 */
export type SearchType = (
  value: any,
  context: SearchTypeContext
) => string | undefined

export type SearchTypes = Record<string, SearchType>

export type SearchOptions = {
  /** Return all the matching rows, without paging */
  all?: boolean
  /** The current time, for relative dates */
  now?: Date
}

export type SearchQuery = {
  sql: string
  values: any[]
  countSql: string
  countValues: any[]
  page_no: number
  page_size: number
  limit: number | undefined
  offset: number
}

export type SearchResults<Row = QueryRow> = {
  results: Row[]
  /** The number of rows returned */
  size: number
  /** The number of rows that match */
  total: number
  limit: number
  offset: number
  page_no: number
  page_size: number
  last_page: number
  /** There are matching rows after these ones */
  more: boolean
  /** There are matching rows before these ones */
  less: boolean
  /** The number of the first row, counting from 1 */
  from: number
  /** The number of the last row */
  to: number
}
