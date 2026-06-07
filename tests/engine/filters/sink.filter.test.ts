import { describe, expect, it } from 'vitest';
import { SinkFilter } from '../../../src/engine/filters/sink.filter.js';
import { createRepoFromFixture, createRepoFromGraph, nodeIds } from '../../helpers/graph.js';

describe('SinkFilter', () => {
  const repo = createRepoFromFixture('small-graph.json');

  it('keeps sink nodes and all upstream callers', () => {
    const result = new SinkFilter(repo).apply(repo.getRawGraph());

    expect(nodeIds(result)).toEqual([
      'auth',
      'internal-api',
      'prod-db',
      'public-api',
    ]);
  });

  it('excludes branches that do not lead to a sink', () => {
    const result = new SinkFilter(repo).apply(repo.getRawGraph());

    expect(result.nodes.some((n) => n.id === 'isolated-service')).toBe(false);
  });

  it('detects sinks by rds type and sql-like names', () => {
    const graph = {
      nodes: [
        { id: 'app', name: 'app', type: 'service' },
        { id: 'legacy-sql-db', name: 'legacy-sql-db', type: 'service' },
      ],
      edges: [{ id: 'app->legacy-sql-db-0', source: 'app', target: 'legacy-sql-db' }],
    };
    const localRepo = createRepoFromGraph(graph);
    const result = new SinkFilter(localRepo).apply(graph);

    expect(nodeIds(result)).toEqual(['app', 'legacy-sql-db']);
  });
});
