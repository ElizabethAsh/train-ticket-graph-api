import { describe, expect, it } from 'vitest';
import { createRoutesQuerySchema } from '../../src/dtos/requests.dto.js';
import { createFilterRegistry, defaultFilterRegistry } from '../../src/domain/filters/filter.registry.js';

// Unknown parameters and the empty-query schema are covered by the API tests (tests/app.test.ts).

const schema = createRoutesQuerySchema(defaultFilterRegistry);
const errorOf = (query: unknown) => {
  const result = schema.safeParse(query);
  return result.success ? undefined : result.error.issues.map((issue) => issue.message).join('; ');
};

describe('routes query DTO', () => {
  it('defaults to no filters and no maxDepth', () => {
    expect(schema.parse({})).toEqual({ filter: [] });
  });

  it('accepts a single filter or repeated filters, removing duplicates', () => {
    expect(schema.parse({ filter: 'sinkEnd' }).filter).toEqual(['sinkEnd']);
    expect(schema.parse({ filter: ['sinkEnd', 'hasVulnerability', 'sinkEnd'] }).filter).toEqual([
      'sinkEnd',
      'hasVulnerability',
    ]);
  });

  it('rejects unknown filter names and lists the valid ones', () => {
    expect(errorOf({ filter: 'sinkEnds' })).toBe(
      'Unknown filter "sinkEnds". Valid filters: publicStart, sinkEnd, hasVulnerability',
    );
    expect(errorOf({ filter: ['sinkEnd', 'nope'] })).toMatch('Unknown filter "nope"');
    expect(errorOf({ filter: '' })).toMatch('Unknown filter ""');
    // Only repeated parameters are supported, not comma-separated lists.
    expect(errorOf({ filter: 'sinkEnd,hasVulnerability' })).toMatch('Unknown filter "sinkEnd,hasVulnerability"');
  });

  it('converts maxDepth to an integer', () => {
    expect(schema.parse({ maxDepth: '3' }).maxDepth).toBe(3);
  });

  it.each(['0', '1.5', 'abc'])('rejects maxDepth=%j', (maxDepth) => {
    expect(errorOf({ maxDepth })).toBeDefined();
  });

  it('with an empty registry, accepts no filters and explains that none are available', () => {
    const emptySchema = createRoutesQuerySchema(createFilterRegistry([]));

    expect(emptySchema.parse({})).toEqual({ filter: [] });
    expect(emptySchema.safeParse({ filter: 'sinkEnd' }).error?.issues[0]?.message).toBe(
      'Unknown filter "sinkEnd": no filters are available',
    );
  });
});
