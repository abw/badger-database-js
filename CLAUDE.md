# Badger Database (JS)

This is `@abw/badger-database`, a Javascript database abstraction layer for
Sqlite, Postgres, MySQL and MariaDB.  I'll call it "badger-database-js" to
distinguish it from the older Perl library it replaces (see below).

If you don't understand something then ask.  "I don't know" is an acceptable
answer.

## Read the documentation first

Before doing anything you should familiarise yourself with the documentation.
The source is in the [website](website) directory (a VitePress site, published
at https://badgerpower.com/badger-database-js/).  Good places to start:

- [website/implementation.md](website/implementation.md): an overview of the
  key components and how they fit together.  Read this before changing code.
- [website/tables.md](website/tables.md), [website/records.md](website/records.md)
  and [website/relations.md](website/relations.md): the table/record model.
- [website/query-fragments.md](website/query-fragments.md) and
  [website/named-queries.md](website/named-queries.md): SQL queries with
  `<fragment>` expansion.
- [website/query-builder.md](website/query-builder.md): the query builder.
- [website/limitations.md](website/limitations.md): what it deliberately
  doesn't do, and why.

The [README.md](README.md) explains the philosophy: SQL is embraced, not
hidden.  The library automates the boring 90% (CRUD queries, reusable
fragments, table and record classes) and makes it easy to drop down to raw
SQL for the rest.  Keep that in mind when suggesting changes.  Don't push it
towards being a full-blown ORM or query builder.

## Repository layout

- `src/`: the library.  `Database.ts` (with `connect()`), `Queryable.ts`,
  `Engine.ts` plus `Engine/` (Sqlite, Mysql, Postgres), `Table/`,
  `Tables.ts` (the table config provider, which is an extension point),
  `Record.ts`, `Relation/`, `Builder.ts` plus `Builder/`, `Proxy/`,
  `Query.ts`, `Transaction.ts`, `TypeGen/` (the type generator),
  `types.ts` and `Utils/`.
- `test/`: vitest tests.  They import from `src/` directly.  Shared test
  helpers are in `test/library/`.
- `website/`: documentation source.  It is built into `docs/`, which is
  committed.
- `examples/`: runnable examples linked from the docs.
- `hacks/`: scratch scripts.  These are not part of the library.
- `dist/`: build output (`tsc` and `vite`).

## Building and testing

I use `pnpm`.  See [TESTING.md](TESTING.md) for the full test setup.  The
test suite needs MySQL and Postgres running with a `test` database and a
`test`/`test` user (`bin/create_mysql_test` and `bin/create_postgres_test`
create them).  Sqlite runs in memory.

- `pnpm lib`: type check and build the library into `dist/`.  The library
  (`tsconfig.json`) is compiled with `strict`.  The tests have their own
  `test/tsconfig.json` which extends it but allows implicit `any`.
- `pnpm build`: `pnpm lib` plus `pnpm docs:build`
- `pnpm test`: runs vitest with `--ui` and coverage, so it's interactive.
  For a one-off run in the terminal use
  `pnpm vitest run --reporter=default [path]`.  `vite.config.js` sets
  the reporter to `html` (written to `tmp/test/`), so without
  `--reporter=default` you won't see any results in the terminal.
- `pnpm test:consumer`: builds the library and type checks
  `test/consumer/` against the published declarations the way a user's
  project would.  Run it after changing types.
- `pnpm docs:dev` / `pnpm docs:build`: VitePress dev server / build into `docs/`

## Version 2 and the TypeScript conversion

`master` is the released TypeScript version (2.x).  Version 1 was written in
Javascript, and the last release was 1.3.2 (tagged `v1.3.2`).  The conversion
was done on the `ts` branch, which has been merged into `master`.

Read [README-typescript.md](README-typescript.md) for the approach (pragmatic
type safety, particularly for table methods, with types generated from the
table/column definitions).  Breaking changes since version 1 are documented in
[website/v2-changes.md](website/v2-changes.md).  Version 2.0.0 is the first
stable release, so avoid making any more breaking changes in 2.x.

The other badger modules (badger-utils, badger-timestamp,
badger-filesystem-js, badger-codecs-js and badger-js) have already been
converted to TypeScript.  They're checked out alongside this repository in
`/Users/abw/badger/` and are a good reference for the conventions I use.  They
are ESM only.  I'm not concerned about CommonJS support.

## Releases

I publish to npm myself.  You may bump the version but don't publish.  My
usual commit pattern is: the change itself, then a separate
`Version X.Y.Z` commit that only touches `package.json`, then a separate
`Docs build` commit for the regenerated `docs/` directory.

## The original Perl version

badger-database-js is a port of an older Perl library, which I'll refer to as
"badger-database" (or the "old", "original" or "Perl" version).  You can find
a checked out version of that repository in
`/Users/abw/projects/badger-database`.  There isn't much documentation for
it, except for the `README.md` and the embedded POD documentation in various
files.  Sorry about that.

The Perl version is more or less defunct code now.  It's still in use but
there's no more active development on it.  I might say "badger database" as
shorthand.  When I'm asking you to make changes to "badger database" I almost
certainly mean badger-database-js, but ask if you're not sure.

The JS version is not a direct port.  It's designed to do more or less the
same thing, but having used the Perl version for close to 20 years I realised
that there are some things that could be done better and have tried to make
those changes in the JS version.

## An example of use: cog and cog-js

badger-database-js is used in a number of projects.  The following is just
**one example** of where it's used.  It's useful for understanding the
migration from Perl to JS, but it isn't definitive.  Don't treat cog-specific
conventions as requirements of the library.

[cog](/Users/abw/projects/cog) is an old Perl project (still in use) which
uses the Perl badger-database.  [cog-js](/Users/abw/projects/cog-js) is a
rewrite in Javascript which uses badger-database-js.  They both use the same
database definition files, which are in the `config/databases/cog` directory of
the `cog` project.

In the `tables` subdirectory there is a YAML file for each table in the
database.  It defines the columns and `queries` written in (mostly) SQL.  The
queries contain "fragments", which are a single word in angle brackets, e.g.
`<example>`.  This is a reference to the `example` fragment, and it is
expanded before the query is run.  Table YAML files can define their own
custom `fragments` section, and some fragments are generated automatically:

- `<table>` is the table name.
- `<columns>` is a list of all columns in the table.  In the Perl version
  these are bare column names.  In badger-database-js they are quoted and
  qualified with the table name, e.g. `"user"."id", "user"."email"`.
- `<tcolumns>` (Perl only) is the list of all columns with the table name
  prepended, e.g. `user.id, user.email, user.forename`.  cog-js defines
  `tcolumns` as an alias for `<columns>` so that the shared queries still
  work.

Each database table has a `Table` module and a `Record` module, some of which
will be auto-generated at runtime.  The `Table` module is responsible for
implementing queries that are run on a database table, e.g. inserting a new
row, selecting rows, deleting a row, etc.  The `Record` module is an
implementation of the Active Record pattern.  It allows code to fetch, inspect
and operate on a single row.  If there is a `table_module` defined in the YAML
file for a table then it will be in Perl module format, e.g.
`Cog::Table::Users`.  The Perl source code for this will be in the
`perl/lib/Cog` directory of `cog`, e.g. `perl/lib/Cog/Table/Users.pm`.  The
same applies to a `record_module`.

cog-js has its own `Tables` provider (`lib/Database/Tables.js`, a subclass of
the badger-database-js `Tables` class) which loads the table configuration.
It calls `prepareTableConfig()` in `lib/Utils/Tables.js` which converts these
module names to a path by removing the leading `Cog::` and replacing `::` with
`/`, e.g. `Cog::Table::Users` becomes `Table/Users` (the case is unchanged).
The provider then loads that module and uses its default export as the
`tableClass` or `recordClass`.  `prepareTableConfig()` also maps other table
configuration options from the Perl style to the JS style (`id_field`,
`updateable`, relation types and keys, etc.).  It's a good example of using
the `Tables` provider as an extension point.

## Working with me

We've worked together before on the other badger modules listed above.  Look
at them (and any memories you have saved from working on them) to understand
the conventions I use and how I like to work.
