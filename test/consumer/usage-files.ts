// Uses the types generated as one file per table in ./generated/.  This is
// type checked, not run.
import { connect, type TableRecord } from '@abw/badger-database'
import type { ConsumerDatabase, AlbumsTable } from './generated/index.js'
import type { ArtistsTable, ArtistsTableRow } from './generated/artists.js'
import type * as Single from './types.js'
import { schema } from './schema.js'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
const same = <A, B>(check: Equal<A, B>) => check

// the per-table types are the same as the single file types
same<ConsumerDatabase, Single.ConsumerDatabase>(true)
same<ArtistsTable, Single.ArtistsTable>(true)
same<AlbumsTable, Single.AlbumsTable>(true)

export async function usageFiles() {
  const db = connect<ConsumerDatabase>({
    database: 'sqlite:memory',
    tables:   schema.tables,
  })
  const artists = await db.table('artists')
  await artists.insert({ name: 'Spinal Tap', genre: 'metal' })
  // @ts-expect-error: name is required
  await artists.insert({ volume: 11 })
  const row: ArtistsTableRow = await artists.fetchOne({ id: 11 })

  // custom table and record classes
  const albums = await db.table('albums')
  const titles: string[] = await albums.titles()
  const artist = await artists.oneRecord({ id: row.id })
  const greeting: string = artist.greeting()

  // relations between tables in different files
  const artistAlbums: TableRecord<AlbumsTable>[] = await artist.albums
  const albumArtist = await artistAlbums[0]!.artist
  const name: string = albumArtist.name
  return { titles, greeting, name }
}
