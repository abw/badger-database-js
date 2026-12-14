import { whereRelation } from '../Utils/Relation'
import { RelationFunction, RelationMap } from '../types'

/**
 * Fetch all related records and return them as an object indexed by the
 * `key` column (defaulting to the id column of the record's table).  If a
 * `value` column is specified then the value of that column is returned for
 * each record instead of the record itself.
 */
export const map: RelationFunction<RelationMap> = async (record, spec) => {
  const where   = whereRelation(record, spec);
  // a map relation needs a key: the table id by default
  const key     = (spec.key || record.table.id)!;
  const value   = spec.value;
  const table   = await record.database.table(spec.table);
  const records = await table.allRecords(where);
  return records.reduce(
    (hash, record) => {
      hash[record[key]] = value ? record[value] : record;
      return hash
    },
    { } as RelationMap
  );
}

export default map
