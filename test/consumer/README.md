# Consumer Type Check

A small project that uses `@abw/badger-database` the way a TypeScript user
would: imported by package name (resolved through the `exports` in
`package.json` to the built `dist/` directory) and compiled with `strict`
enabled and `NodeNext` module resolution.

The library is compiled with `strict` too, but this checks the published
type declarations as users see them: the bundled `index.d.ts`, resolved
through the package `exports`, with `skipLibCheck` disabled.  It also
checks that the generated types work with custom table and record classes.

Run it with `pnpm test:consumer`.  That builds the library, regenerates
`types.ts` from `schema.ts` and type checks everything in this directory.
It isn't run by vitest: the files are only type checked.

`generate.ts` also writes the same types as one file per table, using the
`outputDir` option, to the `generated/` directory.  `usage-files.ts` checks
that they're the same as the types in `types.ts` and that the imports between
them work with `NodeNext` module resolution.
