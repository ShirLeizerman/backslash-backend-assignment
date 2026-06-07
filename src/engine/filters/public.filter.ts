import type { Graph, GraphFilter } from '../../domain/graph.types.js';
import { GraphRepository } from '../../repository/graph.repository.js';

export class PublicExposedFilter implements GraphFilter {
  constructor(private repo: GraphRepository) {}

  apply(graph: Graph): Graph {
    const visited = new Set<string>();
    const queue: string[] = [];

    // 1. מציאת כל ה-Scurces שהם publicExposed
    graph.nodes.forEach(node => {
      if (node.publicExposed) {
        queue.push(node.id);
        visited.add(node.id);
      }
    });

    // 2. סריקת BFS קדימה (Downstream)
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

    // 3. החזרת תת-הגרף שמכיל רק את הצמתים והקשתות שביקרנו בהם
    return this.reconstructGraph(graph, visited);
  }

  private reconstructGraph(originalGraph: Graph, keepNodes: Set<string>): Graph {
    return {
      nodes: originalGraph.nodes.filter(n => keepNodes.has(n.id)),
      edges: originalGraph.edges.filter(e => keepNodes.has(e.source) && keepNodes.has(e.target))
    };
  }
}