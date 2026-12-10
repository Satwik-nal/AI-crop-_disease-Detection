import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initDatabase, getDbEngine } from './db/index.js';
import apiRouter from './routes/api.js';

const PORT = Number(process.env.PORT) || 5001;
const app = express();

let dbReadyPromise = null;

function ensureDbReady() {
  if (!dbReadyPromise) {
    dbReadyPromise = initDatabase().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

app.use(cors());
app.use(express.json({ limit: '15mb' }));

app.get('/', (req, res) => {
  res.json({
    service: 'AgriVision AI Backend & DBMS',
    dbEngine: getDbEngine(),
    endpoints: '/api/health, /api/crops, /api/diagnose, /api/chat, /api/history, /api/agencies, /api/prescriptions'
  });
});

app.use('/api', async (req, res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api', apiRouter);

app.use((err, req, res, _next) => {
  console.error('Backend error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

if (!process.env.VERCEL) {
  ensureDbReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`AgriVision Backend running on http://localhost:${PORT} (DBMS: ${getDbEngine()})`);
      });
    })
    .catch((err) => {
      console.error('Failed to start backend server:', err);
      process.exit(1);
    });
}

export default app;
