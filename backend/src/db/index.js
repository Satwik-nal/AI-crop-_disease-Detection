import { CROP_DISEASES } from '../data/cropDiseases.js';
import { MysqlDatabase } from './mysqlDb.js';

let mysqlInstance = null;

function resolveMysqlConfig() {
  const rawHost = (process.env.MYSQL_HOST || '127.0.0.1').trim();
  const rawUrl = process.env.MYSQL_PUBLIC_URL || process.env.MYSQL_URL;

  let host = rawHost;
  let port = Number(process.env.MYSQL_PORT) || 3306;
  let user = process.env.MYSQL_USER || 'root';
  let password = process.env.MYSQL_PASSWORD || '';
  let database = process.env.MYSQL_DATABASE || 'agrivision';

  const urlCandidate =
    rawHost.includes('://') || rawHost.includes('@')
      ? (rawHost.includes('://') ? rawHost : `mysql://${rawHost}`)
      : (!process.env.MYSQL_HOST && rawUrl ? rawUrl : null);

  if (urlCandidate) {
    try {
      const parsed = new URL(urlCandidate);
      if (parsed.hostname) host = parsed.hostname;
      if (parsed.port) port = Number(parsed.port);
      if (parsed.username) user = decodeURIComponent(parsed.username);
      if (parsed.password) password = decodeURIComponent(parsed.password);
      const dbPath = parsed.pathname.replace(/^\/+/, '');
      if (dbPath) database = dbPath;
    } catch {
      // Keep explicit env values if URL parsing fails
    }
  }

  return { host, port, user, password, database };
}

export async function initDatabase() {
  const allowPublicKeyRetrievalEnv = process.env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL;
  const allowPublicKeyRetrieval =
    allowPublicKeyRetrievalEnv === undefined
      ? undefined
      : allowPublicKeyRetrievalEnv.toLowerCase() === 'true';

  const { host, port, user, password, database } = resolveMysqlConfig();

  mysqlInstance = new MysqlDatabase({
    host,
    port,
    user,
    password,
    database,
    allowPublicKeyRetrieval
  });

  await mysqlInstance.connect();
  await mysqlInstance.seed(CROP_DISEASES, []);
  console.log(`Connected to MySQL DBMS (${database}) successfully.`);

  return { engine: 'mysql', db: mysqlInstance };
}

export function getDb() {
  if (!mysqlInstance) throw new Error('Database not initialized');
  return mysqlInstance;
}

export function getDbEngine() {
  return 'mysql';
}
