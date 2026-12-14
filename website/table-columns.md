# Table Columns

For simple cases you can define table columns using a whitespace delimited string,
e.g. `id name email`.

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: 'id name email'
    }
  }
});
const users = await db.table('users');
```

You don't have to include all of the columns in the database table if you don't
want to for some reason.  If there are columns that you don't want or need to
access from your application code then you can omit them.  Just be warned that
you won't be able to access any columns that aren't defined here.

## Column Flags

You can add flags to the column names.  These include `id` to denote the unique
identifier (this is optional if the column is already called `id` as we assume
that's the default name for the id column), `required` to indicate
that a column must be provided when a row is inserted, `readonly` to indicate
that a column cannot be inserted or updated, and `fixed` to indicated that the
column can be inserted but then can't be updated.  There's also `nullable`,
which is used by the type generator (see [Column Types](#column-types)
below).  Multiple flags can be added, each separated by a colon.

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: 'id:readonly name:required email:required:fixed'
    }
  }
});
```

If you try to insert a row without providing any of the `required` columns
then an error will be throw.

```js
// Throws a ColumnValidationError: 'Missing required column "email" for the users table'
await users.insert({
  name: 'Brian Badger',
});
```

The same thing will happen if you try to insert or update a `readonly` column.

```js
// Throws a ColumnValidationError: 'The "id" column is readonly in the users table'
await users.insert({
  id:    999,
  name:  'Brian Badger',
  email: 'brian@badgerpower.com',
});
```

If a column is marked as `fixed` then you can insert it, but not update it.

```js
// Throws a ColumnValidationError: 'The "email" column is fixed in the users table'
await users.update(
  { email: 'brian-the-badger@badgerpower.com' },
  { id: 999 }
);
```

There may be times when you want to insert rows with pre-defined ids.  That's fine -
you don't have to define your id column as being `readonly` in this case.  However, you
might want to mark it as `fixed` so that it's not possible to update at any point in
the future.

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: 'id:fixed name:required email:required'
    }
  }
});
const users = await db.table('users');

// This is fine - id isn't readonly
await users.insert({
  id:    999,
  name:  'Brian Badger',
  email: 'brian@badgerpower.com',
});
```

If your unique ID column isn't called `id` then you can mark the relevant column
using the `id` tag.

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: 'user_id:readonly:id name:required email:required'
    }
  }
});
```

In the rare cases where you don't have a unique id column and instead you have multiple
keys that are used to uniquely identify a row then you can mark them with the `key` tag.
For example, you might have an `employee` table which has rows that are uniquely identified
by the `company_id` and `user_id` columns.

```js
const db = connect({
  // ...database, etc...
  tables: {
    employees: {
      columns: 'company_id:key user_id:key job_title'
    }
  }
});
```

Note that some databases (e.g. Sqlite) will automatically create an `id` for each
row regardless.  There certainly are valid cases where you might chose to NOT have
a unique id column in a database but they are generally few and far between.
See [this Stack Overflow post](https://stackoverflow.com/questions/1207983/in-general-should-every-table-in-a-database-have-an-identity-field-to-use-as-a) for
further enlightenment.

## Expanded Form

Defining the columns using a string is a convenient short hand for simpler
tables.  The more explicit form is to use an object with the column names as
keys.  The corresponding values can be strings containing any flags for the
columns, or an empty string if there aren't any.

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: {
        user_id: 'readonly:id',
        name:    'required',
        email:   'required',
        comment: '',
    }
  }
});
```

Or you can fully expand them like so:

```js
const db = connect({
  // ...database, etc...
  tables: {
    users: {
      columns: {
        user_id: {
          readonly: true,
          id:       true
        },
        name: {
          required: true
        }
        email: {
          required: true
        }
        comment: { }
      }
    }
  }
});
```

## Column Types

Columns can also have a `type` and a list of allowed `values`.  These are
used by the type generator to generate Typescript types for the tables
(see [TypeScript](typescript)).  They aren't checked at runtime.

The `type` is a Typescript type, e.g. `number`.  If you don't specify a type
then it defaults to `string`.

```js
columns: 'id:type=number name:required'
```

Use `values` to list the allowed values for a column.  The type generator
turns them into a union type, e.g. `'pending' | 'active' | 'expired'`.  In
the short form the values must be separated by `|` (because commas and
whitespace separate the columns).

```js
columns: 'id:type=number status:values=pending|active|expired'
```

In the expanded form, the values can be a string of values separated by `|`,
commas or whitespace, or an array.

```js
columns: {
  id: {
    type: 'number'
  },
  status: {
    values: ['pending', 'active', 'expired']
  }
}
```

The values are strings unless the column has `type=number`, in which case
they must be numbers, e.g. `rating:type=number:values=1|2|3|4|5`, which
generates `1 | 2 | 3 | 4 | 5`.

Any other Typescript type can be specified as the `type`, e.g. `Date` or
`string[]`.  Types containing whitespace or colons (e.g. `{ a: number }`)
must be specified in the expanded form.

Mark a column as `nullable` if it can be `NULL` in the database.  The type
generator adds `| null` to its type, so that rows fetched from the table
can have `null` for the column, and you can insert or update it with
`null`, or select rows where it is `null` (`WHERE label IS NULL`).

```js
columns: 'id:type=number name:required label:nullable volume:type=number:nullable'
```

This generates `label?: string | null` and `volume?: number | null`.  Like
the `type` and `values`, it isn't checked at runtime.

## Where Next?

In the section we'll look at the [table methods](table-methods.html)
which are provided to automatically generate queries to insert, update,
fetch and delete rows.
