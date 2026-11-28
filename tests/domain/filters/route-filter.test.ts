import { describe, expect, it } from 'vitest';
import { matchesAll, type RouteFilter } from '../../../src/domain/filters/route-filter.js';
import { graphFrom } from '../../helpers/test-graphs.js';

const graph = graphFrom({ a: ['b'], b: ['c'] });

const filter = (name: string, matches: RouteFilter['matches']): RouteFilter => ({ name, description: name, matches });
const startsAtA = filter('startsAtA', (route) => route[0] === 'a');
const endsAtC = filter('endsAtC', (route) => route.at(-1) === 'c');

describe('matchesAll', () => {
  it('matches every route when no filters are given', () => {
    expect(matchesAll([], graph)(['b', 'c'])).toBe(true);
  });

  it('requires every filter to match (AND)', () => {
    const both = matchesAll([startsAtA, endsAtC], graph);

    expect(both(['a', 'b', 'c'])).toBe(true);
    expect(both(['a', 'b'])).toBe(false); // starts at a, does not end at c
    expect(both(['b', 'c'])).toBe(false); // ends at c, does not start at a
  });
});
