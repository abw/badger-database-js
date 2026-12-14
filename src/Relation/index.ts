import one from './one'
import any from './any'
import many from './many'
import map from './map'
import { RelationFunction, RelationType } from '../types'

export const relations: { [type in RelationType]: RelationFunction } = {
  one, any, many, map
};

export default relations;
