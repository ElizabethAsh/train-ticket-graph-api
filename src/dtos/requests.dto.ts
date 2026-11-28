import { z } from 'zod';
import type { FilterRegistry } from '../domain/filters/filter.registry.js';

/** Query of endpoints that take no parameters: any parameter is rejected. */
export const emptyQuerySchema = z.strictObject({});

/**
 * Query of `GET /routes`, validated against the filters available in `registry`:
 * - `filter`: optional, repeatable (`?filter=a&filter=b`); combined with AND; duplicates removed
 * - `maxDepth`: optional integer >= 1 (maximum number of edges per route)
 * Unknown parameters are rejected.
 */
export function createRoutesQuerySchema(registry: FilterRegistry) {
  const filterName = z.string().refine((name) => registry.has(name), {
    error: (issue) => unknownFilterMessage(String(issue.input), registry),
  });

  return z.strictObject({
    filter: z
      .union([filterName, z.array(filterName)])
      .optional()
      .transform((value) => (value === undefined ? [] : [...new Set([value].flat())])),
    maxDepth: z.coerce.number().int().min(1).optional(),
  });
}

export type RoutesQueryDto = z.output<ReturnType<typeof createRoutesQuerySchema>>;

function unknownFilterMessage(name: string, registry: FilterRegistry): string {
  if (registry.size === 0) {
    return `Unknown filter "${name}": no filters are available`;
  }
  return `Unknown filter "${name}". Valid filters: ${[...registry.keys()].join(', ')}`;
}
