import { describe, expect, it } from 'vitest';
import { findRoutes } from '../../src/domain/find-routes.js';
import { completeGraph, graphFrom } from '../helpers/test-graphs.js';

describe('findRoutes', () => {
  it('returns every simple path with at least one edge, including partial routes, in DFS order', () => {
    const graph = graphFrom({ a: ['b'], b: ['c'] });

    expect(findRoutes(graph)).toEqual({
      routes: [
        ['a', 'b'],
        ['a', 'b', 'c'],
        ['b', 'c'],
      ],
      truncated: false,
    });
  });

  it('finds routes in a cycle that has no entry point, without repeating nodes', () => {
    // Nothing calls into the cycle a -> b -> c -> a; c also calls db.
    const graph = graphFrom({ a: ['b'], b: ['c'], c: ['a', 'db'] });

    expect(findRoutes(graph).routes).toEqual([
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'db'],
      ['b', 'c'],
      ['b', 'c', 'a'],
      ['b', 'c', 'db'],
      ['c', 'a'],
      ['c', 'a', 'b'],
      ['c', 'db'],
    ]);
  });

  it('never uses a self-loop in a route', () => {
    expect(findRoutes(graphFrom({ a: ['a', 'b'] })).routes).toEqual([['a', 'b']]);
  });

  it('returns no routes for isolated nodes', () => {
    expect(findRoutes(graphFrom({ a: [], b: [] }))).toEqual({ routes: [], truncated: false });
  });

  it('keeps only matching routes but keeps extending non-matching ones', () => {
    const graph = graphFrom({ a: ['b'], b: ['c'] });

    const { routes } = findRoutes(graph, { matchesFilter: (route) => route.at(-1) === 'c' });

    expect(routes).toEqual([
      ['a', 'b', 'c'], // found by extending the non-matching ['a', 'b']
      ['b', 'c'],
    ]);
  });

  it('limits routes to maxDepth edges, without marking the result truncated', () => {
    const chain = graphFrom({ a: ['b'], b: ['c'], c: ['d'] });

    expect(findRoutes(chain, { maxDepth: 2 })).toEqual({
      routes: [
        ['a', 'b'],
        ['a', 'b', 'c'],
        ['b', 'c'],
        ['b', 'c', 'd'],
        ['c', 'd'],
      ],
      truncated: false,
    });
  });

  describe('search step limit', () => {
    it('is not truncated when the search needs exactly maxSteps steps', () => {
      // Attempted edges: a->b, b->c (from a), b->c (from b) = 3 steps.
      const graph = graphFrom({ a: ['b'], b: ['c'] });

      expect(findRoutes(graph, { maxSteps: 3 }).truncated).toBe(false);
      expect(findRoutes(graph, { maxSteps: 2 }).truncated).toBe(true);
    });

    it('counts edges skipped by cycle prevention as steps', () => {
      // Attempted edges: from a: a->b, b->a (skipped); from b: b->a, a->b (skipped) = 4 steps.
      const graph = graphFrom({ a: ['b'], b: ['a'] });

      expect(findRoutes(graph, { maxSteps: 4 })).toEqual({
        routes: [
          ['a', 'b'],
          ['b', 'a'],
        ],
        truncated: false,
      });
      expect(findRoutes(graph, { maxSteps: 3 }).truncated).toBe(true);
    });

    it('bounds the work on a dense cyclic graph, even when nothing matches', () => {
      // A complete 8-node graph has ~110k simple paths.
      let checked = 0;
      const { routes, truncated } = findRoutes(completeGraph(8), {
        maxSteps: 500,
        matchesFilter: () => {
          checked++;
          return false;
        },
      });

      expect(truncated).toBe(true);
      expect(routes).toEqual([]);
      expect(checked).toBeLessThanOrEqual(500);
    });
  });
});
