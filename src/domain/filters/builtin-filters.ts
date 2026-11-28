import { isPublic, isSink, isVulnerable } from './predicates.js';
import type { RouteFilter } from './route-filter.js';

// Routes always contain at least 2 nodes, so the first/last element exists (hence the `!`).

export const publicStart: RouteFilter = {
  name: 'publicStart',
  description: 'Routes that start in a public service (publicExposed: true)',
  matches: (route, graph) => isPublic(graph.getNode(route[0]!)),
};

export const sinkEnd: RouteFilter = {
  name: 'sinkEnd',
  description: 'Routes that end in a sink (kind rds or sql)',
  matches: (route, graph) => isSink(graph.getNode(route.at(-1)!)),
};

export const hasVulnerability: RouteFilter = {
  name: 'hasVulnerability',
  description: 'Routes with at least one vulnerable node',
  matches: (route, graph) => route.some((id) => isVulnerable(graph.getNode(id))),
};
