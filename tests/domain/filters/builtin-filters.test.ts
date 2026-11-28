import { describe, expect, it } from 'vitest';
import { hasVulnerability, publicStart, sinkEnd } from '../../../src/domain/filters/builtin-filters.js';
import { graphFrom, vulnerability } from '../../helpers/test-graphs.js';

// Also covers the node predicates (isPublic, isSink, isVulnerable) the filters are built on.

// web (public) -> api (vulnerable) -> db (rds) -> archive;  api -> queue (sqs);  api -> legacy (sql)
const graph = graphFrom(
  { web: ['api'], api: ['db', 'queue', 'legacy'], db: ['archive'] },
  {
    web: { publicExposed: true },
    db: { kind: 'rds' },
    queue: { kind: 'sqs' },
    legacy: { kind: 'sql' },
    api: { vulnerabilities: [vulnerability] },
  },
);

describe('publicStart', () => {
  it('matches routes whose first node is public, not routes that only pass through one', () => {
    const publicInMiddle = graphFrom({ x: ['web'], web: ['y'] }, { web: { publicExposed: true } });

    expect(publicStart.matches(['web', 'api'], graph)).toBe(true);
    expect(publicStart.matches(['api', 'db'], graph)).toBe(false);
    expect(publicStart.matches(['x', 'web', 'y'], publicInMiddle)).toBe(false);
  });
});

describe('sinkEnd', () => {
  it('matches routes ending in an rds or sql node', () => {
    expect(sinkEnd.matches(['api', 'db'], graph)).toBe(true);
    expect(sinkEnd.matches(['web', 'api', 'legacy'], graph)).toBe(true);
  });

  it('does not match routes ending in a queue or a service, or only passing through a sink', () => {
    expect(sinkEnd.matches(['api', 'queue'], graph)).toBe(false); // sqs is not a sink
    expect(sinkEnd.matches(['web', 'api'], graph)).toBe(false);
    expect(sinkEnd.matches(['api', 'db', 'archive'], graph)).toBe(false);
  });
});

describe('hasVulnerability', () => {
  it('matches when the vulnerable node is at the start, in the middle or at the end', () => {
    expect(hasVulnerability.matches(['api', 'db'], graph)).toBe(true);
    expect(hasVulnerability.matches(['web', 'api', 'db'], graph)).toBe(true);
    expect(hasVulnerability.matches(['web', 'api'], graph)).toBe(true);
  });

  it('does not match when no node on the route is vulnerable', () => {
    expect(hasVulnerability.matches(['db', 'archive'], graph)).toBe(false);
  });
});
