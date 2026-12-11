import { MysqlDatabase } from './mysqlDb.js';

let activeInstance = null;
let activeEngine = 'memory';

/**
 * Lightweight in-memory store used when MySQL is not configured (e.g. serverless deployment
 * with only GEMINI_API_KEY set) so /api/diagnose, /api/chat, /api/history, and /api/agencies
 * continue working seamlessly.
 */
class MemoryDatabase {
  constructor() {
    this.history = [];
    this.prescriptions = [];
    this.chats = [];
    this.agencies = [];
    this.nextId = 1;
  }

  async upsertAgencies(agencies = []) {
    for (const agency of agencies) {
      const idx = this.agencies.findIndex(a => a.id === agency.id);
      if (idx >= 0) this.agencies[idx] = agency;
      else this.agencies.push(agency);
    }
  }

  async getStats() {
    return {
      crops: 0,
      agencies: this.agencies.length,
      history: this.history.length,
      prescriptions: this.prescriptions.length,
      chats: this.chats.length
    };
  }

  async listCrops() {
    return [];
  }

  async getCropById() {
    return null;
  }

  async listAgencies() {
    return this.agencies;
  }

  async listHistory(limit = 20) {
    return this.history.slice(0, Number(limit));
  }

  async addHistory(record) {
    const item = {
      ...record,
      dbId: this.nextId++,
      timestamp: record.timestamp || Date.now()
    };
    this.history.unshift(item);
    this.history = this.history.slice(0, 50);
    return item;
  }

  async deleteHistoryItem(dbId) {
    this.history = this.history.filter(item => String(item.dbId) !== String(dbId));
  }

  async clearHistory() {
    this.history = [];
  }

  async createPrescription(data) {
    const code = data.prescriptionCode || `RX-${Date.now().toString(36).toUpperCase()}`;
    const created = {
      prescriptionCode: code,
      agencyId: data.agencyId || null,
      agencyName: data.agencyName || 'Certified Agro-Agency',
      crop: data.crop,
      diseaseName: data.diseaseName,
      recommendedChemical: data.recommendedChemical,
      dosagePerLiter: data.dosagePerLiter ?? 2.0,
      sprayerVolumeLiters: data.sprayerVolumeLiters ?? 15,
      totalGrams: data.totalGrams ?? ((data.dosagePerLiter ?? 2.0) * (data.sprayerVolumeLiters ?? 15)),
      safetyIntervalDays: data.safetyIntervalDays ?? 7,
      farmerPhone: data.farmerPhone || null,
      createdAt: new Date().toISOString()
    };
    this.prescriptions.unshift(created);
    return created;
  }

  async listPrescriptions(limit = 20) {
    return this.prescriptions.slice(0, Number(limit));
  }

  async logChat({ crop, diseaseName, language, userQuery, botReply, source }) {
    this.chats.unshift({
      id: this.nextId++,
      crop: crop || null,
      diseaseName: diseaseName || null,
      language: language || 'en',
      userQuery,
      botReply,
      source: source || 'gemini',
      createdAt: new Date().toISOString()
    });
  }

  async listChats(limit = 30) {
    return this.chats.slice(0, Number(limit));
  }
}

function hasExplicitMysqlConfig() {
  return Boolean(
    (process.env.MYSQL_HOST && process.env.MYSQL_HOST.trim() && process.env.MYSQL_HOST.trim() !== '127.0.0.1') ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.MYSQL_URL ||
    (!process.env.VERCEL && process.env.MYSQL_PASSWORD)
  );
}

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
  if (process.env.VERCEL && !hasExplicitMysqlConfig()) {
    activeInstance = new MemoryDatabase();
    activeEngine = 'memory';
    return { engine: 'memory', db: activeInstance };
  }

  const allowPublicKeyRetrievalEnv = process.env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL;
  const allowPublicKeyRetrieval =
    allowPublicKeyRetrievalEnv === undefined
      ? undefined
      : allowPublicKeyRetrievalEnv.toLowerCase() === 'true';

  const { host, port, user, password, database } = resolveMysqlConfig();
  const mysqlInstance = new MysqlDatabase({
    host,
    port,
    user,
    password,
    database,
    allowPublicKeyRetrieval
  });

  try {
    await mysqlInstance.connect();
    activeInstance = mysqlInstance;
    activeEngine = 'mysql';
    console.log(`Connected to MySQL DBMS (${database}) successfully.`);
    return { engine: 'mysql', db: activeInstance };
  } catch (err) {
    console.warn('MySQL unavailable, using in-memory fallback store:', err.message);
    activeInstance = new MemoryDatabase();
    activeEngine = 'memory';
    return { engine: 'memory', db: activeInstance };
  }
}

export function getDb() {
  if (!activeInstance) {
    activeInstance = new MemoryDatabase();
    activeEngine = 'memory';
  }
  return activeInstance;
}

export function getDbEngine() {
  return activeEngine;
}
