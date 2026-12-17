import { isArray, isString } from '@abw/badger-utils'
import { SearchParamError } from '../Utils/Error'
import type { SearchChoice, SearchType, SearchTypeContext } from './types'

const paramError = (name: string, value: unknown) => {
  throw new SearchParamError(name, value)
}

const isScalar = (value: unknown): value is string | number | boolean =>
  ['string', 'number', 'boolean'].includes(typeof value)

const scalar = (value: unknown, name: string) =>
  isScalar(value)
    ? value
    : paramError(name, value)

const scalars = (values: unknown[], name: string) =>
  values.map( value => scalar(value, name) )

const inList = (values: unknown[], { column, bind }: SearchTypeContext) =>
  `${column} IN (${values.map(bind).join(', ')})`

const equals: SearchType = (value, context) =>
  isArray(value)
    ? inList(scalars(value, context.name), context)
    : `${context.column} = ${context.bind(scalar(value, context.name))}`

const like = (prefix: string, suffix: string): SearchType =>
  (value, context) => {
    const text = String(scalar(value, context.name)).replace(/[!%_]/g, '!$&')
    return context.like(prefix + text + suffix)
  }

const list: SearchType = (value, context) => {
  const { name, param } = context
  const items = scalars(
    isArray(value)
      ? value
      : String(scalar(value, name)).split(/[\s,]+/).filter(Boolean),
    name
  )
  if (! items.length) {
    return paramError(name, value)
  }
  const allowed = param.values?.map(String)
  if (allowed && ! items.every( item => allowed.includes(String(item)) )) {
    return paramError(name, value)
  }
  return inList(items, context)
}

const number = (operator: string): SearchType =>
  (value, { name, column, bind }) => {
    const n = isString(value) && value.trim() === '' ? NaN : Number(scalar(value, name))
    return Number.isFinite(n)
      ? `${column} ${operator} ${bind(n)}`
      : paramError(name, value)
  }

//-----------------------------------------------------------------------------
// Dates
//-----------------------------------------------------------------------------
const pad = (n: number) => String(n).padStart(2, '0')

const formatDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const formatTime = (date: Date) =>
  `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`

// returns a Date at midnight for a YYYY-MM-DD string, or undefined
const parseDate = (value: unknown) => {
  const match = isString(value) && value.match(/^(\d{4})-(\d\d)-(\d\d)$/)
  if (! match) {
    return undefined
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return formatDate(date) === value
    ? date
    : undefined
}

const dateFrom: SearchType = (value, { name, column, bind }) =>
  parseDate(value)
    ? `${column} >= ${bind(value)}`
    : paramError(name, value)

// before the following day, so that the whole of the day is included
const dateTo: SearchType = (value, { name, column, bind }) => {
  const date = parseDate(value) || paramError(name, value)
  date.setDate(date.getDate() + 1)
  return `${column} < ${bind(formatDate(date))}`
}

const sinceDate = (value: string, now: Date) => {
  const year  = now.getFullYear()
  const month = now.getMonth()
  const day   = now.getDate()
  const date  = (y: number, m: number, d: number) => formatDate(new Date(y, m, d))
  let match

  switch (value) {
    case 'today':
    case 'day':        return date(year, month, day)
    case 'yesterday':  return date(year, month, day - 1)
    // weeks start on Monday
    case 'week':       return date(year, month, day - (now.getDay() + 6) % 7)
    case 'month':      return date(year, month, 1)
    case 'last_month': return date(year, month - 1, 1)
    case 'year':       return date(year, 0, 1)
    case 'last_year':  return date(year - 1, 0, 1)
  }
  if ((match = value.match(/^(\d{1,5})days?$/))) {
    return date(year, month, day - Number(match[1]))
  }
  if ((match = value.match(/^(\d{1,6})hours?$/))) {
    return formatTime(new Date(now.getTime() - Number(match[1]) * 3600_000))
  }
  return parseDate(value) && value
}

const since: SearchType = (value, { name, column, bind, now }) => {
  const date = isString(value) && sinceDate(value, now)
  return date
    ? `${column} >= ${bind(date)}`
    : paramError(name, value)
}

//-----------------------------------------------------------------------------
// Choices
//-----------------------------------------------------------------------------
const choice: SearchType = (value, context) => {
  const { name, param, bind } = context
  const key     = String(scalar(value, name))
  const choices = param.choices || { }
  const match: SearchChoice = Object.hasOwn(choices, key)
    ? choices[key]!
    : paramError(name, value)

  if (isArray(match)) {
    return inList(match, context)
  }
  if (typeof match === 'object') {
    const values = [...(match.values || [ ])]
    return match.sql.replace(/\?/g, () => bind(values.shift()))
  }
  return `${context.column} = ${bind(match)}`
}

export const searchTypes: Record<string, SearchType> = {
  equals,
  choice,
  since,
  in:        list,
  contains:  like('%', '%'),
  starts:    like('', '%'),
  ends:      like('%', ''),
  min:       number('>='),
  max:       number('<='),
  date_from: dateFrom,
  date_to:   dateTo,
}
