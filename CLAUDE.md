# Badger Database (JS)

Before doing anything you should familiarise yourself with the documentation.
The source is in the [website](website) directory.

This is a Javascript port of an older Perl database abstraction layer. You can
find a checked out version of that repository in `/Users/abw/projects/badger-database`.
There isn't much documentation for this version, except for the `README.md` and
the embedded POD documentation in various files.  Sorry about that.

To avoid confusion between the two, I'll try to explicitly refer to
"badger-database-js" or "badger-database".  But it's possible that I might
say "badger database" as a short-hand when I mean "badger-database-js".
The Perl version is more or less defunct code now.  It's still in use but
there's no more active development on it.  I might also refer to it as the
"old", "original" or "Perl" version.  When I'm asking you to make changes to
"badger database", I almost certainly mean the new "badger-database-js" version,
but ask if you're not sure.

For an example of how these two versions co-exists, and to better understand
the purpose of migration from the old version to the new, you should look at
[cog](/Users/abw/projects/cog).  This is an old Perl project (still in use) which
uses the old Perl version of badger-database.  Then look at
[cog-js](/Users/abw/projects/cog-js) which is a re-write in Javascript which uses
the new badger-database-js.

One important thing to note: they both use the database definitions files that
are in the `config/databases/cog` directory of
the `cog` project.

In the `tables` sub-directory there is a YAML file for each
of the tables in the database.  This contains information about the columns in
the database.  They also contain `queries` written in (mostly) SQL.  There will
be "fragments" embedded in those queries that are a single word in angle brackets,
e.g. `<example>`.  This is a reference to the `example` fragment.  Before the
query is run, those fragments are expanded.  Some fragments are automatically
generated, e.g. `<table>` is the table name, `<columns>` is a list of all
columns in the table and `<tcolumns>` is the list of all columns with the
table name prepended, e.g. `user.id, user.email, user.forename`.  Table YAML
files can also define their own custom `fragments` section.

Each database table has a `Table` module and a `Record` module, some of which
will be auto-generated at runtime.  The `Table` module is responsible for
implementing queries that are run on a database table, e.g. inserting
a new row, queries to select row, delete a row, etc.  The `Record` module is
an implementation of the Active Record pattern.  It allows code to fetch,
inspect and operate on a single row.  If there is a `table_module` defined in
the YAML file for a table then it will be in Perl module format, e.g.
`Cog::Table::Users`.  The source code for this (in the old Perl version) will
be in the `perl/lib/Cog` directory, e.g. `perl/lib/Cog/Table/Users.pm`.  The
same will be true for a `record_module`.

The Javascript version (`cog-js`) has an adapter (`lib/Database/Tables.js`)
which loads the table configuration.  It calls `prepareTableConfig()` in
`lib/Utils/Tables.js` which converts these module names to a path by removing
the leading `Cog::` and replacing `::` with `/`, e.g. `Cog::Table::Users`
becomes `Table/Users` (the case is unchanged).  The adapter then loads that
module and uses its default export as the `tableClass` or `recordClass`.
`prepareTableConfig()` also does some other mapping of table configuration
options from the old Perl-style configuration to the new JS.  On that subject,
note that the Javascript version is not a direct port of the Perl version.
They're similar and the JS version is designed to do more-or-less the same
thing as the old Perl version, but having used the old Perl version for close
to 20 years, I realised that there are some things that could be done better
and have tried to make those changes in the new JS version.

This document is a work in progress and I'll ask you to update it as we go.

We've worked before on other Javascript/Typescript badger modules.  In particular,
badger-utils, badger-timestamp, badger-filesystem-js and badger-js.  You'll find
those repositories checked out in directories alongside this one.  Looking at
them (and any memories you have saved from working on them) will help you
understand the conventions I use and how I like to work.

If you don't understand something then ask.  "I don't know" is an acceptable
answer.