// Custom table and record classes for the tables in ./schema.ts.  These
// are typed using the generated types, and the generated types refer back
// to them via the tableClasses and recordClasses options in ./schema.ts.
import Table from '../../../src/Table'
import Record from '../../../src/Record'
import type { AlbumsTable, ArtistsTable } from './types'

export class Albums extends Table<AlbumsTable> {
  async titles(): Promise<string[]> {
    const albums = await this.fetchAll({ }, { order: 'year' })
    return albums.map( album => album.title )
  }
}

export class Artist extends Record<ArtistsTable> {
  greeting(): string {
    return `Hello ${this.row.name}`
  }
}
