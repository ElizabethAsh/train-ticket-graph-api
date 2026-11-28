import { z } from 'zod';

/**
 * Shape of the graph JSON file *as it actually is*, including its inconsistencies
 * (e.g. `to` may be a single string or an array). Cleanup happens in normalizeGraph.
 */

const vulnerabilitySchema = z.object({
  file: z.string(),
  severity: z.string(),
  message: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const nodeSchema = z.object({
  name: z.string().min(1),
  kind: z.string().min(1),
  language: z.string().optional(),
  path: z.string().optional(),
  publicExposed: z.boolean().optional(),
  vulnerabilities: z.array(vulnerabilitySchema).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const edgeSchema = z.object({
  from: z.string().min(1),
  to: z.union([z.string().min(1), z.array(z.string().min(1))]),
});

export const rawGraphSchema = z.object({
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export type RawGraph = z.infer<typeof rawGraphSchema>;
export type RawNode = RawGraph['nodes'][number];
