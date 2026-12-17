# Searching

A table can have a `search` definition which describes how to turn a set of
parameters, e.g. from a search form or an API request, into a query.  It joins
other tables as they're needed, sorts the results and splits them into pages.

```js
const results = await users.search({
  surname:  'badger',
  role:     'admin',
  order:    'name_desc',
  page_no:  2,
})
```

Parameters that are `undefined`, `null`, an empty string or an empty array are
ignored, as are any that the definition doesn't declare.  So it's safe to pass
in parameters from a request.

## Search Definition

The definition is plain data, so it can be written in JavaScript or loaded from
a YAML file with the rest of the table configuration.

```yaml
table:   user
columns: id forename surname email company status type account_id registered
relations:
  account: account_id -> accounts.id
  roles:   id => user_roles.user_id

search:
  columns: id forename surname email company status
  select:
    name: CONCAT_WS(' ', user.forename, user.surname)
  where:
    - user.type = 'login'
  joins:
    account:
      relation: account
      select:
        account_name: account.company
    roles:
      relation: roles
  params:
    id:              equals
    surname:         contains
    role:            { column: roles.role }
    registered_from: { type: date_from, column: registered }
  sorts:
    name: surname, forename
    id:   id
  sort: name
  page_size: 25
  max_page_size: 500
```

| Option | Description |
|---|---|
| `columns` | The columns of the table to select.  The default is all of them |
| `select` | Additional columns to select, as `{ name: sql }` |
| `where` | SQL conditions which always apply |
| `group` | Columns to group by |
| `joins` | Tables that can be [joined](#joins) |
| `params` | The [parameters](#parameters) that can be searched |
| `sorts` | [Sort orders](#sorting), as `{ name: columns }` |
| `sort` | The default sort order |
| `page_size` | The default page size, 25 if unspecified |
| `max_page_size` | The largest page size allowed, 500 if unspecified |

Columns are named as they are in the table definition, or as `alias.column` for
a joined table.  Any SQL (in `select`, `where`, `on`, etc.) can use the table's
[query fragments](query-fragments), e.g. `<table>`.  The SQL is used as it is
written, so never build a definition from user input.

## Joins

A join can use one of the table's [relations](relations):

```yaml
joins:
  account:
    relation: account
```

The relation provides the table, the columns to join and any `where` clause.
`relation: items.product` follows the `product` relation of the table joined by
the `items` join.

A join can also be defined without a relation:

```yaml
joins:
  events:
    table: event_attendee
    from:  id
    to:    user_id
    many:  true
```

| Option | Description |
|---|---|
| `relation` | A relation, instead of `table`, `from` and `to` |
| `table` | The database table to join |
| `from` | The column to join from, e.g. `id` or `alias.column` |
| `to` | The column of the joined table to join to |
| `as` | The alias of the table.  The default is the name of the join |
| `type` | `left` (the default), `inner` or `right` |
| `with` | The name of a join that this one depends on |
| `on` | Additional SQL conditions |
| `select` | Additional columns to select, as `{ name: sql }` |
| `auto` | Always join the table.  The default is `true` if there's a `select` |
| `many` | There can be many joined rows.  Set automatically for `=>` and `#>` relations |

A join is added to the query when it's `auto`, or when a condition or sort
order refers to its alias, along with any joins that it depends on.

### Filtering on Many Rows

A search parameter which refers to a join with `many` rows (or a join that
depends on one) is applied using an `EXISTS` subquery.

```sql
EXISTS (
  SELECT 1 FROM user_role AS roles
  WHERE roles.user_id = user.id AND (roles.role = ?)
)
```

So each matching row is returned once, and any values selected from the same
table aren't affected by the filter.

To select values from many rows, use an aggregate function and set `group`.

```yaml
group: id
joins:
  roles:
    relation: roles
    select:
      roles: GROUP_CONCAT(roles.role)
```

Note that Postgres requires any other selected columns of joined tables to be
listed in `group` as well.  Also be aware that joining two tables with many
rows in this way will multiply the rows that are aggregated.

## Parameters

Each parameter has a `type` and a `column`, which defaults to the name of the
parameter.  If you only want to specify the type then you can write it as a
string, e.g. `surname: contains`.  Use `sql` instead of `column` to search an
SQL expression.

| Type | Condition |
|---|---|
| `equals` | Equal to the value, or any of an array of values.  This is the default |
| `contains` | Case-insensitive match for the text anywhere in the column |
| `starts` | Case-insensitive match at the start of the column |
| `ends` | Case-insensitive match at the end of the column |
| `in` | Any of an array, or a comma or space separated list, optionally limited to `values` |
| `min` | Greater than or equal to a number |
| `max` | Less than or equal to a number |
| `date_from` | On or after a `YYYY-MM-DD` date |
| `date_to` | On or before a `YYYY-MM-DD` date |
| `since` | Since a date: `today`, `yesterday`, `week` (from Monday), `month`, `last_month`, `year`, `last_year`, `7days`, `12hours` or `YYYY-MM-DD` |
| `choice` | One of the `choices` |

The `%` and `_` characters have no special meaning in the text matching types.
Dates are calculated in the local time zone.

A `choice` parameter defines what each permitted value matches: a single value,
a list of values, or SQL with any values for its `?` placeholders.

```yaml
progress:
  type:   choice
  column: status
  choices:
    completed:   completed
    in_progress: [pending, placed, processing]
    overdue:
      sql:    orders.due < CURRENT_DATE AND orders.status != ?
      values: [completed]
```

An invalid value throws a `SearchParamError`, which has `param` and `value`
properties.  A mistake in the definition throws a `SearchDefinitionError`.

### Custom Types

A parameter type is a function which returns an SQL condition.  Values must be
added using `bind()`, which returns the placeholder to use.

```js
const searchTypes = {
  initial: (value, { column, bind }) =>
    `SUBSTR(${column}, 1, 1) = ${bind(value)}`
}
```

The function is also passed the parameter `name`, its definition as `param`,
the current time as `now` and a `like(pattern)` function for a case-insensitive
match, using `!` to escape wildcard characters.  It can return nothing if there
is no condition to apply.

Add custom types to the table configuration as `searchTypes`, or define them in
a [table class](table-class).

```js
class Users extends Table {
  searchTypes = { initial }
}
```

## Sorting

The `order` parameter is the name of one of the `sorts`, optionally followed by
`_desc` or `_reverse` to reverse it.  An unknown name uses the default.

A sort order is a list of columns, or names of columns in `select`, each
optionally followed by `asc` or `desc`, e.g. `surname, registered desc`.  The
table's keys are always added at the end, so that rows stay in the same order
from one page to the next.

## Results

The `page_no` (starting from 1) and `page_size` parameters select a page of
results.  `search()` returns an object containing:

| Property | Description |
|---|---|
| `results` | The rows |
| `size` | The number of rows returned |
| `total` | The number of rows that match |
| `page_no`, `page_size` | The page returned |
| `last_page` | The number of the last page |
| `limit`, `offset` | The limit and offset used |
| `from`, `to` | The numbers of the first and last rows, counting from 1 |
| `more`, `less` | There are matching rows after or before these ones |

The rows are plain objects, not records.

## Options

The second argument to `search()` has options which shouldn't come from a
request.

```js
// every matching row, without paging
const results = await users.search(params, { all: true })
```

The `now` option sets the current time used by the `since` type.

## Debugging

`searchQuery()` takes the same arguments as `search()` and returns the `sql` and
`values` (and `countSql` and `countValues`) without running them.
