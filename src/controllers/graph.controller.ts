import type { Request, Response } from 'express';
import { GraphRepository } from '../repository/graph.repository.js';
import { QueryEngine } from '../engine/query.engine.js';
import { PublicExposedFilter } from '../engine/filters/public.filter.js';
import { SinkFilter } from '../engine/filters/sink.filter.js';
import { VulnerabilityFilter } from '../engine/filters/vulnerability.filter.js';

export class GraphController {
  constructor(private repo: GraphRepository) {}

  public getGraph = (req: Request, res: Response): void => {
    try {
      const { publicExposed, endInSink, vulnerable } = req.query;
      const engine = new QueryEngine();

      // הוספה דינמית של פילטרים בהתאם ל-Query Parameters מה-Client
      if (publicExposed === 'true') {
        engine.addFilter(new PublicExposedFilter(this.repo));
      }
      if (endInSink === 'true') {
        engine.addFilter(new SinkFilter(this.repo));
      }
      if (vulnerable === 'true') {
        engine.addFilter(new VulnerabilityFilter());
      }

      // הרצת המנוע על המידע הגולמי מהמאגר
      const resultGraph = engine.execute(this.repo.getRawGraph());

      res.json(resultGraph);
    } catch (error) {
      console.error('Error executing query engine:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  };
}