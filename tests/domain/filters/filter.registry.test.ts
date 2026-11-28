import { describe, expect, it } from 'vitest';
import { hasVulnerability, publicStart, sinkEnd } from '../../../src/domain/filters/builtin-filters.js';
import { createFilterRegistry, defaultFilterRegistry } from '../../../src/domain/filters/filter.registry.js';
import type { RouteFilter } from '../../../src/domain/filters/route-filter.js';

describe('filter registry', () => {
  it('contains the three built-in filters by name, in registration order', () => {
    expect([...defaultFilterRegistry]).toEqual([
      ['publicStart', publicStart],
      ['sinkEnd', sinkEnd],
      ['hasVulnerability', hasVulnerability],
    ]);
  });

  it('rejects duplicate filter names', () => {
    const custom: RouteFilter = { name: 'shortRoute', description: 'One edge', matches: (route) => route.length === 2 };

    expect(() => createFilterRegistry([custom, { ...custom }])).toThrow('Duplicate filter name "shortRoute"');
  });
});
