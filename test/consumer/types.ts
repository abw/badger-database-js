//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

import type AlbumsTableClass from './tables/Albums.js'
import type { Artist as ArtistsTableRecordClass } from './records.js'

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
  }
  tableClass: AlbumsTableClass
}

//---------------------------------------------------------------------------
// Database
//---------------------------------------------------------------------------
export interface ConsumerDatabase {
  tables: {
    artists: ArtistsTable
    albums: AlbumsTable
  }
}
