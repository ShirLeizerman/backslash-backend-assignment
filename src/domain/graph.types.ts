export interface Node {
  id: string;
  name: string;
  type: string;
  publicExposed?: boolean;
  hasVulnerability?: boolean;
  [key: string]: any;
}

export interface Edge {
  id: string;
  source: string;
  target: string;
}

export interface Graph {
  nodes: Node[];
  edges: Edge[];
}

export interface GraphFilter {
  apply(graph: Graph): Graph;
}
