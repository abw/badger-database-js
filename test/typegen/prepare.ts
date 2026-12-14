import { expect, test } from 'vitest'
import { prepareColumnType, prepareTableActionsColumnSpecs, prepareTableColumnSpecs } from '@/src/TypeGen/Prepare'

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

//--------------------------------------------------------------------------
// prepareColumnType()
//--------------------------------------------------------------------------
test( 'column type defaults to string',
  () => expect(
    prepareColumnType('artists', 'name', { })
  ).toBe('string')
)

test( 'column type',
  () => expect(
    prepareColumnType('artists', 'id', { type: 'number' })
  ).toBe('number')
)

test( 'column values as a string',
  () => expect(
    prepareColumnType('artists', 'genre', { values: 'rock|metal|folk' })
  ).toBe("'rock' | 'metal' | 'folk'")
)

test( 'column values as a string with commas and whitespace',
  () => expect(
    prepareColumnType('artists', 'genre', { values: 'rock, metal folk' })
  ).toBe("'rock' | 'metal' | 'folk'")
)

test( 'column values as an array',
  () => expect(
    prepareColumnType('artists', 'genre', { values: ['rock', 'heavy metal'] })
  ).toBe("'rock' | 'heavy metal'")
)

test( 'column values with quotes and backslashes are escaped',
  () => expect(
    prepareColumnType('artists', 'genre', { values: ["rock'n'roll", 'back\\slash'] })
  ).toBe("'rock\\'n\\'roll' | 'back\\\\slash'")
)

test( 'column values with type=string',
  () => expect(
    prepareColumnType('artists', 'genre', { type: 'string', values: 'rock,metal' })
  ).toBe("'rock' | 'metal'")
)

test( 'column values with type=number',
  () => expect(
    prepareColumnType('artists', 'volume', { type: 'number', values: '1|2|11' })
  ).toBe('1 | 2 | 11')
)

test( 'column values with type=number and an invalid number',
  () => expect(
    () => prepareColumnType('artists', 'volume', { type: 'number', values: '1|two|11' })
  ).toThrow('Invalid number value for the artists.volume column: two')
)

test( 'column values with another type',
  () => expect(
    () => prepareColumnType('artists', 'active', { type: 'boolean', values: 'true,false' })
  ).toThrow('Values can only be specified for string or number columns, not boolean (artists.active)')
)

test( 'column with empty values',
  () => expect(
    () => prepareColumnType('artists', 'genre', { values: '' })
  ).toThrow('No values specified for the artists.genre column')
)

test( 'row columns with values in short form',
  () => expect(
    prepareTableColumnSpecs('artists', {
      columns: 'id:type=number genre:values=rock|metal|folk:required'
    })
  ).toStrictEqual([
    { name: 'id',    type: 'number',                     optional: false },
    { name: 'genre', type: "'rock' | 'metal' | 'folk'", optional: false },
  ])
)

//--------------------------------------------------------------------------
// nullable columns
//--------------------------------------------------------------------------
test( 'nullable column type',
  () => expect(
    prepareColumnType('artists', 'label', { nullable: true })
  ).toBe('string | null')
)

test( 'nullable column type with type and values',
  () => {
    expect(
      prepareColumnType('artists', 'volume', { type: 'number', nullable: true })
    ).toBe('number | null')
    expect(
      prepareColumnType('artists', 'genre', { values: 'rock|metal', nullable: true })
    ).toBe("'rock' | 'metal' | null")
  }
)

test( 'nullable function type is in parentheses',
  () => expect(
    prepareColumnType('artists', 'callback', { type: '() => void', nullable: true })
  ).toBe('(() => void) | null')
)

test( 'row columns with nullable in short form',
  () => expect(
    prepareTableColumnSpecs('artists', {
      columns: 'id:type=number name:required label:nullable volume:type=number:nullable'
    })
  ).toStrictEqual([
    { name: 'id',     type: 'number',        optional: false },
    { name: 'name',   type: 'string',        optional: false },
    { name: 'label',  type: 'string | null', optional: true },
    { name: 'volume', type: 'number | null', optional: true },
  ])
)

test( 'action columns with nullable columns',
  () => {
    const specs = prepareTableActionsColumnSpecs('artists', {
      columns: 'id:type=number:readonly name:required label:nullable'
    })
    expect(specs.insert).toStrictEqual([
      { name: 'name',  type: 'string',        optional: false },
      { name: 'label', type: 'string | null', optional: true },
    ])
    expect(specs.update).toStrictEqual([
      { name: 'name',  type: 'string',        optional: true },
      { name: 'label', type: 'string | null', optional: true },
    ])
    expect(specs.select).toStrictEqual([
      { name: 'id',    type: 'number',        optional: true },
      { name: 'name',  type: 'string',        optional: true },
      { name: 'label', type: 'string | null', optional: true },
    ])
  }
)
