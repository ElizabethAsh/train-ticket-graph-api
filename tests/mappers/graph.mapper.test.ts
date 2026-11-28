import { describe, expect, it } from 'vitest';
import { toGraphResponse, toRoutesResponse } from '../../src/mappers/graph.mapper.js';
import { graphFrom, vulnerability } from '../helpers/test-graphs.js';

// a -> b -> c,  a -> c,  c -> d
const graph = graphFrom(
  { a: ['b', 'c'], b: ['c'], c: ['d'] },
  { a: { publicExposed: true, language: 'java', path: 'repo/a' }, d: { kind: 'rds', metadata: { cloud: 'AWS' } }, b: { vulnerabilities: [vulnerability] } },
);

describe('toGraphResponse', () => {
  it('maps every node with its full data and every edge to { id, source, target }', () => {
    const response = toGraphResponse(graph, [{ code: 'DUPLICATE_EDGE', message: 'dup' }]);

    expect(response.nodes).toHaveLength(4);
    expect(response.nodes[0]).toEqual({
      id: 'a',
      kind: 'service',
      language: 'java',
      path: 'repo/a',
      publicExposed: true,
      vulnerabilities: [],
      metadata: undefined,
    });
    expect(response.nodes[1]?.vulnerabilities).toEqual([vulnerability]);
    expect(response.nodes[3]?.metadata).toEqual({ cloud: 'AWS' });
    expect(response.edges).toEqual([
      { id: 'a->b', source: 'a', target: 'b' },
      { id: 'a->c', source: 'a', target: 'c' },
      { id: 'b->c', source: 'b', target: 'c' },
      { id: 'c->d', source: 'c', target: 'd' },
    ]);
    expect(response.meta).toEqual({ warnings: [{ code: 'DUPLICATE_EDGE', message: 'dup' }] });
  });
});

describe('toRoutesResponse', () => {
  it('returns exactly the nodes and edges used by the routes, without duplicates, in graph order', () => {
    const response = toRoutesResponse(
      graph,
      { routes: [['c', 'd'], ['a', 'c', 'd']], truncated: false },
      { filter: ['sinkEnd'], maxDepth: 2 },
    );

    expect(response.nodes.map((n) => n.id)).toEqual(['a', 'c', 'd']); // b is not on any route
    expect(response.edges.map((e) => e.id)).toEqual(['a->c', 'c->d']); // c->d appears once
    expect(response.routes).toEqual([['c', 'd'], ['a', 'c', 'd']]);
    expect(response.meta).toEqual({ filters: ['sinkEnd'], maxDepth: 2, truncated: false });
  });

  it('reports maxDepth as null when unlimited, and passes truncated through', () => {
    const response = toRoutesResponse(graph, { routes: [], truncated: true }, { filter: [] });

    expect(response).toEqual({
      nodes: [],
      edges: [],
      routes: [],
      meta: { filters: [], maxDepth: null, truncated: true },
    });
  });
});
