import 'dotenv/config';
import { CROP_DISEASES } from '../../../src/data/cropDiseases.js';
import { initDatabase, getDb, getDbEngine } from './index.js';

async function runSeed() {
  await initDatabase();
  const db = getDb();
  await db.seed(CROP_DISEASES, []);
  const stats = await db.getStats();
  console.log(`Seeded ${getDbEngine()} DBMS:`, stats);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
