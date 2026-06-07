import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { Edge, Graph, Node } from '../domain/graph.types.js';

interface RawGraphNode {
  name: string;
  kind?: string;
  type?: string;
  publicExposed?: boolean;
  vulnerabilities?: unknown[];
  [key: string]: unknown;
}

interface RawGraphEdge {
  from: string;
  to: string | string[];
}

interface RawGraph {
  nodes: RawGraphNode[];
  edges: RawGraphEdge[];
}

export class GraphRepository {
  private graph!: Graph;
  // מפות לייעול החיפושים והסריקות
  private nodeMap = new Map<string, Node>();
  private adjacencyList = new Map<string, string[]>(); // source -> targets
  private reverseAdjacencyList = new Map<string, string[]>(); // target -> sources

  constructor(source?: string | Graph) {
    if (typeof source === 'string') {
      this.loadFromFile(source);
    } else if (source) {
      this.initialize(source);
    } else {
      const defaultPath = path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        '../../data/graph.json',
      );
      this.loadFromFile(defaultPath);
    }
  }

  private loadFromFile(filePath: string) {
    const rawData = fs.readFileSync(filePath, 'utf-8').trim();
    if (!rawData) {
      throw new Error(`Graph data file is empty: ${filePath}`);
    }

    const raw = JSON.parse(rawData) as RawGraph;
    this.initialize(this.normalizeGraph(raw));
  }

  private initialize(graph: Graph) {
    this.graph = graph;
    this.nodeMap.clear();
    this.adjacencyList.clear();
    this.reverseAdjacencyList.clear();

    // בניית האינדקסים בזיכרון ב-O(N) חד פעמי ב-Startup
    this.graph.nodes.forEach((node) => this.nodeMap.set(node.id, node));

    this.graph.edges.forEach((edge) => {
      // גרף קדימה
      if (!this.adjacencyList.has(edge.source)) this.adjacencyList.set(edge.source, []);
      this.adjacencyList.get(edge.source)!.push(edge.target);

      // גרף הפוך (עבור Sink)
      if (!this.reverseAdjacencyList.has(edge.target)) this.reverseAdjacencyList.set(edge.target, []);
      this.reverseAdjacencyList.get(edge.target)!.push(edge.source);
    });
  }

  private normalizeGraph(raw: RawGraph): Graph {
    const nodes: Node[] = raw.nodes.map((node) => ({
      ...node,
      id: node.name,
      type: node.kind ?? node.type ?? '',
      hasVulnerability: Boolean(node.vulnerabilities?.length),
    }));

    const edges: Edge[] = [];
    raw.edges.forEach((edge, index) => {
      const targets = Array.isArray(edge.to) ? edge.to : [edge.to];
      for (const target of targets) {
        edges.push({
          id: `${edge.from}->${target}-${index}`,
          source: edge.from,
          target,
        });
      }
    });

    return { nodes, edges };
  }

  public getRawGraph(): Graph {
    return this.graph;
  }

  public getNode(id: string): Node | undefined {
    return this.nodeMap.get(id);
  }

  public getNeighbors(id: string): string[] {
    return this.adjacencyList.get(id) || [];
  }

  public getIncomingNeighbors(id: string): string[] {
    return this.reverseAdjacencyList.get(id) || [];
  }
}