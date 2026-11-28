import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { loadGraph } from './loaders/graph.loader.js';
import { defaultFilterRegistry } from './domain/filters/filter.registry.js';
import { Graph } from './domain/graph.js';

/** Entry point: reads the configuration, loads the graph, and starts the HTTP server. */
function main(): void {
  const config = loadConfig();
  const data = loadGraph(config.GRAPH_FILE);
  for (const warning of data.warnings) {
    console.warn(`Warning: ${warning.message}`);
  }

  const app = createApp({ graph: new Graph(data), warnings: data.warnings, registry: defaultFilterRegistry });
  app.listen(config.PORT, (error) => {
    if (error) {
      console.error(`Failed to start server: ${error.message}`);
      process.exit(1);
    }
    console.log(`Loaded ${data.nodes.length} nodes and ${data.edges.length} edges from ${config.GRAPH_FILE}`);
    console.log(`Listening on http://localhost:${config.PORT}`);
  });
}

try {
  main();
} catch (error) {
  // Invalid configuration or graph file: print the reason without a stack trace and stop.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
