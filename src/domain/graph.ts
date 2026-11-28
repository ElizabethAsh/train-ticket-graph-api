import type { Edge, GraphNode } from './graph.types.js';

/**
 * Immutable, in-memory directed graph with O(1) node lookup and an adjacency list of outgoing
 * neighbors. Nodes, edges and neighbors keep their input order, so traversals are deterministic.
 */
export class Graph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly Edge[];
  private readonly nodesById = new Map<string, GraphNode>();
  private readonly neighborsById = new Map<string, string[]>();

  constructor({ nodes, edges }: { nodes: readonly GraphNode[]; edges: readonly Edge[] }) {
    this.nodes = nodes;
    this.edges = edges;
    for (const node of nodes) {
      this.nodesById.set(node.id, node);
      this.neighborsById.set(node.id, []);
    }
    for (const { from, to } of edges) {
      const neighbors = this.neighborsById.get(from);
      if (!neighbors || !this.nodesById.has(to)) {
        throw new Error(`Edge "${from}" -> "${to}" references an unknown node`);
      }
      neighbors.push(to);
    }
  }

  getNode(id: string): GraphNode {
    const node = this.nodesById.get(id);
    if (!node) throw new Error(`Unknown node "${id}"`);
    return node;
  }

  /** Outgoing neighbors of `id` (the targets of its edges), in input order. */
  getNeighbors(id: string): readonly string[] {
    const neighbors = this.neighborsById.get(id);
    if (!neighbors) throw new Error(`Unknown node "${id}"`);
    return neighbors;
  }
}
