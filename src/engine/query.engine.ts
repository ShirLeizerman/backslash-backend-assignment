import type { Graph, GraphFilter } from '../domain/graph.types.js';

export class QueryEngine {
  private filters: GraphFilter[] = [];

  // מאפשר להוסיף פילטרים בצורה דינמית (Builder Pattern / Pipeline)
  public addFilter(filter: GraphFilter): this {
    this.filters.push(filter);
    return this;
  }

  public execute(initialGraph: Graph): Graph {
    // מריץ את הפילטרים אחד אחרי השני על תוצאת הפילטר הקודם
    return this.filters.reduce((currentGraph, filter) => {
      return filter.apply(currentGraph);
    }, initialGraph);
  }
}