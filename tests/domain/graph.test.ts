import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../../src/domain/graph.types.js';
import { Graph } from '../../src/domain/graph.js';
import { graphFrom } from '../helpers/test-graphs.js';

const node = (id: string): GraphNode => ({ id, kind: 'service', publicExposed: false, vulnerabilities: [] });

describe('Graph', () => {
  it('returns outgoing neighbors in input order, and none for a node without outgoing edges', () => {
    const graph = graphFrom({ a: ['c', 'b'], b: [] });

    expect(graph.getNeighbors('a')).toEqual(['c', 'b']);
    expect(graph.getNeighbors('b')).toEqual([]);
  });

  it('throws on unknown node ids', () => {
    const graph = graphFrom({ a: [] });

    expect(() => graph.getNode('x')).toThrow('Unknown node "x"');
    expect(() => graph.getNeighbors('x')).toThrow('Unknown node "x"');
  });

  it('rejects edges that reference unknown nodes', () => {
    expect(() => new Graph({ nodes: [node('a')], edges: [{ from: 'a', to: 'x' }] })).toThrow(
      'Edge "a" -> "x" references an unknown node',
    );
  });
});
