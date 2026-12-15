//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

export type * from './artists.js'
export type * from './albums.js'

import type { ArtistsTable } from './artists.js'
import type { AlbumsTable } from './albums.js'

//---------------------------------------------------------------------------
// Database
//---------------------------------------------------------------------------
export interface ConsumerDatabase {
  tables: {
    artists: ArtistsTable
    albums: AlbumsTable
  }
}
