import { AnyDatabase, DatabaseInstance, DatabaseModel } from '../types'

/**
 * Wraps a database in a proxy so that tables can be accessed as properties,
 * e.g. `await db.model.artists` is the same as `await db.table('artists')`.
 */
export const modelProxy = <D extends AnyDatabase = AnyDatabase>(
  database: DatabaseInstance<D>
): DatabaseModel<D> =>
  new Proxy(
    database,
    {
      get(target, prop) {
        if (prop === 'then') {
          return Reflect.get(target, prop);
        }
        return target.table(prop as string);
      }
    }
  ) as unknown as DatabaseModel<D>;

export default modelProxy
