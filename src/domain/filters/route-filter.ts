import type { Route } from '../graph.types.js';
import type { Graph } from '../graph.js';

/** A named condition on a complete route. */
export interface RouteFilter {
  /** Used in the query string, e.g. `?filter=sinkEnd`. */
  name: string;
  /** Human-readable explanation, listed by `GET /filters`. */
  description: string;
  /** `route` is the ordered list of node ids (at least 2); `graph` gives access to node data. */
  matches(route: Route, graph: Graph): boolean;
}

/**
 * Combines filters with AND into the single predicate `findRoutes` accepts.
 * With no filters, every route matches.
 */
export function matchesAll(filters: readonly RouteFilter[], graph: Graph): (route: Route) => boolean {
  return (route) => filters.every((filter) => filter.matches(route, graph));
}
