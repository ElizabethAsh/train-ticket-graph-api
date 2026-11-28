import type { GraphNode } from '../graph.types.js';

/** Node kinds treated as sinks (data stores). `sqs` is a message queue, not a sink. */
const SINK_KINDS = new Set(['rds', 'sql']);

export const isPublic = (node: GraphNode): boolean => node.publicExposed;

export const isSink = (node: GraphNode): boolean => SINK_KINDS.has(node.kind);

export const isVulnerable = (node: GraphNode): boolean => node.vulnerabilities.length > 0;
