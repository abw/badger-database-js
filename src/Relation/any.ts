import { whereRelation } from '../Utils/Relation'
import { RelationFunction, TableRecord } from '../types'

/**
 * Fetch one related record, or undefined if there isn't one.
 */
export const any: RelationFunction<TableRecord | undefined> = async (record, spec) => {
  const where = whereRelation(record, spec);
  const table = await record.database.table(spec.table);
  return await table.anyRecord(where);
}

export default any
