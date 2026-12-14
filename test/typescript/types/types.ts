//==========================================================================
// WARNING:
//   These types are generated automatically from the database schema.
//   Any changes you make here may be lost.
//==========================================================================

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
}

//---------------------------------------------------------------------------
// Database
//---------------------------------------------------------------------------
export interface DemoDatabase {
  tables: {
    users: UsersTable
    artists: ArtistsTable
  }
}
