/** Normalized, application-wide model of the services graph. */

export interface Vulnerability {
  file: string;
  severity: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface GraphNode {
  /** The node's `name` from the source file (names are unique, so they serve as IDs). */
  id: string;
  /** e.g. "service", "rds", "sqs". */
  kind: string;
  language?: string;
  path?: string;
  /** Defaults to false when absent in the source file. */
  publicExposed: boolean;
  /** Defaults to [] when absent in the source file. */
  vulnerabilities: Vulnerability[];
  metadata?: Record<string, unknown>;
}

/** A single directed call: `from` calls `to`. */
export interface Edge {
  from: string;
  to: string;
}

/** Ordered node ids along a chain of calls; at least 2 nodes, never repeating a node. */
export type Route = readonly string[];

export interface LoadWarning {
  code: 'DUPLICATE_EDGE';
  message: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: Edge[];
  warnings: LoadWarning[];
}
