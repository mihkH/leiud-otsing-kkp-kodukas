import { FindingsIndex } from '../search/index.js';
import type { NormalizeResult, NormalizeStats } from './types.js';

export interface FindingsStore {
  index: FindingsIndex;
  stats: NormalizeStats;
}

export function createStore(result: NormalizeResult): FindingsStore {
  return { index: new FindingsIndex(result), stats: result.stats };
}
