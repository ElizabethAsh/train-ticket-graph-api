import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadGraph } from '../../src/loaders/graph.loader.js';

const DATA_FILE = fileURLToPath(new URL('../../data/train-ticket.json', import.meta.url));

describe('loadGraph with the provided train-ticket data', () => {
  const graph = loadGraph(DATA_FILE);
  const node = (id: string) => graph.nodes.find((n) => n.id === id);

  it('loads 47 nodes (including the added assurance-service) and 98 edges, without warnings', () => {
    expect(graph.nodes).toHaveLength(47);
    expect(graph.edges).toHaveLength(98);
    expect(graph.warnings).toEqual([]);
    expect(node('assurance-service')).toEqual({
      id: 'assurance-service',
      kind: 'service',
      language: 'java',
      path: 'train-ticket/ts-assurance-service',
      publicExposed: false,
      vulnerabilities: [],
    });
  });

  it('does not lose any information from the source file', () => {
    const raw = JSON.parse(readFileSync(DATA_FILE, 'utf8')) as {
      nodes: Array<{ name: string } & Record<string, unknown>>;
      edges: Array<{ from: string; to: string | string[] }>;
    };

    for (const { name, ...fields } of raw.nodes) {
      expect(node(name)).toMatchObject(fields);
    }
    // Includes consign-service, whose `to` is a string.
    for (const { from, to } of raw.edges) {
      for (const target of [to].flat()) {
        expect(graph.edges).toContainEqual({ from, to: target });
      }
    }
  });

  it('applies defaults to infrastructure nodes that lack service fields', () => {
    expect(node('prod-postgresdb')).toEqual({
      id: 'prod-postgresdb',
      kind: 'rds',
      metadata: { cloud: 'AWS', engine: 'postgres', version: '9.6' },
      publicExposed: false,
      vulnerabilities: [],
    });
  });
});

describe('loadGraph with invalid input', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-test-'));
  const writeTemp = (name: string, content: string) => {
    const file = join(dir, name);
    writeFileSync(file, content);
    return file;
  };

  it('fails on malformed JSON', () => {
    expect(() => loadGraph(writeTemp('broken.json', '{ "nodes": ['))).toThrow(/Invalid JSON/);
  });

  it('fails with the location of the problem when the structure is wrong', () => {
    const file = writeTemp('bad-shape.json', JSON.stringify({ nodes: [{ kind: 'service' }], edges: [] }));

    expect(() => loadGraph(file)).toThrow(/Invalid graph file[\s\S]*nodes\[0\]\.name/);
  });

  it('includes the file path in consistency errors such as duplicate node names', () => {
    const file = writeTemp(
      'duplicates.json',
      JSON.stringify({ nodes: [{ name: 'a', kind: 'service' }, { name: 'a', kind: 'rds' }], edges: [] }),
    );

    expect(() => loadGraph(file)).toThrow(`Invalid graph file ${file}:\nDuplicate node name "a"`);
  });

  it('rejects the original (uncorrected) data, whose edges reference the undefined assurance-service', () => {
    const corrected = JSON.parse(readFileSync(DATA_FILE, 'utf8')) as { nodes: Array<{ name: string }> };
    const original = { ...corrected, nodes: corrected.nodes.filter((n) => n.name !== 'assurance-service') };
    const file = writeTemp('original.json', JSON.stringify(original));

    expect(() => loadGraph(file)).toThrow(
      '"assurance-service" (referenced by: preserve-other-service -> assurance-service, ' +
        'preserve-service -> assurance-service)',
    );
  });
});
