import type { Graph, GraphFilter } from '../domain/graph.types.js';

export class QueryEngine {
  private filters: GraphFilter[] = [];

  public addFilter(filter: GraphFilter): this {
    this.filters.push(filter);
    return this;
  }

  public execute(initialGraph: Graph): Graph {
    return this.filters.reduce((currentGraph, filter) => {
      return filter.apply(currentGraph);
    }, initialGraph);
  }
}