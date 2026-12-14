import { Table } from '@abw/badger-database'
import type { AlbumsTable } from '../types.js'

export class Albums extends Table<AlbumsTable> {
  async titles(): Promise<string[]> {
    const albums = await this.fetchAll({ }, { order: 'year' })
    return albums.map( album => album.title )
  }
}

export default Albums
