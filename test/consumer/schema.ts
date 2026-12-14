import type { TypeGenSchema } from '@abw/badger-database'
import { Albums } from './tables/Albums.js'
import { Artist } from './records.js'

// `satisfies` checks the schema while preserving the literal types
export const schema = {
  tables: {
    artists: {
      columns: 'id:fixed:type=number name:required label genre:values=rock|metal|folk volume:type=number',
      recordClass: Artist,
      relations: {
        albums: 'id => albums.artist_id',
      }
    },
    albums: {
      columns: {
        id:        { id: true, readonly: true, type: 'number' },
        artist_id: { required: true, type: 'number' },
        title:     'required',
        year:      { type: 'number' },
      },
      tableClass: Albums,
      queries: {
        byTitle: 'SELECT <columns> FROM <table> ORDER BY title',
      },
      relations: {
        artist: 'artist_id -> artists.id',
      }
    }
  }
} satisfies TypeGenSchema
