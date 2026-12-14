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
  id?: string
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
// Database
//---------------------------------------------------------------------------
export interface DemoDatabase {
  tables: {
    users: UsersTable
  }
}
