import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { GraphData } from '../domain/graph.types.js';
import { normalizeGraph } from './normalize-graph.js';
import { rawGraphSchema } from './graph.schema.js';

/**
 * Reads, validates and normalizes the graph file. Called once at startup, so it is synchronous.
 * Throws if the file is missing or unreadable, is not valid JSON, does not match the expected
 * structure, contains duplicate node names, or has edges referencing undefined nodes.
 */
export function loadGraph(filePath: string): GraphData {
  const text = readFileSync(filePath, 'utf8');

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${filePath}: ${errorMessage(error)}`);
  }

  const result = rawGraphSchema.safeParse(json);
  if (!result.success) {
    throw new Error(`Invalid graph file ${filePath}:\n${z.prettifyError(result.error)}`);
  }

  try {
    return normalizeGraph(result.data);
  } catch (error) {
    throw new Error(`Invalid graph file ${filePath}:\n${errorMessage(error)}`);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
