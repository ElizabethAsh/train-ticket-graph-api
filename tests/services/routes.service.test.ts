import { describe, expect, it } from 'vitest';
import { queryRoutes } from '../../src/services/routes.service.js';
import { defaultFilterRegistry } from '../../src/domain/filters/filter.registry.js';
import { graphFrom, vulnerability } from '../helpers/test-graphs.js';

// web (public) -> api (vulnerable) -> db (rds)
const graph = graphFrom(
  { web: ['api'], api: ['db'] },
  { web: { publicExposed: true }, api: { vulnerabilities: [vulnerability] }, db: { kind: 'rds' } },
);
const deps = { graph, registry: defaultFilterRegistry };

describe('queryRoutes', () => {
  it('returns all routes without filters, and applies requested filters with AND', () => {
    expect(queryRoutes(deps, { filter: [] })).toEqual({
      routes: [
        ['web', 'api'],
        ['web', 'api', 'db'],
        ['api', 'db'],
      ],
      truncated: false,
    });
    expect(queryRoutes(deps, { filter: ['sinkEnd'] }).routes).toEqual([
      ['web', 'api', 'db'],
      ['api', 'db'],
    ]);
    expect(queryRoutes(deps, { filter: ['publicStart', 'sinkEnd'] }).routes).toEqual([['web', 'api', 'db']]);
  });

  it('applies maxDepth', () => {
    expect(queryRoutes(deps, { filter: ['sinkEnd'], maxDepth: 1 }).routes).toEqual([['api', 'db']]);
  });

  it('fails loudly if a filter name was not validated against the registry', () => {
    expect(() => queryRoutes(deps, { filter: ['unregistered'] })).toThrow('Filter "unregistered" is not registered');
  });
});
