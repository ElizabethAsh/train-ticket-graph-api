import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('uses defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({ PORT: 3000, GRAPH_FILE: 'data/train-ticket.json' });
  });

  it('reads PORT and GRAPH_FILE from the environment', () => {
    expect(loadConfig({ PORT: '8080', GRAPH_FILE: 'other.json' })).toEqual({ PORT: 8080, GRAPH_FILE: 'other.json' });
  });

  it.each(['abc', '70000'])('rejects PORT=%s with a readable message', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/Invalid configuration:[\s\S]*PORT/);
  });
});
