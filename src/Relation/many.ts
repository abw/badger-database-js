import { whereRelation } from '../Utils/Relation'
import { RelationFunction, TableRecord } from '../types'

/**
 * Fetch all related records, optionally ordered by the `order` column(s).
 */
export const many: RelationFunction<TableRecord[]> = async (record, spec) => {
  const where   = whereRelation(record, spec);
  const order   = spec.order;
  const options = order ? { order } : { };
  const table   = await record.database.table(spec.table);
  return await table.allRecords(where, options);
}

export default many
