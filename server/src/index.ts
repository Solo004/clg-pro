import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { getDb } from './db/database.js';
import apiRouter from './routes/api.js';
import { getAiStatus } from './services/aiService.js';

const app = express();

app.use(
  cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Initialize DB & seed exact AIgnite 2026 sample data on startup
getDb();

app.use('/api', apiRouter);

// Serve built React frontend in production if present
const clientDist = path.resolve(process.cwd(), '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      res.status(404).json({ error: 'API route not found.' });
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ClassRescue Error]', err);
  res.status(500).json({ error: 'Internal server error.', message: err.message });
});

app.listen(config.port, () => {
  const ai = getAiStatus();
  console.log(`ClassRescue API running on http://localhost:${config.port}`);
  console.log(`Database: ${config.dbPath}`);
  console.log(`AI Parser: ${ai.provider} (${ai.model})`);
});
