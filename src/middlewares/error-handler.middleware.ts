import type { ErrorRequestHandler, Request, Response } from 'express';
import type { ErrorResponseDto } from '../dtos/responses.dto.js';
import { RequestValidationError } from '../utils/validation.js';

/** Any request that no route handled. */
export function notFoundHandler(req: Request, res: Response<ErrorResponseDto>): void {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
}

/**
 * Turns errors thrown by handlers into JSON responses: invalid requests → 400 with the reason;
 * anything else → 500 (logged, details not exposed to the client).
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res: Response<ErrorResponseDto>, _next) => {
  if (error instanceof RequestValidationError) {
    res.status(400).json({ error: error.message });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
};
