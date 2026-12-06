import mongoose from 'mongoose';
import { CROP_DISEASES } from '../../../src/data/cropDiseases.js';
import { MysqlDatabase } from './mysqlDb.js';
import {
  CropDiseaseModel,
  AgroAgencyModel,
  ScanHistoryModel,
  PrescriptionModel,
  ChatMessageModel
} from './mongoModels.js';

let activeEngine = 'mysql';
let mysqlInstance = null;

class MongoDatabaseAdapter {
  async seed(crops, agencies) {
    await Promise.all([
      ...crops.map(c =>
        CropDiseaseModel.findOneAndUpdate({ id: c.id }, c, { upsert: true, new: true })
      ),
      ...agencies.map(a =>
        AgroAgencyModel.findOneAndUpdate({ id: a.id }, a, { upsert: true, new: true })
      )
    ]);
  }

  async getStats() {
    const [crops, agencies, history, prescriptions, chats] = await Promise.all([
      CropDiseaseModel.countDocuments(),
      AgroAgencyModel.countDocuments(),
      ScanHistoryModel.countDocuments(),
      PrescriptionModel.countDocuments(),
      ChatMessageModel.countDocuments()
    ]);
    return { crops, agencies, history, prescriptions, chats };
  }

  async listCrops({ category, crop, search } = {}) {
    const query = {};
    if (category) query.category = new RegExp(`^${category}$`, 'i');
    if (crop) query.crop = new RegExp(crop, 'i');
    if (search) {
      const rx = new RegExp(search, 'i');
      query.$or = [{ crop: rx }, { diseaseName: rx }, { colabLabel: rx }];
    }
    return CropDiseaseModel.find(query).sort({ modelClassIndex: 1, crop: 1 }).lean();
  }

  async getCropById(id) {
    return CropDiseaseModel.findOne({ $or: [{ id }, { colabLabel: id }] }).lean();
  }

  async listAgencies() {
    return AgroAgencyModel.find().sort({ distanceKm: 1 }).lean();
  }

  async upsertAgencies(agencies = []) {
    if (!Array.isArray(agencies) || agencies.length === 0) return;
    const ids = agencies.map(a => a.id).filter(Boolean);
    if (ids.length > 0) {
      await AgroAgencyModel.deleteMany({ id: { $nin: ids } });
    }
    await Promise.all(
      agencies.map(a =>
        AgroAgencyModel.findOneAndUpdate({ id: a.id }, a, { upsert: true, new: true })
      )
    );
  }

  async listHistory(limit = 20) {
    const rows = await ScanHistoryModel.find().sort({ timestamp: -1 }).limit(limit).lean();
    return rows.map(r => ({ ...r, dbId: String(r._id), id: r.diseaseId || String(r._id) }));
  }

  async addHistory(record) {
    const doc = await ScanHistoryModel.create({
      ...record,
      diseaseId: record.id,
      timestamp: record.timestamp || Date.now()
    });
    const obj = doc.toObject();
    return { ...obj, dbId: String(obj._id), id: obj.diseaseId || String(obj._id) };
  }

  async deleteHistoryItem(dbId) {
    await ScanHistoryModel.findByIdAndDelete(dbId);
  }

  async clearHistory() {
    await ScanHistoryModel.deleteMany({});
  }

  async createPrescription(data) {
    const code = data.prescriptionCode || `RX-${Date.now().toString(36).toUpperCase()}`;
    return PrescriptionModel.findOneAndUpdate(
      { prescriptionCode: code },
      { ...data, prescriptionCode: code },
      { upsert: true, new: true }
    ).lean();
  }

  async listPrescriptions(limit = 20) {
    return PrescriptionModel.find().sort({ createdAt: -1 }).limit(limit).lean();
  }

  async logChat(entry) {
    return ChatMessageModel.create(entry);
  }

  async listChats(limit = 30) {
    return ChatMessageModel.find().sort({ createdAt: -1 }).limit(limit).lean();
  }
}

class DualDatabaseAdapter {
  constructor(mongo, mysqlDb) {
    this.mongo = mongo;
    this.mysql = mysqlDb;
  }

  async seed(crops, agencies) {
    await this.mongo.seed(crops, agencies);
    await this.mysql.seed(crops, agencies);
  }

  async getStats() {
    return this.mongo.getStats();
  }

  async listCrops(filters) {
    return this.mongo.listCrops(filters);
  }

