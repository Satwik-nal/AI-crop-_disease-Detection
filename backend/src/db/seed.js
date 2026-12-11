import 'dotenv/config';
import { initDatabase, getDb, getDbEngine } from './index.js';

async function runSeed() {
  await initDatabase();
  const stats = await getDb().getStats();
  console.log(`Initialized ${getDbEngine()} DBMS:`, stats);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Database init failed:', err);
  process.exit(1);
});
