import { describe, expect, it } from 'vitest';
import { PublicExposedFilter } from '../../../src/engine/filters/public.filter.js';
import { createRepoFromFixture, nodeIds } from '../../helpers/graph.js';

describe('PublicExposedFilter', () => {
  const repo = createRepoFromFixture('small-graph.json');

  it('keeps publicly exposed nodes and all downstream dependencies', () => {
    const result = new PublicExposedFilter(repo).apply(repo.getRawGraph());

    expect(nodeIds(result)).toEqual([
      'auth',
      'internal-api',
      'isolated-service',
      'prod-db',
      'public-api',
    ]);
  });

  it('excludes nodes not reachable from a public entry point', () => {
    const graph = repo.getRawGraph();
    const result = new PublicExposedFilter(repo).apply(graph);

    expect(result.nodes.some((n) => n.id === 'isolated-service')).toBe(true);
    expect(result.edges.some((e) => e.target === 'isolated-service')).toBe(true);
    expect(result.edges.some((e) => e.source === 'isolated-service')).toBe(false);
  });

  it('returns an empty graph when no nodes are public', () => {
    const graph = {
      nodes: [{ id: 'private', name: 'private', type: 'service', publicExposed: false }],
      edges: [],
    };
    const privateRepo = createRepoFromFixture('small-graph.json');
    const result = new PublicExposedFilter(privateRepo).apply(graph);

    expect(result.nodes).toHaveLength(0);
    expect(result.edges).toHaveLength(0);
  });
});
