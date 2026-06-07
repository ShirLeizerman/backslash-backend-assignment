import path from 'path';
import { fileURLToPath } from 'url';
import type { Graph } from '../../src/domain/graph.types.js';
import { GraphRepository } from '../../src/repository/graph.repository.js';

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');

export const fixturePath = (name: string) => path.join(fixturesDir, name);

export const createRepoFromFixture = (filename: string) =>
  new GraphRepository(fixturePath(filename));

export const createRepoFromGraph = (graph: Graph) => new GraphRepository(graph);

export const nodeIds = (graph: Graph) => graph.nodes.map((n) => n.id).sort();

export const edgePairs = (graph: Graph) =>
  graph.edges.map((e) => `${e.source}->${e.target}`).sort();
