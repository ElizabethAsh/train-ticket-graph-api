import { z } from 'zod';

/** A client sent invalid request data. Turned into a 400 response by the error handler. */
export class RequestValidationError extends Error {
  override name = 'RequestValidationError';
}

/** Validates a request query against a DTO schema; throws RequestValidationError if invalid. */
export function parseQuery<Schema extends z.ZodType>(schema: Schema, query: unknown): z.output<Schema> {
  const result = schema.safeParse(query);
  if (!result.success) {
    throw new RequestValidationError(`Invalid query parameters:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
