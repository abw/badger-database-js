//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

export type * from './users'
export type * from './artists'
export type * from './albums'

import type { UsersTable } from './users'
import type { ArtistsTable } from './artists'
import type { AlbumsTable } from './albums'

//---------------------------------------------------------------------------
// Database
//---------------------------------------------------------------------------
export interface DemoDatabase {
  tables: {
    users: UsersTable
    artists: ArtistsTable
    albums: AlbumsTable
  }
}
