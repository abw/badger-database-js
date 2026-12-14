// Uses the generated types.  This is type checked, not run.
import { connect, type BuilderProxy } from '@abw/badger-database'
import type { ConsumerDatabase, ArtistsTableRow } from './types.js'
import { schema } from './schema.js'

export async function usage() {
  const db = connect<ConsumerDatabase>({
    database: 'sqlite:memory',
    tables:   schema.tables,
    queries: {
      selectArtists:
        db => db.select('*').from('artists'),
      // query() returns a string or a builder, so building on a named
      // query needs a cast
      selectByName:
        db => (db.query('selectArtists') as BuilderProxy).where('name'),
    }
  })

  // table names
  const artists = await db.table('artists')
  // @ts-expect-error: no such table
  await db.table('singers')

  // table method parameters
  await artists.insert({ id: 11, name: 'Spinal Tap', genre: 'metal', volume: 11 })
  await artists.insert([{ name: 'Bobby' }, { name: 'Nigel' }])
  await artists.update({ volume: 12 }, { id: 11 })
  await artists.delete({ id: 11 })
  // @ts-expect-error: name is required
  await artists.insert({ volume: 11 })
  // @ts-expect-error: no such column
  await artists.fetchAll({ colour: 'black' })
  // @ts-expect-error: id is read-only
  await artists.update({ id: 12 }, { id: 11 })
  // @ts-expect-error: not one of the genre values
  await artists.insert({ name: 'Bobby', genre: 'jazz' })

  // rows
  const row: ArtistsTableRow = await artists.fetchOne({ id: 11 })
  const maybe: ArtistsTableRow | undefined = await artists.fetchAny({ id: 11 })
  const rows: ArtistsTableRow[] = await artists.fetchAll()
  const id: number = row.id
  // @ts-expect-error: no such column
  void row.colour

  // option-dependent results
  const reloaded: ArtistsTableRow = await artists.insertOne({ name: 'Bobby' }, { reload: true })
  const inserted = await artists.insertOne({ name: 'Bobby' }, { record: true })
  const fetched = await artists.fetchOne({ id }, { record: true })

  // records, including the custom record class
  const record = await artists.oneRecord({ id })
  const name: string = record.name
  const greeting: string = record.greeting() + inserted.greeting() + fetched.greeting()
  await record.update({ volume: 12 })
  // @ts-expect-error: id is read-only
  await record.update({ id: 12 })

  // relations
  const albums = await record.albums
  const title: string = albums[0].title
  const album = await (await db.table('albums')).oneRecord({ title })
  const artist = await album.artist
  const artistName: string = artist.name

  // custom table class
  const albumsTable = await db.table('albums')
  const titles: string[] = await albumsTable.titles()

  // named queries
  const sorted = await albumsTable.all('byTitle')

  // database named queries
  const byName = await db.all('selectByName', ['Spinal Tap'])

  // the model
  const modelArtists = await db.model.artists
  const modelRow: ArtistsTableRow = await modelArtists.fetchOne({ id })

  await db.disconnect()

  return {
    maybe, rows, reloaded, name, greeting, artistName, titles, sorted, byName, modelRow
  }
}
