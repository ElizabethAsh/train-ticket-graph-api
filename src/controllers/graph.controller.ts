import { Router, type Response } from 'express';
import type { LoadWarning } from '../domain/graph.types.js';
import { createRoutesQuerySchema, emptyQuerySchema } from '../dtos/requests.dto.js';
import type { FiltersResponseDto, GraphResponseDto, RoutesResponseDto } from '../dtos/responses.dto.js';
import { toFiltersResponse, toGraphResponse, toRoutesResponse } from '../mappers/graph.mapper.js';
import { queryRoutes, type RoutesServiceDeps } from '../services/routes.service.js';
import { parseQuery } from '../utils/validation.js';

export interface GraphControllerDeps extends RoutesServiceDeps {
  warnings: readonly LoadWarning[];
}

/** HTTP layer for the graph: validate the query, delegate, respond. */
export function createGraphController(deps: GraphControllerDeps): Router {
  const { graph, warnings, registry } = deps;
  const routesQuerySchema = createRoutesQuerySchema(registry);
  const router = Router();

  router.get('/graph', (req, res: Response<GraphResponseDto>) => {
    parseQuery(emptyQuerySchema, req.query);
    res.json(toGraphResponse(graph, warnings));
  });

  router.get('/routes', (req, res: Response<RoutesResponseDto>) => {
    const query = parseQuery(routesQuerySchema, req.query);
    res.json(toRoutesResponse(graph, queryRoutes(deps, query), query));
  });

  router.get('/filters', (req, res: Response<FiltersResponseDto>) => {
    parseQuery(emptyQuerySchema, req.query);
    res.json(toFiltersResponse(registry));
  });

  return router;
}
