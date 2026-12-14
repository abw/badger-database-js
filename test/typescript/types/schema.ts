// Database schema used to generate the types in ./types.ts.  Run
// ./00_generate.ts to regenerate them after changing this file.
// The test/typegen/typegen.ts test checks that types.ts is up to date.
import type { TypeGenSchema } from '../../../src/TypeGen'

// `satisfies` checks the schema while preserving the literal types, e.g.
// `type: 'map'` instead of `type: string`
export const schema = {
  tables: {
    users: {
      columns: 'id:readonly name:required email:required'
    },
    artists: {
      columns: 'id:fixed:type=number name:required:type=string volume:type=number genre:values=rock|metal|folk',
      relations: {
        albums: 'id => albums.artist_id',
        album_titles: {
          type:  'map',
          table: 'albums',
          from:  'id',
          to:    'artist_id',
          key:   'id',
          value: 'title',
        },
      }
    },
    albums: {
      columns: 'id:readonly:type=number artist_id:required:type=number title:required year:type=number',
      relations: {
        artist: 'artist_id -> artists.id',
        // relations with a custom load function can't be typed
        liner_notes: {
          load: async () => 'These go to eleven'
        }
      }
    },
  }
} satisfies TypeGenSchema

export const typegenConfig = {
  name: 'demo'
}
