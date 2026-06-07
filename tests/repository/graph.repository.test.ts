import { describe, expect, it } from 'vitest';
import type { Graph } from '../../src/domain/graph.types.js';
import { GraphRepository } from '../../src/repository/graph.repository.js';
import { createRepoFromFixture, createRepoFromGraph, fixturePath } from '../helpers/graph.js';

describe('GraphRepository', () => {
  it('loads and normalizes nodes and edges from a fixture file', () => {
    const repo = createRepoFromFixture('small-graph.json');
    const graph = repo.getRawGraph();

    expect(graph.nodes).toHaveLength(5);
    expect(graph.edges).toHaveLength(4);

    const auth = repo.getNode('auth');
    expect(auth).toMatchObject({
      id: 'auth',
      name: 'auth',
      type: 'service',
      hasVulnerability: true,
    });

    const db = repo.getNode('prod-db');
    expect(db?.type).toBe('rds');
  });

  it('expands multi-target edges into separate adjacency entries', () => {
    const repo = createRepoFromFixture('small-graph.json');

    expect(repo.getNeighbors('internal-api').sort()).toEqual(['auth', 'isolated-service']);
  });

  it('builds reverse adjacency for upstream traversal', () => {
    const repo = createRepoFromFixture('small-graph.json');

    expect(repo.getIncomingNeighbors('auth').sort()).toEqual(['internal-api']);
    expect(repo.getIncomingNeighbors('prod-db')).toEqual(['auth']);
  });

  it('initializes from an in-memory graph', () => {
    const graph: Graph = {
      nodes: [
        { id: 'a', name: 'a', type: 'service' },
        { id: 'b', name: 'b', type: 'service' },
      ],
      edges: [{ id: 'a->b-0', source: 'a', target: 'b' }],
    };

    const repo = createRepoFromGraph(graph);

    expect(repo.getNeighbors('a')).toEqual(['b']);
    expect(repo.getIncomingNeighbors('b')).toEqual(['a']);
  });

  it('throws when the data file is empty', () => {
    expect(() => new GraphRepository(fixturePath('empty-graph.json'))).toThrow(
      /Graph data file is empty/,
    );
  });
});
