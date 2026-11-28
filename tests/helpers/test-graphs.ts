import type { GraphNode } from '../../src/domain/graph.types.js';
import { Graph } from '../../src/domain/graph.js';

/**
 * Builds a test graph from an adjacency map, e.g. `{ a: ['b'], b: ['c'] }`.
 * Nodes are plain, non-public services without vulnerabilities, ordered by first appearance
 * (keys first, then targets). `overrides` changes individual nodes, e.g. `{ db: { kind: 'rds' } }`.
 */
export function graphFrom(
  adjacency: Record<string, string[]>,
  overrides: Record<string, Partial<Omit<GraphNode, 'id'>>> = {},
): Graph {
  const ids = new Set([...Object.keys(adjacency), ...Object.values(adjacency).flat()]);
  const nodes: GraphNode[] = [...ids].map((id) => ({
    id,
    kind: 'service',
    publicExposed: false,
    vulnerabilities: [],
    ...overrides[id],
  }));
  const edges = Object.entries(adjacency).flatMap(([from, targets]) => targets.map((to) => ({ from, to })));
  return new Graph({ nodes, edges });
}

/** Directed graph where every node calls every other node: the worst case for route enumeration. */
export function completeGraph(size: number): Graph {
  const ids = Array.from({ length: size }, (_, i) => `n${i}`);
  return graphFrom(Object.fromEntries(ids.map((id) => [id, ids.filter((other) => other !== id)])));
}

/** A vulnerability fixture for tests. */
export const vulnerability = { file: 'Example.java', severity: 'high', message: 'example finding' };
