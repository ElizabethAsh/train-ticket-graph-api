import type { Edge, GraphNode, LoadWarning, Route, Vulnerability } from '../domain/graph.types.js';
import type { FilterRegistry } from '../domain/filters/filter.registry.js';
import type { Graph } from '../domain/graph.js';
import type { FindRoutesResult } from '../domain/find-routes.js';
import type { RoutesQueryDto } from '../dtos/requests.dto.js';
import type {
  EdgeDto,
  FiltersResponseDto,
  GraphResponseDto,
  NodeDto,
  RoutesResponseDto,
  VulnerabilityDto,
} from '../dtos/responses.dto.js';

/** Maps domain objects to response DTOs. */

export function toGraphResponse(graph: Graph, warnings: readonly LoadWarning[]): GraphResponseDto {
  return {
    nodes: graph.nodes.map(toNodeDto),
    edges: graph.edges.map(toEdgeDto),
    meta: { warnings: warnings.map(({ code, message }) => ({ code, message })) },
  };
}

/** The matching routes plus the subgraph they span (nodes and edges in graph order, no duplicates). */
export function toRoutesResponse(graph: Graph, result: FindRoutesResult, query: RoutesQueryDto): RoutesResponseDto {
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  for (const route of result.routes) {
    addRouteToSubgraph(route, nodeIds, edgeIds);
  }

  return {
    nodes: graph.nodes.filter((node) => nodeIds.has(node.id)).map(toNodeDto),
    edges: graph.edges.filter((edge) => edgeIds.has(edgeId(edge.from, edge.to))).map(toEdgeDto),
    routes: result.routes.map((route) => [...route]),
    meta: {
      filters: query.filter,
      maxDepth: query.maxDepth ?? null,
      truncated: result.truncated,
    },
  };
}

export function toFiltersResponse(registry: FilterRegistry): FiltersResponseDto {
  return {
    filters: [...registry.values()].map(({ name, description }) => ({ name, description })),
  };
}

function toNodeDto(node: GraphNode): NodeDto {
  return {
    id: node.id,
    kind: node.kind,
    language: node.language,
    path: node.path,
    publicExposed: node.publicExposed,
    vulnerabilities: node.vulnerabilities.map(toVulnerabilityDto),
    metadata: node.metadata,
  };
}

function toVulnerabilityDto(vulnerability: Vulnerability): VulnerabilityDto {
  return {
    file: vulnerability.file,
    severity: vulnerability.severity,
    message: vulnerability.message,
    metadata: vulnerability.metadata,
  };
}

function toEdgeDto(edge: Edge): EdgeDto {
  return { id: edgeId(edge.from, edge.to), source: edge.from, target: edge.to };
}

function edgeId(from: string, to: string): string {
  return `${from}->${to}`;
}

function addRouteToSubgraph(route: Route, nodeIds: Set<string>, edgeIds: Set<string>): void {
  let previous: string | undefined;
  for (const nodeId of route) {
    nodeIds.add(nodeId);
    if (previous !== undefined) edgeIds.add(edgeId(previous, nodeId));
    previous = nodeId;
  }
}
