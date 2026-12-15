// Tests for a database typed with the types generated as one file per table
// (the outputDir option) in test/typescript/types/files.  They should be the
// same as the types generated in one file.
import { expect, expectTypeOf, test } from 'vitest'
import { connect } from '@/src/Database'
import { TableRecord } from '@/src/types'
import { schema } from '@/test/typescript/types/schema'
import { Albums } from '@/test/typescript/types/classes'

// imported from the index file and directly from a table file
import type { DemoDatabase, AlbumsTable, ArtistsTableRow } from '@/test/typescript/types/files/index'
import type { ArtistsTable } from '@/test/typescript/types/files/artists'
import type * as Single from '@/test/typescript/types/types'

test( 'the per-table types are the same as the single file types',
  () => {
    expectTypeOf<DemoDatabase>().toEqualTypeOf<Single.DemoDatabase>()
    expectTypeOf<ArtistsTable>().toEqualTypeOf<Single.ArtistsTable>()
    expectTypeOf<AlbumsTable>().toEqualTypeOf<Single.AlbumsTable>()
    expectTypeOf<ArtistsTableRow>().toEqualTypeOf<Single.ArtistsTableRow>()
  }
)

test( 'a database typed with the per-table types',
  async () => {
    const db = connect<DemoDatabase>({
      database: 'sqlite:memory',
      tables: {
        artists: {
          ...schema.tables.artists,
          queries: {
            create: 'CREATE TABLE artists (id INTEGER PRIMARY KEY ASC, name TEXT, volume INTEGER, genre TEXT)'
          }
        },
        albums: {
          ...schema.tables.albums,
          queries: {
            create: 'CREATE TABLE albums (id INTEGER PRIMARY KEY ASC, artist_id INTEGER, title TEXT, year INTEGER)'
          }
        }
      }
    })
    const artists = await db.table('artists')
    await artists.run('create')
    await artists.insert({ name: 'Spinal Tap', volume: 11, genre: 'metal' })
    // @ts-expect-error: 'label' is not a column
    await expect(artists.insert({ name: 'Bobby', label: 'Polymer' })).rejects.toThrow()

    const albums = await db.table('albums')
    expectTypeOf(albums).toEqualTypeOf<Albums>()
    await albums.run('create')
    await albums.insert({ artist_id: 1, title: 'Smell the Glove', year: 1982 })

    // relations between tables in different files, in both directions
    const artist = await artists.oneRecord({ id: 1 })
    expect(artist.greeting()).toBe('Hello Spinal Tap')
    const artistAlbums = await artist.albums
    expectTypeOf(artistAlbums).toEqualTypeOf<TableRecord<AlbumsTable>[]>()
    const albumArtist = await artistAlbums[0].artist
    expectTypeOf(albumArtist).toEqualTypeOf<TableRecord<ArtistsTable>>()
    expect(albumArtist.name).toBe('Spinal Tap')
    await db.disconnect()
  }
)
