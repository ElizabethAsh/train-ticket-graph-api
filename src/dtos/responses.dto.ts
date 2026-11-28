/**
 * Response DTOs: the API contract. Kept separate from the domain types so that internal changes
 * cannot silently change the API. Nodes and edges use the `{ id }` / `{ id, source, target }` shape
 * that client-side graph libraries (Cytoscape, React Flow, D3) consume directly.
 */

export interface VulnerabilityDto {
  file: string;
  severity: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface NodeDto {
  id: string;
  kind: string;
  language?: string;
  path?: string;
  publicExposed: boolean;
  vulnerabilities: VulnerabilityDto[];
  metadata?: Record<string, unknown>;
}

export interface EdgeDto {
  /** `"<source>-><target>"`, unique per edge. */
  id: string;
  source: string;
  target: string;
}

export interface LoadWarningDto {
  code: string;
  message: string;
}

/** `GET /graph` */
export interface GraphResponseDto {
  nodes: NodeDto[];
  edges: EdgeDto[];
  meta: {
    warnings: LoadWarningDto[];
  };
}

/** `GET /routes`: the matching routes plus the subgraph they span. */
export interface RoutesResponseDto {
  /** Nodes used by the returned routes, without duplicates, in graph order. */
  nodes: NodeDto[];
  /** Edges used by the returned routes, without duplicates, in graph order. */
  edges: EdgeDto[];
  /** Each route as ordered node ids. */
  routes: string[][];
  meta: {
    /** Applied filters (AND), without duplicates. */
    filters: string[];
    /** Applied maximum number of edges per route; `null` = unlimited. */
    maxDepth: number | null;
    /** True if the search step limit was reached: more matching routes may exist. */
    truncated: boolean;
  };
}

/** `GET /filters` */
export interface FiltersResponseDto {
  filters: Array<{ name: string; description: string }>;
}

/** `GET /health` */
export interface HealthResponseDto {
  status: 'ok';
}

/** Body of every 4xx/5xx response. */
export interface ErrorResponseDto {
  error: string;
}
