//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

import type { Albums as AlbumsTableClass } from '../classes'
import type { ArtistsTable } from './artists'

//---------------------------------------------------------------------------
// Table: albums
//---------------------------------------------------------------------------
export type AlbumsTableInsertColumns = {
  artist_id: number
  title: string
  year?: number
}
export type AlbumsTableUpdateColumns = {
  artist_id?: number
  title?: string
  year?: number
}
export type AlbumsTableSelectColumns = {
  id?: number
  artist_id?: number
  title?: string
  year?: number
}
export type AlbumsTableDeleteColumns = {
  id: number
}
export type AlbumsTableRow = {
  id: number
  artist_id: number
  title: string
  year?: number
}
export type AlbumsTable = {
  insert: AlbumsTableInsertColumns
  update: AlbumsTableUpdateColumns
  select: AlbumsTableSelectColumns
  delete: AlbumsTableDeleteColumns
  row:    AlbumsTableRow
  relations: {
    artist: { type: 'one', table: ArtistsTable }
    liner_notes: { type: 'unknown' }
  }
  tableClass: AlbumsTableClass
}
