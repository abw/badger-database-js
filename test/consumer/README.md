# Consumer Type Check

A small project that uses `@abw/badger-database` the way a TypeScript user
would: imported by package name (resolved through the `exports` in
`package.json` to the built `dist/` directory) and compiled with `strict`
enabled and `NodeNext` module resolution.

The library itself is compiled with `strict: false`, so this catches
problems in the published type declarations that would only show up for
users with stricter settings.

Run it with `pnpm test:consumer`.  That builds the library, regenerates
`types.ts` from `schema.ts` and type checks everything in this directory.
It isn't run by vitest: the files are only type checked.
