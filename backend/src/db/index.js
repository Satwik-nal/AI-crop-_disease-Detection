import { CROP_DISEASES } from '../data/cropDiseases.js';
import { MysqlDatabase } from './mysqlDb.js';

let mysqlInstance = null;

export async function initDatabase() {
  mysqlInstance = new MysqlDatabase({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'agrivision'
  });

  await mysqlInstance.connect();
  await mysqlInstance.seed(CROP_DISEASES, []);
  console.log(`Connected to MySQL DBMS (${process.env.MYSQL_DATABASE || 'agrivision'}) successfully.`);

  return { engine: 'mysql', db: mysqlInstance };
}

export function getDb() {
  if (!mysqlInstance) throw new Error('Database not initialized');
  return mysqlInstance;
}

export function getDbEngine() {
  return 'mysql';
}
