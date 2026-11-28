import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import type { RoutesResponseDto } from '../src/dtos/responses.dto.js';
import { loadGraph } from '../src/loaders/graph.loader.js';
import { createFilterRegistry, defaultFilterRegistry } from '../src/domain/filters/filter.registry.js';
import type { RouteFilter } from '../src/domain/filters/route-filter.js';
import { Graph } from '../src/domain/graph.js';
import { completeGraph, graphFrom } from './helpers/test-graphs.js';

const data = loadGraph(fileURLToPath(new URL('../data/train-ticket.json', import.meta.url)));
const app = createApp({ graph: new Graph(data), warnings: data.warnings, registry: defaultFilterRegistry });

const getRoutes = async (query: string) => {
  const response = await request(app).get(`/routes${query}`).expect(200);
  return response.body as RoutesResponseDto;
};

describe('GET /health', () => {
  it('reports that the service is up', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
  });
});

describe('GET /filters', () => {
  it('lists the available filters with descriptions', async () => {
    const { body } = await request(app).get('/filters').expect(200);

    expect(body.filters.map((f: { name: string }) => f.name)).toEqual(['publicStart', 'sinkEnd', 'hasVulnerability']);
    expect(body.filters[0].description).toMatch(/public/);
  });
});

describe('GET /graph', () => {
  it('returns the full graph in render-ready form', async () => {
    const { body } = await request(app).get('/graph').expect(200);

    expect(body.nodes).toHaveLength(47);
    expect(body.edges).toHaveLength(98);
    expect(body.edges).toContainEqual({
      id: 'consign-service->consign-price-service',
      source: 'consign-service',
      target: 'consign-price-service',
    });
    expect(body.nodes.find((n: { id: string }) => n.id === 'order-service').vulnerabilities).toHaveLength(2);
    expect(body.meta).toEqual({ warnings: [] });
  });
});

describe('GET /routes', () => {
  it('returns all 440 routes without filters', async () => {
    const body = await getRoutes('');

    expect(body.routes).toHaveLength(440);
    expect(body.meta).toEqual({ filters: [], maxDepth: null, truncated: false });
  });

  // Full expected results on the provided data are in tests/domain/real-data.test.ts.
  it.each([
    ['?filter=sinkEnd&filter=hasVulnerability', 41],
    ['?filter=sinkEnd&maxDepth=1', 2],
  ])('%s returns %i routes', async (query, expected) => {
    expect((await getRoutes(query)).routes).toHaveLength(expected);
  });

  it('echoes the applied query in meta, without duplicate filters', async () => {
    const body = await getRoutes('?filter=sinkEnd&filter=hasVulnerability&filter=sinkEnd&maxDepth=3');

    expect(body.meta).toEqual({ filters: ['sinkEnd', 'hasVulnerability'], maxDepth: 3, truncated: false });
  });

  it('returns exactly the nodes and edges used by the returned routes', async () => {
    const body = await getRoutes('?filter=sinkEnd');
    const routeNodes = new Set(body.routes.flat());
    const routeEdges = new Set(body.routes.flatMap((r) => r.slice(1).map((to, i) => `${r[i]}->${to}`)));

    expect(new Set(body.nodes.map((n) => n.id))).toEqual(routeNodes);
    expect(new Set(body.edges.map((e) => e.id))).toEqual(routeEdges);
  });

  it('returns 200 with empty arrays when nothing matches', async () => {
    const body = await getRoutes('?filter=publicStart&filter=hasVulnerability');

    expect(body).toMatchObject({ nodes: [], edges: [], routes: [] });
  });

  it('reports truncated results when the search step limit is reached', async () => {
    const smallLimit = createApp({ graph: completeGraph(6), warnings: [], registry: defaultFilterRegistry, maxSearchSteps: 20 });

    const { body } = await request(smallLimit).get('/routes').expect(200);

    expect(body.meta.truncated).toBe(true);
  });

  it('supports newly registered filters without other changes', async () => {
    const singleEdge: RouteFilter = { name: 'singleEdge', description: 'One edge', matches: (route) => route.length === 2 };
    const custom = createApp({
      graph: new Graph(data),
      warnings: [],
      registry: createFilterRegistry([...defaultFilterRegistry.values(), singleEdge]),
    });

    const { body } = await request(custom).get('/routes?filter=singleEdge&filter=sinkEnd').expect(200);

    expect(body.routes).toEqual([
      ['auth-service', 'prod-postgresdb'],
      ['order-service', 'prod-postgresdb'],
    ]);
  });
});

describe('validation errors (400)', () => {
  it.each([
    ['/routes?filter=sinkEnds', 'Unknown filter "sinkEnds". Valid filters: publicStart, sinkEnd, hasVulnerability'],
    ['/routes?maxDepth=0', 'maxDepth'],
    ['/routes?filters=sinkEnd', 'Unrecognized key: "filters"'],
    ['/graph?verbose=true', 'Unrecognized key: "verbose"'],
    ['/filters?x=1', 'Unrecognized key: "x"'],
    ['/health?x=1', 'Unrecognized key: "x"'],
  ])('GET %s', async (url, expectedMessage) => {
    const { body } = await request(app).get(url).expect(400);

    expect(body.error).toContain('Invalid query parameters');
    expect(body.error).toContain(expectedMessage);
  });
});

describe('other errors', () => {
  it('returns a JSON 404 for unknown paths', async () => {
    await request(app).get('/nope').expect(404, { error: 'Not found: GET /nope' });
  });

  it('returns a JSON 500 when the search fails, and keeps serving requests', async () => {
    // A 20,000-node chain exceeds the recursion depth of the route search (see README).
    const ids = Array.from({ length: 20_000 }, (_, i) => `n${i}`);
    const chain = graphFrom(Object.fromEntries(ids.slice(0, -1).map((id, i) => [id, [ids[i + 1] ?? id]])));
    const chainApp = createApp({ graph: chain, warnings: [], registry: defaultFilterRegistry });
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await request(chainApp).get('/routes').expect(500, { error: 'Internal server error' });
    await request(chainApp).get('/health').expect(200);

    expect(logError).toHaveBeenCalledWith(expect.any(RangeError));
    logError.mockRestore();
  });
});
