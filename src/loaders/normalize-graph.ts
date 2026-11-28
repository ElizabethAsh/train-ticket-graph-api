import type { Edge, GraphData, GraphNode, LoadWarning } from '../domain/graph.types.js';
import type { RawGraph, RawNode } from './graph.schema.js';

/**
 * Turns validated raw file data into the normalized model:
 * - nodes get defaults (`publicExposed: false`, `vulnerabilities: []`); the other schema fields are kept
 * - duplicate node names are rejected (ambiguous which definition is correct)
 * - `{ from, to: string | string[] }` entries are flattened into one edge per call
 * - duplicate edges are dropped with a warning
 * - edges referencing undefined nodes are rejected (all of them are listed in one error)
 *
 * Order of nodes and edges follows the source file.
 */
export function normalizeGraph(raw: RawGraph): GraphData {
  const nodes: GraphNode[] = [];
  const nodeIds = new Set<string>();
  for (const rawNode of raw.nodes) {
    if (nodeIds.has(rawNode.name)) {
      throw new Error(`Duplicate node name "${rawNode.name}"`);
    }
    nodeIds.add(rawNode.name);
    nodes.push(toGraphNode(rawNode));
  }

  const warnings: LoadWarning[] = [];
  const edges: Edge[] = [];
  const seenTargets = new Map<string, Set<string>>(); // from -> targets already added
  const undefinedRefs = new Map<string, Set<string>>(); // undefined node -> edges referencing it
  const addUndefinedRef = (id: string, ref: string): void => {
    const refs = undefinedRefs.get(id) ?? new Set<string>();
    refs.add(ref);
    undefinedRefs.set(id, refs);
  };

  for (const { from, to } of raw.edges) {
    const targets = Array.isArray(to) ? to : [to];
    if (targets.length === 0 && !nodeIds.has(from)) {
      addUndefinedRef(from, `${from} -> (no targets)`);
    }
    for (const target of targets) {
      if (!nodeIds.has(from)) addUndefinedRef(from, `${from} -> ${target}`);
      if (!nodeIds.has(target)) addUndefinedRef(target, `${from} -> ${target}`);

      const seen = seenTargets.get(from) ?? new Set<string>();
      seenTargets.set(from, seen);
      if (seen.has(target)) {
        warnings.push({ code: 'DUPLICATE_EDGE', message: `Duplicate edge "${from}" -> "${target}" ignored` });
        continue;
      }
      seen.add(target);
      edges.push({ from, to: target });
    }
  }

  if (undefinedRefs.size > 0) {
    const details = [...undefinedRefs].map(
      ([id, refs]) => `  - "${id}" (referenced by: ${[...refs].join(', ')})`,
    );
    throw new Error(`Edges reference undefined nodes:\n${details.join('\n')}`);
  }

  return { nodes, edges, warnings };
}

function toGraphNode(rawNode: RawNode): GraphNode {
  const { name, publicExposed, vulnerabilities, ...rest } = rawNode;
  return {
    id: name,
    ...rest,
    publicExposed: publicExposed ?? false,
    vulnerabilities: vulnerabilities ?? [],
  };
}
