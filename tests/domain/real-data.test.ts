import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Route } from '../../src/domain/graph.types.js';
import { loadGraph } from '../../src/loaders/graph.loader.js';
import { defaultFilterRegistry } from '../../src/domain/filters/filter.registry.js';
import { matchesAll } from '../../src/domain/filters/route-filter.js';
import { Graph } from '../../src/domain/graph.js';
import { findRoutes } from '../../src/domain/find-routes.js';

// Expected results of the route search and the built-in filters on the provided train-ticket data.

const data = loadGraph(fileURLToPath(new URL('../../data/train-ticket.json', import.meta.url)));
const graph = new Graph(data);
const edgeKeys = new Set(data.edges.map((e) => `${e.from}->${e.to}`));

const routesFor = (...names: string[]): Route[] => {
  const filters = names.map((name) => defaultFilterRegistry.get(name)!);
  const { routes, truncated } = findRoutes(graph, { matchesFilter: matchesAll(filters, graph) });
  expect(truncated).toBe(false);
  return routes;
};
const keys = (routes: Route[]) => new Set(routes.map((route) => route.join(' -> ')));

describe('route search on the provided data', () => {
  it('finds 440 valid routes: real edges, no repeated nodes', () => {
    const routes = routesFor();

    expect(routes).toHaveLength(440);
    for (const route of routes) {
      expect(new Set(route).size).toBe(route.length);
      for (let i = 1; i < route.length; i++) {
        expect(edgeKeys.has(`${route[i - 1]}->${route[i]}`)).toBe(true);
      }
    }
  });

  it('returns exactly one route per edge with maxDepth 1', () => {
    const { routes } = findRoutes(graph, { maxDepth: 1 });

    expect(routes).toHaveLength(98);
    expect(new Set(routes.map((r) => r.join('->')))).toEqual(edgeKeys);
  });
});

describe('filters on the provided data', () => {
  it.each([
    [['publicStart'], 6],
    [['sinkEnd'], 41],
    [['hasVulnerability'], 121],
    [['sinkEnd', 'hasVulnerability'], 41], // every route into the database passes a vulnerable service
    [['publicStart', 'sinkEnd'], 0],
    [['publicStart', 'hasVulnerability'], 0],
  ])('%j returns %i routes', (names, expected) => {
    expect(routesFor(...names)).toHaveLength(expected);
  });

  it('never treats the sqs queue as a sink', () => {
    expect(routesFor('sinkEnd').every((route) => route.at(-1) === 'prod-postgresdb')).toBe(true);
  });

  it('combining filters returns exactly the intersection of their individual results', () => {
    const names = [...defaultFilterRegistry.keys()];
    const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b] as const));

    for (const [a, b] of pairs) {
      const individual = keys(routesFor(b));
      const intersection = [...keys(routesFor(a))].filter((route) => individual.has(route));
      expect(keys(routesFor(a, b))).toEqual(new Set(intersection));
    }
  });
});