  async getCropById(id) {
    return this.mongo.getCropById(id);
  }

  async listAgencies() {
    return this.mongo.listAgencies();
  }

  async upsertAgencies(agencies = []) {
    if (!Array.isArray(agencies) || agencies.length === 0) return;
    await this.mongo.upsertAgencies(agencies);
    try {
      await this.mysql.upsertAgencies(agencies);
    } catch (err) {
      console.warn('MySQL mirror upsertAgencies warning:', err.message);
    }
  }

  async listHistory(limit = 20) {
    return this.mongo.listHistory(limit);
  }

  async addHistory(record) {
    const saved = await this.mongo.addHistory(record);
    try {
      await this.mysql.addHistory({ ...record, timestamp: saved.timestamp });
    } catch (err) {
      console.warn('MySQL mirror addHistory warning:', err.message);
    }
    return saved;
  }

  async deleteHistoryItem(dbId) {
    await this.mongo.deleteHistoryItem(dbId);
    try {
      await this.mysql.deleteHistoryItem(dbId);
    } catch {
      // ignore if Mongo ObjectId doesn't match MySQL integer id
    }
  }

  async clearHistory() {
    await this.mongo.clearHistory();
    await this.mysql.clearHistory();
  }

  async createPrescription(data) {
    const code = data.prescriptionCode || `RX-${Date.now().toString(36).toUpperCase()}`;
    const payload = { ...data, prescriptionCode: code };
    const saved = await this.mongo.createPrescription(payload);
    try {
      await this.mysql.createPrescription(payload);
    } catch (err) {
      console.warn('MySQL mirror createPrescription warning:', err.message);
    }
    return saved;
  }

  async listPrescriptions(limit = 20) {
    return this.mongo.listPrescriptions(limit);
  }

  async logChat(entry) {
    const saved = await this.mongo.logChat(entry);
    try {
      await this.mysql.logChat(entry);
    } catch (err) {
      console.warn('MySQL mirror logChat warning:', err.message);
    }
    return saved;
  }

  async listChats(limit = 30) {
    return this.mongo.listChats(limit);
  }
}

let dbAdapter = null;

export async function initDatabase() {
  let mysqlReady = false;

  if (process.env.MYSQL_HOST || process.env.MYSQL_DATABASE) {
    try {
      mysqlInstance = new MysqlDatabase({
        host: process.env.MYSQL_HOST || '127.0.0.1',
        port: Number(process.env.MYSQL_PORT) || 3306,
        user: process.env.MYSQL_USER || 'root',
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE || 'agrivision'
      });
      await mysqlInstance.connect();
      await mysqlInstance.seed(CROP_DISEASES, []);
      mysqlReady = true;
      console.log(`Connected to MySQL DBMS (${process.env.MYSQL_DATABASE || 'agrivision'}) successfully.`);
    } catch (err) {
      console.warn('MySQL connection skipped/failed:', err.message);
      mysqlInstance = null;
    }
  }

  const mongoUri = (process.env.MONGO_URI || '').trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      const mongoAdapter = new MongoDatabaseAdapter();
      const counts = await mongoAdapter.getStats();
      if (counts.crops < CROP_DISEASES.length) {
        await mongoAdapter.seed(CROP_DISEASES, []);
      }

      if (mysqlReady && mysqlInstance) {
        activeEngine = 'mongodb+mysql';
        dbAdapter = new DualDatabaseAdapter(mongoAdapter, mysqlInstance);
        console.log('Connected to MongoDB + MySQL Dual DBMS successfully.');
      } else {
        activeEngine = 'mongodb';
        dbAdapter = mongoAdapter;
        console.log('Connected to MongoDB DBMS successfully.');
      }
      return { engine: activeEngine, db: dbAdapter };
    } catch (err) {
      console.warn('MongoDB unavailable:', err.message);
    }
  }

  if (mysqlReady && mysqlInstance) {
    activeEngine = 'mysql';
    dbAdapter = mysqlInstance;
    return { engine: activeEngine, db: dbAdapter };
  }

  throw new Error('No DBMS available. Set valid MYSQL_PASSWORD or MONGO_URI in backend/.env.');
}

export function getDb() {
  if (!dbAdapter) throw new Error('Database not initialized');
  return dbAdapter;
}

export function getDbEngine() {
  return activeEngine;
}
