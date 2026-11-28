import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** Path to the graph JSON file, relative to the working directory. */
  GRAPH_FILE: z.string().min(1).default('data/train-ticket.json'),
});

export type Config = z.output<typeof configSchema>;

/** Reads the configuration from environment variables. Throws a readable error if it is invalid. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
