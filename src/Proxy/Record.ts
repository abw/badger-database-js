import { AnyTable, RecordInstance, TableRecord } from '../types'

/**
 * Wraps a record in a proxy so that row columns (e.g. `record.name`) and
 * relations (e.g. `record.albums`) can be accessed as properties of the
 * record.
 */
export const recordProxy = <T extends AnyTable = AnyTable>(
  record: RecordInstance<T>
): TableRecord<T> =>
  new Proxy(
    record,
    {
      get(target, prop) {
        // first look to see if the record has the property/method itself
        if (Reflect.has(target, prop)) {
          return Reflect.get(target, prop);
        }
        // then look to see if it's a data item
        if (Reflect.has(target.row, prop)) {
          return Reflect.get(target.row, prop);
        }
        // then look to see if it's a relation
        if (typeof prop === 'string' && Reflect.has(target.table.relations, prop)) {
          return target.relation(prop);
        }
        return Reflect.get(target, prop);
      }
    }
  ) as TableRecord<T>;

export default recordProxy
