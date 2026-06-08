import type { Graph, GraphFilter } from '../../domain/graph.types.js';
import { GraphRepository } from '../../repository/graph.repository.js';

export class PublicExposedFilter implements GraphFilter {
  constructor(private repo: GraphRepository) {}

  apply(graph: Graph): Graph {
    const visited = new Set<string>();
    const queue: string[] = [];

    graph.nodes.forEach(node => {
      if (node.publicExposed) {
        queue.push(node.id);
        visited.add(node.id);
      }
    });

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = this.repo.getNeighbors(current);
      
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    return this.reconstructGraph(graph, visited);
  }

  private reconstructGraph(originalGraph: Graph, keepNodes: Set<string>): Graph {
    return {
      nodes: originalGraph.nodes.filter(n => keepNodes.has(n.id)),
      edges: originalGraph.edges.filter(e => keepNodes.has(e.source) && keepNodes.has(e.target))
    };
  }
}