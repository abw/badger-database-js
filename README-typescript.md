# Typescript Conversion

December 2026

This project was converted from Javascript to Typescript for version 2.  These
are some notes on why and how it was done.  See
[website/v2-changes.md](website/v2-changes.md) for the breaking changes.

There's a lot to love about Typescript, and a few things to hate too.
If you're starting a new project then it's definitely a good idea to start
out using Typescript.  If you've got an old Javascript project then the pain
involved in migrating it to Typescript may not be worth it.

## The Problem

The problem with this project in particular is that it was written to replace
a similar library written in Perl about 25 years ago.  I've still got web sites
and other projects using that Perl code.  It still works, but for those projects
that I'm still maintaining or actively developing, I'd much rather be doing it
in Typescript (or even Javascript) these days than in Perl.  So for some of
them at least, I've begun the gradual migration away from Perl to JS/TS.

One problem stems from the fact that Perl is very not type safe.  The original
Badger Database Perl library very wasn't type safe either.  Nor was the first
implementation of the JS port for that matter.

Converting it to Typescript is non-trivial.  The deeper problem comes from the
fact that databases store untyped data.  You can run a query which returns
data joined from a dozen different tables.  There is really no option in these
cases other than to manually define the type of the data returned.

Kysely and Drizzle have demonstrated that it's certainly possible to create
type-safe database interfaces, but they have their limitations.  They're
essentially query builders with a few bits of ORM functionality thrown in here
and there.  However, they tend to force you down a particular way of working
in order to maintain that type safety.  It's not a bad thing, per se, but after
spending 25ish years using Badger Database I've really come to appreciate its
flexibility.  I don't want to get stuck using a less useful tool just to get
the type safety that it offers.

Badger Database takes a much more pragmatic view of a what a useful database
abstraction tool should be.  That is, to provide the best bits of query
builders and ORMs, but also to make it easier to write and execute raw SQL
queries for the many times when that's the best thing to do.  It also proves
lots of "short cuts" that make life easier.  Alas, some of these go against
the fundamental nature of statically scoped type safety.

## The Solution

In keeping with the pragmatical nature of this project, the solution is a
similarly pragmatic one: to provide some degree of type safety where we can.

The obvious contender is to make the table methods type safe.  When you insert
a row, it should be possible to type check the parameters that you want to
insert.  You should only be able to specify values for columns that exist and
aren't read-only (e.g. generated IDs).  The current implementation already
performs robust type checking, but it happens at runtime.  It's better than
nothing, but I'd rather have my editor tell me that I've mis-typed a parameter
name instead of waiting for my code to throw an error.

So you might be thinking that if we can type check parameters at runtime,
then surely we should be able to do it at compile time too.  Well, that would
be nice, but the problem is that the "type" that gets checked at run time is
based on the database schema specification that's passed in to the database
constructor.

And remember I mentioned those short cuts that I find so useful?  Here's one
of them - the ability to specify a list of columns as a whitespace delimited
string:

```js
const db = connect({
  database: 'sqlite://test.db',
  tables: {
    users: {
      columns: 'id name email'
    }
  }
});
```

The solution that I've come up with is to use the same code that parses
the above database schema specification.  It turns it into an expanded version
which tells us about every table and every column in every table, including information
about which columns are read-only, required, etc.

We can use that to pre-generate a set of types for each of the main actions
(`select`, `insert`, `update` and `delete`) that we can perform on each table
in the database.

The details of how to generate the types and use them are in the
[TypeScript](https://badgerpower.com/badger-database-js/typescript) page of
the documentation (source in `website/typescript.md`).

The `test/typescript/types` directory has a working example: `schema.ts`
defines the schema, `00_generate.ts` generates `types.ts` from it, and
`test/table/typed.ts` uses the generated types.

### Not Great, but Maybe Good Enough

Having to run a script to generate types isn't great.  Certainly not as great
as automatic type inference.  But I think it's a reasonable compromise.

If, like me, you define your database schema in YAML files, JSON files, or
something else, then it should be possible to watch those files for changes
and automatically re-run the type generating code.  Even if you have to
write a small TS script to load your schema definition and generate the types,
it should still be possible to watch the relevant source files and call it
automatically any time one of them changes.

And let's be honest, how often do we update database schemas anyway?  Yes,
quite often.  But when we do, that process normally involves migration scripts,
updating schema definition files and other things.  So having one additional
step that you have to run isn't all that bad.

