//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

import type { Albums as AlbumsTableClass } from './classes'
import type { Artist as ArtistsTableRecordClass } from './classes'

//---------------------------------------------------------------------------
// Table: users
//---------------------------------------------------------------------------
export type UsersTableInsertColumns = {
  name: string
  email: string
}
export type UsersTableUpdateColumns = {
  name?: string
  email?: string
}
export type UsersTableSelectColumns = {
  id?: string
  name?: string
  email?: string
}
export type UsersTableDeleteColumns = {
  id: string
}
export type UsersTableRow = {
  id: string
  name: string
  email: string
}
export type UsersTable = {
  insert: UsersTableInsertColumns
  update: UsersTableUpdateColumns
  select: UsersTableSelectColumns
  delete: UsersTableDeleteColumns
  row:    UsersTableRow
}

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
