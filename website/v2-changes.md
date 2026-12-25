# Version 2 Changes

Version 2 has been ported from Javascript to TypeScript.  There are a few
minor breaking changes between versions 1 and 2, described below.

## TypeScript

The module now includes TypeScript type declarations.  You can continue to
use it from Javascript exactly as before.

If you're using TypeScript then you can generate types from your database
schema so that table names, table method parameters, rows and records are
type checked.  See [TypeScript](typescript) for details.

## ESM Only

Version 1 included both CommonJS and ES module builds.  Version 2 is only
available as an ES module.  Use `import` to load it.

```js
import { connect } from '@abw/badger-database'
```

## Node.js Version

Version 2 requires Node.js version 22 or later.

## Renamed and Removed Exports

Some of the lower level constants have been renamed.  You're only likely to
be affected by this if you were importing them into your own code.

| Version 1                | Version 2                     |
|--------------------------|-------------------------------|
| `databaseAliases`        | `DATABASE_CONNECTION_ALIASES` |
| `databaseStringElements` | `MATCH_DATABASE_ELEMENTS`     |
| `databaseStringRegex`    | `MATCH_DATABASE_URL`          |

The `format()` function is no longer exported.  Import it from
[@abw/badger-utils](https://www.npmjs.com/package/@abw/badger-utils) instead.

```js
import { format } from '@abw/badger-utils'
```

## connect()

Any engine-specific configuration options can be specified as the
`engineOptions` top-level configuration option.  There is no change here
between versions 1 and 2.

```js
const db = connect({
  database: {
    engine:   'sqlite',
    filename: ':memory:',
  },
  // No change here - this continues to work as before
  engineOptions: {
    verbose: console.log
  }
})
```

Alternately, you can add them as an `options` object in the `database`
top-level configuration object.

```js
const db = connect({
  database: {
    engine:   'sqlite',
    filename: ':memory:',
    // The new way to define additional options
    options: {
      verbose:  console.log
    }
  }
})
```

In version 1 it was possible to include any options directly into the `database`
configuration option.  This is no longer supported.

```js
const db = connect({
  database: {
    engine:   'sqlite',
    filename: ':memory:',
    // DON'T DO THIS ANY MORE!  Move into an `options` sub-object
    verbose:  console.log
  }
})
```
