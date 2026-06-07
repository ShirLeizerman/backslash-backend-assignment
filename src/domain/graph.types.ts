export interface Node {
  id: string;
  name: string;
  type: string; // למשל 'microservice', 'rds', 'sql'
  publicExposed?: boolean;
  hasVulnerability?: boolean;
  [key: string]: any; // גמישות לשדות נוספים מה-JSON
}

export interface Edge {
  id: string;
  source: string; // מזהה צומת מקור
  target: string; // מזהה צומת יעד
}

export interface Graph {
  nodes: Node[];
  edges: Edge[];
}

// ממשק גנרי לפילטרים - לפי עקרון ה-Open/Closed
export interface GraphFilter {
  apply(graph: Graph): Graph;
}
