//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

import type { Artist as ArtistsTableRecordClass } from '../records.js'
import type { AlbumsTable } from './albums.js'

//---------------------------------------------------------------------------
// Table: artists
//---------------------------------------------------------------------------
export type ArtistsTableInsertColumns = {
  id?: number
  name: string
  label?: string
  genre?: 'rock' | 'metal' | 'folk'
  volume?: number
}
export type ArtistsTableUpdateColumns = {
  name?: string
  label?: string
  genre?: 'rock' | 'metal' | 'folk'
  volume?: number
}
export type ArtistsTableSelectColumns = {
  id?: number
  name?: string
  label?: string
  genre?: 'rock' | 'metal' | 'folk'
  volume?: number
}
export type ArtistsTableDeleteColumns = {
  id: number
}
export type ArtistsTableRow = {
  id: number
  name: string
  label?: string
  genre?: 'rock' | 'metal' | 'folk'
  volume?: number
}
export type ArtistsTable = {
  insert: ArtistsTableInsertColumns
  update: ArtistsTableUpdateColumns
  select: ArtistsTableSelectColumns
  delete: ArtistsTableDeleteColumns
  row:    ArtistsTableRow
  relations: {
    albums: { type: 'many', table: AlbumsTable }
  }
  recordClass: ArtistsTableRecordClass
}
