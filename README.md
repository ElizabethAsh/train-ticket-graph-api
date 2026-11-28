# Train Ticket Graph API

A TypeScript service that loads the [Train Ticket](https://github.com/FudanSELab/train-ticket) microservices graph and exposes a REST API for querying the routes between services. Responses are graphs (`nodes` + `edges`) that a client can render directly.

| Filter | Matches routes that… |
|---|---|
| `publicStart` | start in a public service (`publicExposed: true`) |
| `sinkEnd` | end in a sink (`kind` is `rds` or `sql`) |
| `hasVulnerability` | contain at least one node with a vulnerability |

## Getting started

Requires Node.js 24 or later.

```bash
npm install
npm run dev        # start with auto-reload on http://localhost:3000
npm run build && npm start
npm test           # Vitest
npm run typecheck
```

Configuration is read from environment variables: `PORT` (default `3000`) and `GRAPH_FILE` (default `data/train-ticket.json`).

## API

| Endpoint | Description |
|---|---|
| `GET /routes` | Routes matching the given filters, with the subgraph they span |
| `GET /graph` | The full graph |
| `GET /filters` | Available filters and their descriptions |
| `GET /health` | Liveness check |

`GET /routes` query parameters:

- `filter`: a filter name. Repeat it to combine filters with AND. Without it, all routes are returned.
- `maxDepth`: the maximum number of edges per route (integer ≥ 1).

```bash
curl 'localhost:3000/routes?filter=sinkEnd&filter=hasVulnerability'
curl 'localhost:3000/routes?filter=sinkEnd&maxDepth=1'
```

```jsonc
{
  "nodes": [{ "id": "auth-service", "kind": "service", "publicExposed": false, "vulnerabilities": [/* … */] }, /* … */],
  "edges": [{ "id": "auth-service->prod-postgresdb", "source": "auth-service", "target": "prod-postgresdb" }, /* … */],
  "routes": [["auth-service", "prod-postgresdb"], ["order-service", "prod-postgresdb"]],
  "meta": { "filters": ["sinkEnd"], "maxDepth": 1, "truncated": false }
}
```

`nodes` and `edges` contain only the parts of the graph used by the returned routes, without duplicates. `routes` lists each route as ordered node ids. `truncated` is `true` if the search limit was reached and the results may be incomplete.

## Validation and errors

**At startup**, the configuration and the graph file are validated. Invalid values, duplicate node names and edges that reference undefined nodes stop the server with a message describing each problem. Duplicate edges are dropped with a warning. Missing `publicExposed` and `vulnerabilities` default to `false` and `[]`.

**Requests** are validated before any search runs. Errors are returned as `{ "error": "..." }`:

| Status | When |
|---|---|
| 400 | Unknown filter (the message lists the valid ones), invalid `maxDepth`, or an unknown query parameter on any endpoint |
| 404 | Unknown path |
| 500 | Unexpected error; it is logged on the server and no details are returned |

## Architecture

```
src/
  server.ts, app.ts, config.ts   startup, Express app, environment configuration
  loaders/                       read, validate (zod) and normalize the JSON file
  domain/                        Graph, route search, filters
  services/                      resolve filter names and run the search
  controllers/                   HTTP handlers
  dtos/                          request schemas and response types
  mappers/                       domain objects → response DTOs
  middlewares/                   404 and error handling
```

The graph is represented using a node lookup map and an adjacency list, providing efficient node lookup and traversal with O(V + E) storage. Routes are found with a depth-first search with backtracking, started from every node. Each route is checked against the requested filters as soon as it is found.

## Design decisions and assumptions

- **A route is a simple directed path with at least one edge.** It follows the call direction and never visits a node twice, so the search works on graphs with cycles.
- **Partial routes are included.** Any sub-path counts, not only paths from an entry point to a leaf, so filters like "starts in" and "ends in" apply literally.
- **Single-node paths are not routes**, because the queries are about connections between services.
- **Filters are combined with AND.**
- **Sinks are `rds` and `sql`.** `sqs` is a message queue, not a sink.
- **`maxDepth` counts edges (calls).**
- **The search is bounded.** The number of simple paths can grow exponentially. Each attempted edge traversal counts as a search step, including edges skipped to avoid cycles. The search allows up to 100,000 steps and reports `truncated: true` if further traversal is prevented by the limit. The provided data needs 440 steps.

## Adding a filter

1. Define the filter in `src/domain/filters/builtin-filters.ts`:

```ts
export const queueEnd: RouteFilter = {
  name: 'queueEnd',
  description: 'Routes that end in a message queue (kind sqs)',
  matches: (route, graph) => graph.getNode(route.at(-1)!).kind === 'sqs',
};
```

2. Import and register it in `src/domain/filters/filter.registry.ts`:

```ts
import { hasVulnerability, publicStart, queueEnd, sinkEnd } from './builtin-filters.js';

export const defaultFilterRegistry = createFilterRegistry([publicStart, sinkEnd, hasVulnerability, queueEnd]);
```

No other changes are needed. The filter works in `GET /routes?filter=queueEnd`, can be combined with other filters, is validated, and is listed by `GET /filters`.

## Input data

**Correction.** `preserve-service` and `preserve-other-service` call `assurance-service`, which is not defined in the file. The loader rejects edges to undefined nodes rather than guessing whether such a node is public, vulnerable or a sink. To run with the provided data, a definition was added to `data/train-ticket.json` following the conventions of the other services:

```json
{ "name": "assurance-service", "kind": "service", "language": "java", "path": "train-ticket/ts-assurance-service", "publicExposed": false }
```

Other inconsistencies are handled without changing the file:
- `consign-service` has `to` as a string; it is accepted.
- `prod-postgresdb` and `prod-sqs` lack `publicExposed`; the defaults apply.
- `gateway-service` is public but has no edges; no edges are inferred for it.

## Testing

`npm test` runs 82 tests covering the API (responses and error cases), the route search (cycles, self-loops, `maxDepth`, the search limit), the filters and their combination, input validation, and the expected results on the provided data (`tests/domain/real-data.test.ts`).

## Limitations & Future Improvements

- **Single-node paths are excluded.** A node that matches all requested filters by itself is returned only as part of a longer route; for example, a publicly exposed database is not returned on its own for `publicStart` + `sinkEnd`.
- **No pruning.** Every path is explored, so on a large graph a selective query can reach the search limit with few matches. Filter hints (required start or end) could restrict where the search starts and what it explores.
- **Recursion depth.** The search is recursive, so a single route of several thousand nodes can exceed the call stack. That request fails with a 500. An iterative DFS would remove this limit.
- **AND only, no pagination.** OR/NOT filters, parameterized filters and pagination are possible extensions.
