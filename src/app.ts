import express from 'express';
import { GraphRepository } from './repository/graph.repository.js';
import { GraphController } from './controllers/graph.controller.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

// אתחול ה-Repository (טוען את ה-JSON פעם אחת ב-Startup)
const graphRepository = new GraphRepository();
const graphController = new GraphController(graphRepository);

// הגדרת ה-Route של ה-API
app.get('/api/graph', graphController.getGraph);

app.listen(port, () => {
  console.log(`🚀 Query Engine API is running on http://localhost:${port}`);
});