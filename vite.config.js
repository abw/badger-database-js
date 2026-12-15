import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import pkg from './package.json' with { type: 'json' }

// dependencies, database drivers and node built-ins aren't bundled
const external = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies),
  /^node:/,
]

export default defineConfig({
  resolve: {
    // resolve the @/src/* etc. paths in tsconfig.json
    tsconfigPaths: true,
  },
  plugins: [
    dts({
      // bundle the declarations into one index.d.ts: the source uses
      // extensionless imports which NodeNext consumers can't resolve
      bundleTypes: true,
      exclude: [
        'test',
        'website'
      ],
    })
  ],
  build: {
    ssr: true,
    sourcemap: true,
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      name: '@abw/badger-database',
      fileName: 'badger-database'
    },
    rolldownOptions: {
      output: {
        // ssr: true ignores lib.fileName, so set the entry file name here
        entryFileNames: 'badger-database.js',
      },
      external,
    }
  },
  test: {
    include: ['test/**/*.[jt]s'],
    exclude: ['test/library/*.[jt]s', 'test/typescript/types/**/*.[jt]s', 'test/consumer/**'],
    reporters: ['html'],
    fileParallelism: false,
    outputFile: './tmp/test/index.html',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reportsDirectory: './tmp/coverage'
    },
  },
})

