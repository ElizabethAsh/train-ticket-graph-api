import { hasVulnerability, publicStart, sinkEnd } from './builtin-filters.js';
import type { RouteFilter } from './route-filter.js';

/** Available filters by name. */
export type FilterRegistry = ReadonlyMap<string, RouteFilter>;

export function createFilterRegistry(filters: readonly RouteFilter[]): FilterRegistry {
  const registry = new Map<string, RouteFilter>();
  for (const filter of filters) {
    if (registry.has(filter.name)) {
      throw new Error(`Duplicate filter name "${filter.name}"`);
    }
    registry.set(filter.name, filter);
  }
  return registry;
}

/** To add a filter: define a RouteFilter and add it to this list. */
export const defaultFilterRegistry = createFilterRegistry([publicStart, sinkEnd, hasVulnerability]);
