import type { Route } from './graph.types.js';
import type { Graph } from './graph.js';

export const DEFAULT_MAX_SEARCH_STEPS = 100_000;

export interface FindRoutesOptions {
  /** Keep only routes for which this returns true. Default: keep every route. */
  matchesFilter?: (route: Route) => boolean;
  /** Maximum number of edges in a route. Default: unlimited. */
  maxDepth?: number;
  /**
   * Maximum number of edge traversals the search may attempt, including edges skipped because they
   * would revisit a node. Default: DEFAULT_MAX_SEARCH_STEPS.
   */
  maxSteps?: number;
}

export interface FindRoutesResult {
  routes: Route[];
  /** True if the search stopped at `maxSteps` before exploring everything; more routes may exist. */
  truncated: boolean;
}

/**
 * Finds routes: simple directed paths with at least one edge (no node is visited twice), including
 * partial routes. Works on any graph, cyclic or not.
 *
 * Recursive depth-first search with backtracking, started from every node in graph order. Each path
 * is checked with `matchesFilter` as soon as it is discovered and copied only if it matches; the search
 * continues past it, since longer paths may match too.
 *
 * Limitation: recursion depth grows with route length, so a single route of several thousand nodes
 * can exceed the call stack (RangeError). Use `maxDepth` to bound it.
 */
export function findRoutes(graph: Graph, options: FindRoutesOptions = {}): FindRoutesResult {
  const { matchesFilter = () => true, maxDepth = Infinity, maxSteps = DEFAULT_MAX_SEARCH_STEPS } = options;

  const routes: Route[] = [];
  const currentPath: string[] = []; // the route currently being explored
  // Nodes on the current path only (not every node seen so far): removed again when backtracking,
  // so a node can appear in many routes but never twice in the same one. O(1) cycle checks.
  const visited = new Set<string>();
  let steps = 0;
  let truncated = false;

  function dfs(nodeId: string): void {
    currentPath.push(nodeId);
    visited.add(nodeId);

    if (currentPath.length > 1 && matchesFilter(currentPath)) routes.push([...currentPath]);

    if (currentPath.length - 1 < maxDepth) {
      for (const neighbor of graph.getNeighbors(nodeId)) {
        if (truncated) break;
        if (steps >= maxSteps) {
          truncated = true;
          break;
        }
        steps++; // every attempted edge counts, including ones skipped below
        if (visited.has(neighbor)) continue; // cycle prevention: never revisit a node
        dfs(neighbor);
      }
    }

    currentPath.pop(); // backtrack
    visited.delete(nodeId);
  }

  for (const node of graph.nodes) {
    if (truncated) break;
    dfs(node.id);
  }

  return { routes, truncated };
}
