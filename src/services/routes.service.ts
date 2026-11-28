import type { FilterRegistry } from '../domain/filters/filter.registry.js';
import { matchesAll, type RouteFilter } from '../domain/filters/route-filter.js';
import type { Graph } from '../domain/graph.js';
import { findRoutes, type FindRoutesResult } from '../domain/find-routes.js';
import type { RoutesQueryDto } from '../dtos/requests.dto.js';

export interface RoutesServiceDeps {
  graph: Graph;
  registry: FilterRegistry;
  maxSearchSteps?: number;
}

/** Finds the routes matching all requested filters (AND), up to the requested depth. No HTTP concerns. */
export function queryRoutes(
  { graph, registry, maxSearchSteps }: RoutesServiceDeps,
  query: RoutesQueryDto,
): FindRoutesResult {
  const filters = query.filter.map((name) => getFilter(registry, name));
  return findRoutes(graph, {
    matchesFilter: matchesAll(filters, graph),
    maxDepth: query.maxDepth,
    maxSteps: maxSearchSteps,
  });
}

function getFilter(registry: FilterRegistry, name: string): RouteFilter {
  const filter = registry.get(name);
  if (!filter) {
    // Filter names are validated against the registry first, so this indicates a bug.
    throw new Error(`Filter "${name}" is not registered`);
  }
  return filter;
}
