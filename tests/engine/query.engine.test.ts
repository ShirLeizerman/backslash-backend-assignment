import { describe, expect, it } from 'vitest';
import { QueryEngine } from '../../src/engine/query.engine.js';
import { PublicExposedFilter } from '../../src/engine/filters/public.filter.js';
import { SinkFilter } from '../../src/engine/filters/sink.filter.js';
import { VulnerabilityFilter } from '../../src/engine/filters/vulnerability.filter.js';
import { createRepoFromFixture, edgePairs, nodeIds } from '../helpers/graph.js';

describe('QueryEngine', () => {
  const repo = createRepoFromFixture('small-graph.json');
  const fullGraph = repo.getRawGraph();

  it('returns the original graph when no filters are applied', () => {
    const result = new QueryEngine().execute(fullGraph);

    expect(nodeIds(result)).toEqual(nodeIds(fullGraph));
    expect(edgePairs(result)).toEqual(edgePairs(fullGraph));
  });

  it('chains filters sequentially', () => {
    const result = new QueryEngine()
      .addFilter(new PublicExposedFilter(repo))
      .addFilter(new SinkFilter(repo))
      .execute(fullGraph);

    // public downstream intersect upstream-of-sink path
    expect(nodeIds(result)).toEqual(['auth', 'internal-api', 'prod-db', 'public-api']);
    expect(edgePairs(result)).toEqual([
      'auth->prod-db',
      'internal-api->auth',
      'public-api->internal-api',
    ]);
  });

  it('supports fluent filter registration', () => {
    const engine = new QueryEngine();

    const chained = engine
      .addFilter(new VulnerabilityFilter())
      .addFilter(new VulnerabilityFilter());

    expect(chained).toBe(engine);
  });
});
