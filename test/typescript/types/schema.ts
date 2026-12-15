// Database schema used to generate the types in ./types.ts and ./files/.  Run
// ./00_generate.ts to regenerate them after changing this file.
// The test/typegen/typegen.ts test checks that they are up to date.
import type { TypeGenConfig, TypeGenSchema } from '../../../src/TypeGen'
import { Albums, Artist } from './classes'

// `satisfies` checks the schema while preserving the literal types, e.g.
// `type: 'map'` instead of `type: string`
export const schema = {
  tables: {
    users: {
      columns: 'id:readonly name:required email:required'
    },
    artists: {
      columns: 'id:fixed:type=number name:required:type=string volume:type=number genre:values=rock|metal|folk',
      recordClass: Artist,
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
      tableClass: Albums,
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

export const typegenConfig: TypeGenConfig = {
  name: 'demo',
  // module paths are relative to the generated types.ts file
  tableClasses: {
    albums: { module: './classes', export: 'Albums' }
  },
  recordClasses: {
    artists: { module: './classes', export: 'Artist' }
  },
}

// the same types written as one file per table in ./files/
export const typegenFilesConfig: TypeGenConfig = {
  name: 'demo',
  // module paths are relative to the generated ./files directory
  tableClasses: {
    albums: { module: '../classes', export: 'Albums' }
  },
  recordClasses: {
    artists: { module: '../classes', export: 'Artist' }
  },
}
