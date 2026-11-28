import express, { type Express, type Response } from 'express';
import { createGraphController, type GraphControllerDeps } from './controllers/graph.controller.js';
import { emptyQuerySchema } from './dtos/requests.dto.js';
import type { HealthResponseDto } from './dtos/responses.dto.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.middleware.js';
import { parseQuery } from './utils/validation.js';

/** Builds the Express app. Does not listen, so tests can use it directly. */
export function createApp(deps: GraphControllerDeps): Express {
  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (req, res: Response<HealthResponseDto>) => {
    parseQuery(emptyQuerySchema, req.query);
    res.json({ status: 'ok' });
  });
  app.use(createGraphController(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
