import { whereRelation } from '../Utils/Relation'
import { RelationFunction, TableRecord } from '../types'

/**
 * Fetch exactly one related record.  Throws an error if there isn't one.
 */
export const one: RelationFunction<TableRecord> = async (record, spec) => {
  const where = whereRelation(record, spec);
  const table = await record.database.table(spec.table);
  return await table.oneRecord(where);
}

export default one
