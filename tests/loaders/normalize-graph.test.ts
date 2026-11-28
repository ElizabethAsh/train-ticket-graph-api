import { describe, expect, it } from 'vitest';
import { normalizeGraph } from '../../src/loaders/normalize-graph.js';

const service = (name: string) => ({ name, kind: 'service' });

describe('normalizeGraph', () => {
  it('uses name as id, keeps every field, and applies defaults for missing publicExposed and vulnerabilities', () => {
    const api = {
      name: 'api',
      kind: 'service',
      language: 'java',
      path: 'repo/api',
      publicExposed: true,
      vulnerabilities: [{ file: 'A.java', severity: 'high', message: 'bad', metadata: { cwe: 'CWE-89' } }],
      metadata: { cloud: 'AWS' },
    };

    const { nodes } = normalizeGraph({ nodes: [api, { name: 'db', kind: 'rds' }], edges: [] });

    const { name, ...apiFields } = api;
    expect(nodes).toEqual([
      { id: name, ...apiFields },
      { id: 'db', kind: 'rds', publicExposed: false, vulnerabilities: [] },
    ]);
  });

  it('flattens edges into one entry per call, accepting `to` as a string or an array', () => {
    const { edges, warnings } = normalizeGraph({
      nodes: [service('a'), service('b'), service('c'), service('d')],
      edges: [
        { from: 'a', to: ['b', 'c'] },
        { from: 'c', to: 'd' },
      ],
    });

    expect(edges).toEqual([
      { from: 'a', to: 'b' },
      { from: 'a', to: 'c' },
      { from: 'c', to: 'd' },
    ]);
    expect(warnings).toEqual([]);
  });

  it('drops duplicate edges with a warning, within one entry and across entries', () => {
    const { edges, warnings } = normalizeGraph({
      nodes: [service('a'), service('b'), service('c')],
      edges: [
        { from: 'a', to: ['b', 'b'] },
        { from: 'a', to: ['b', 'c'] },
      ],
    });

    expect(edges).toEqual([
      { from: 'a', to: 'b' },
      { from: 'a', to: 'c' },
    ]);
    expect(warnings.map((w) => w.code)).toEqual(['DUPLICATE_EDGE', 'DUPLICATE_EDGE']);
  });

  it('lists every undefined source and target node, with all edges referencing it, in a single error', () => {
    const run = () =>
      normalizeGraph({
        nodes: [service('a'), service('b')],
        edges: [
          { from: 'a', to: ['ghost', 'b'] },
          { from: 'b', to: ['ghost'] },
          { from: 'phantom', to: ['a'] },
        ],
      });

    expect(run).toThrow(
      'Edges reference undefined nodes:\n' +
        '  - "ghost" (referenced by: a -> ghost, b -> ghost)\n' +
        '  - "phantom" (referenced by: phantom -> a)',
    );
  });

  it('rejects an undefined source node even when its edge entry has no targets', () => {
    expect(() =>
      normalizeGraph({ nodes: [service('a')], edges: [{ from: 'ghost', to: [] }] }),
    ).toThrow('"ghost" (referenced by: ghost -> (no targets))');
  });

  it('keeps self-loops as regular edges', () => {
    const { edges, warnings } = normalizeGraph({
      nodes: [service('a')],
      edges: [{ from: 'a', to: ['a'] }],
    });

    expect(edges).toEqual([{ from: 'a', to: 'a' }]);
    expect(warnings).toEqual([]);
  });

  it('rejects duplicate node names', () => {
    expect(() =>
      normalizeGraph({ nodes: [service('a'), { name: 'a', kind: 'rds' }], edges: [] }),
    ).toThrow('Duplicate node name "a"');
  });
});
