import { expect, test } from 'vitest'
import { prepareTableColumnSpecs } from '@/src/TypeGen/Prepare'

test( 'row columns: id is not optional',
  () => expect(
    prepareTableColumnSpecs('artists', {
      columns: 'id:fixed:type=number name:required label'
    })
  ).toStrictEqual([
    { name: 'id',    type: 'number', optional: false },
    { name: 'name',  type: 'string', optional: false },
    { name: 'label', type: 'string', optional: true },
  ])
)

test( 'row columns: custom id is not optional',
  () => expect(
    prepareTableColumnSpecs('albums', {
      columns: 'album_id:id:readonly:type=number title year'
    })
  ).toStrictEqual([
    { name: 'album_id', type: 'number', optional: false },
    { name: 'title',    type: 'string', optional: true },
    { name: 'year',     type: 'string', optional: true },
  ])
)

test( 'row columns: compound keys are not optional',
  () => expect(
    prepareTableColumnSpecs('album_tracks', {
      columns: 'album_id:key:type=number track_id:key:type=number position:type=number'
    })
  ).toStrictEqual([
    { name: 'album_id', type: 'number', optional: false },
    { name: 'track_id', type: 'number', optional: false },
    { name: 'position', type: 'number', optional: true },
  ])
)
