import type { Graph, GraphFilter } from '../../domain/graph.types.js';
import { GraphRepository } from '../../repository/graph.repository.js';

export class SinkFilter implements GraphFilter {
  constructor(private repo: GraphRepository) {}

  apply(graph: Graph): Graph {
    const visited = new Set<string>();
    const queue: string[] = [];

    // 1. זיהוי ה-Sinks (בסיסי נתונים)
    graph.nodes.forEach(node => {
      const type = node.type?.toLowerCase() || '';
      const name = node.name?.toLowerCase() || '';
      
      if (type === 'rds' || type === 'sql' || name.includes('rds') || name.includes('sql')) {
        queue.push(node.id);
        visited.add(node.id);
      }
    });

    // 2. סריקת BFS הפוכה (Upstream) - עולים למעלה בצינורות
    while (queue.length > 0) {
      const current = queue.shift()!;
      const incoming = this.repo.getIncomingNeighbors(current);
      
      for (const source of incoming) {
        if (!visited.has(source)) {
          visited.add(source);
          queue.push(source);
        }
      }
    }

    // 3. בניית הגרף המסונן
    return {
      nodes: graph.nodes.filter(n => visited.has(n.id)),
      edges: graph.edges.filter(e => visited.has(e.source) && visited.has(e.target))
    };
  }
}