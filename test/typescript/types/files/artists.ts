//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

import type { Artist as ArtistsTableRecordClass } from '../classes'
import type { AlbumsTable } from './albums'

//---------------------------------------------------------------------------
// Table: artists
//---------------------------------------------------------------------------
export type ArtistsTableInsertColumns = {
  id?: number
  name: string
  volume?: number
  genre?: 'rock' | 'metal' | 'folk'
}
export type ArtistsTableUpdateColumns = {
  name?: string
  volume?: number
  genre?: 'rock' | 'metal' | 'folk'
}
export type ArtistsTableSelectColumns = {
  id?: number
  name?: string
  volume?: number
  genre?: 'rock' | 'metal' | 'folk'
}
export type ArtistsTableDeleteColumns = {
  id: number
}
export type ArtistsTableRow = {
  id: number
  name: string
  volume?: number
  genre?: 'rock' | 'metal' | 'folk'
}
export type ArtistsTable = {
  insert: ArtistsTableInsertColumns
  update: ArtistsTableUpdateColumns
  select: ArtistsTableSelectColumns
  delete: ArtistsTableDeleteColumns
  row:    ArtistsTableRow
  relations: {
    albums: { type: 'many', table: AlbumsTable }
    album_titles: { type: 'map', table: AlbumsTable, value: 'title' }
  }
  recordClass: ArtistsTableRecordClass
}
