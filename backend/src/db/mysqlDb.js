import mysql from 'mysql2/promise';

function safeParseJson(str, fallback) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function mapCropRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    modelClassIndex: row.model_class_index ?? undefined,
    colabLabel: row.colab_label ?? undefined,
    crop: row.crop,
    category: row.category,
    diseaseName: row.disease_name,
    pathogen: row.pathogen,
    pathogenType: row.pathogen_type,
    severity: row.severity,
    confidence: row.confidence,
    isHealthy: Boolean(row.is_healthy),
    sampleImage: row.sample_image,
    description: row.description,
    symptoms: safeParseJson(row.symptoms_json, []),
    causes: safeParseJson(row.causes_json, []),
    organicRemedy: safeParseJson(row.organic_remedy_json, []),
    chemicalTreatment: safeParseJson(row.chemical_treatment_json, []),
    preventativeMeasures: safeParseJson(row.preventative_measures_json, []),
    dosages: safeParseJson(row.dosages_json, {}),
    recoveryPeriod: row.recovery_period,
    idealWeatherConditions: safeParseJson(row.ideal_weather_json, {}),
    boundingBoxes: safeParseJson(row.bounding_boxes_json, [])
  };
}

function mapAgencyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    badge: row.badge,
    licenseNo: row.license_no,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    distanceKm: row.distance_km,
    address: row.address,
    phone: row.phone,
    openHours: row.open_hours,
    isOpenNow: Boolean(row.is_open_now),
    hasAgronomistOnsite: Boolean(row.has_agronomist_onsite),
    agronomistName: row.agronomist_name,
    paymentMethods: safeParseJson(row.payment_methods_json, []),
    medicinesStocked: safeParseJson(row.medicines_stocked_json, []),
    latOffset: row.lat_offset,
    lngOffset: row.lng_offset
  };
}

function mapHistoryRow(row) {
  if (!row) return null;
  return {
    dbId: row.id,
    id: row.disease_id || `scan-${row.id}`,
    crop: row.crop,
    category: row.category,
    diseaseName: row.disease_name,
    pathogen: row.pathogen,
    pathogenType: row.pathogen_type,
    severity: row.severity,
    confidence: row.confidence,
    isHealthy: Boolean(row.is_healthy),
    source: row.source,
    colabLabel: row.colab_label || undefined,
    sampleImage: row.sample_image,
    description: row.description,
    symptoms: safeParseJson(row.symptoms_json, []),
    causes: safeParseJson(row.causes_json, []),
    organicRemedy: safeParseJson(row.organic_remedy_json, []),
    chemicalTreatment: safeParseJson(row.chemical_treatment_json, []),
    preventativeMeasures: safeParseJson(row.preventative_measures_json, []),
    dosages: safeParseJson(row.dosages_json, {}),
    recoveryPeriod: row.recovery_period,
    idealWeatherConditions: safeParseJson(row.ideal_weather_json, {}),
    boundingBoxes: safeParseJson(row.bounding_boxes_json, []),
    topPredictions: safeParseJson(row.top_predictions_json, undefined),
    timestamp: Number(row.timestamp)
  };
}

function mapPrescriptionRow(row) {
  if (!row) return null;
  return {
    prescriptionCode: row.prescription_code,
    agencyId: row.agency_id,
    agencyName: row.agency_name,
    crop: row.crop,
    diseaseName: row.disease_name,
    recommendedChemical: row.recommended_chemical,
    dosagePerLiter: row.dosage_per_liter,
    sprayerVolumeLiters: row.sprayer_volume_liters,
    totalGrams: row.total_grams,
    safetyIntervalDays: row.safety_interval_days,
    farmerPhone: row.farmer_phone,
    createdAt: row.created_at
  };
}

export class MysqlDatabase {
  constructor(config) {
    this.config = config;
    this.pool = null;
  }

  async connect() {
    const {
      host,
      port,
      user,
      password,
      database,
      ssl,
      allowPublicKeyRetrieval
    } = this.config;
    const isLocalHost = host === '127.0.0.1' || host === 'localhost' || host === '::1';
    const connectionOptions = {
      host,
      port,
      user,
      password,
      ...(ssl ? { ssl } : {}),
      allowPublicKeyRetrieval:
        allowPublicKeyRetrieval !== undefined ? allowPublicKeyRetrieval : isLocalHost
    };

    const initConn = await mysql.createConnection(connectionOptions);
    await initConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await initConn.end();

    this.pool = mysql.createPool({
      ...connectionOptions,
      database,
      waitForConnections: true,
      connectionLimit: 10
    });

    await this.ensureSchema();
  }

  async ensureSchema() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS crop_diseases (
        id VARCHAR(100) PRIMARY KEY,
        model_class_index INT NULL,
        colab_label VARCHAR(150) NULL,
        crop VARCHAR(100) NOT NULL,
        category VARCHAR(50) NOT NULL,
        disease_name VARCHAR(200) NOT NULL,
        pathogen VARCHAR(200) NOT NULL,
        pathogen_type VARCHAR(100) NOT NULL,
        severity VARCHAR(50) NOT NULL,
        confidence DOUBLE NOT NULL DEFAULT 95.0,
        is_healthy TINYINT(1) NOT NULL DEFAULT 0,
        sample_image TEXT,
        description TEXT,
        symptoms_json LONGTEXT NOT NULL,
        causes_json LONGTEXT NOT NULL,
        organic_remedy_json LONGTEXT NOT NULL,
        chemical_treatment_json LONGTEXT NOT NULL,
        preventative_measures_json LONGTEXT NOT NULL,
        dosages_json TEXT NOT NULL,
        recovery_period VARCHAR(150),
        ideal_weather_json TEXT NOT NULL,
        bounding_boxes_json TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_crop_diseases_crop (crop),
        INDEX idx_crop_diseases_category (category)
      ) ENGINE=InnoDB
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS agro_agencies (
        id VARCHAR(100) PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        type VARCHAR(120) NOT NULL,
        badge VARCHAR(120),
        license_no VARCHAR(100),
        rating DOUBLE NOT NULL DEFAULT 4.5,
        reviews_count INT NOT NULL DEFAULT 0,
        distance_km DOUBLE NOT NULL DEFAULT 1.0,
        address VARCHAR(300) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        open_hours VARCHAR(150),
        is_open_now TINYINT(1) NOT NULL DEFAULT 1,
        has_agronomist_onsite TINYINT(1) NOT NULL DEFAULT 0,
        agronomist_name VARCHAR(150),
        payment_methods_json TEXT NOT NULL,
        medicines_stocked_json TEXT NOT NULL,
        lat_offset DOUBLE NOT NULL DEFAULT 0,
        lng_offset DOUBLE NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS scan_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        disease_id VARCHAR(100),
        crop VARCHAR(100) NOT NULL,
        category VARCHAR(50),
        disease_name VARCHAR(200) NOT NULL,
        pathogen VARCHAR(200),
        pathogen_type VARCHAR(100),
        severity VARCHAR(50),
        confidence DOUBLE,
        is_healthy TINYINT(1) NOT NULL DEFAULT 0,
        source VARCHAR(100),
        colab_label VARCHAR(150),
        sample_image LONGTEXT,
        description TEXT,
        symptoms_json LONGTEXT,
        causes_json LONGTEXT,
        organic_remedy_json LONGTEXT,
        chemical_treatment_json LONGTEXT,
        preventative_measures_json LONGTEXT,
        dosages_json TEXT,
        recovery_period VARCHAR(150),
        ideal_weather_json TEXT,
        bounding_boxes_json TEXT,
        top_predictions_json TEXT,
        timestamp BIGINT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_scan_history_timestamp (timestamp DESC)
      ) ENGINE=InnoDB
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS prescriptions (
        prescription_code VARCHAR(80) PRIMARY KEY,
        agency_id VARCHAR(100) NULL,
        agency_name VARCHAR(200),
        crop VARCHAR(100) NOT NULL,
        disease_name VARCHAR(200) NOT NULL,
        recommended_chemical VARCHAR(255) NOT NULL,
        dosage_per_liter DOUBLE NOT NULL DEFAULT 2.0,
        sprayer_volume_liters DOUBLE NOT NULL DEFAULT 15,
        total_grams DOUBLE NOT NULL DEFAULT 30,
        safety_interval_days INT NOT NULL DEFAULT 7,
        farmer_phone VARCHAR(50) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_prescription_agency
          FOREIGN KEY (agency_id) REFERENCES agro_agencies(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        crop VARCHAR(100),
        disease_name VARCHAR(200),
        language VARCHAR(20) DEFAULT 'en',
        user_query TEXT NOT NULL,
        bot_reply LONGTEXT NOT NULL,
        source VARCHAR(80) DEFAULT 'gemini',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
  }

  async seed(crops, agencies) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const c of crops) {
        await conn.query(
          `INSERT INTO crop_diseases (
            id, model_class_index, colab_label, crop, category, disease_name,
            pathogen, pathogen_type, severity, confidence, is_healthy, sample_image,
            description, symptoms_json, causes_json, organic_remedy_json,
            chemical_treatment_json, preventative_measures_json, dosages_json,
            recovery_period, ideal_weather_json, bounding_boxes_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            model_class_index = VALUES(model_class_index),
            colab_label = VALUES(colab_label),
            crop = VALUES(crop),
            category = VALUES(category),
            disease_name = VALUES(disease_name),
            pathogen = VALUES(pathogen),
            pathogen_type = VALUES(pathogen_type),
            severity = VALUES(severity),
            confidence = VALUES(confidence),
            is_healthy = VALUES(is_healthy),
            sample_image = VALUES(sample_image),
            description = VALUES(description),
            symptoms_json = VALUES(symptoms_json),
            causes_json = VALUES(causes_json),
            organic_remedy_json = VALUES(organic_remedy_json),
            chemical_treatment_json = VALUES(chemical_treatment_json),
            preventative_measures_json = VALUES(preventative_measures_json),
            dosages_json = VALUES(dosages_json),
            recovery_period = VALUES(recovery_period),
            ideal_weather_json = VALUES(ideal_weather_json),
            bounding_boxes_json = VALUES(bounding_boxes_json)`,
          [
            c.id,
            c.modelClassIndex ?? null,
            c.colabLabel ?? null,
            c.crop,
            c.category,
            c.diseaseName,
            c.pathogen || 'None',
            c.pathogenType || 'Unknown',
            c.severity || 'None',
            c.confidence ?? 95.0,
            c.isHealthy ? 1 : 0,
            c.sampleImage || '',
            c.description || '',
            JSON.stringify(c.symptoms || []),
            JSON.stringify(c.causes || []),
            JSON.stringify(c.organicRemedy || []),
            JSON.stringify(c.chemicalTreatment || []),
            JSON.stringify(c.preventativeMeasures || []),
            JSON.stringify(c.dosages || {}),
            c.recoveryPeriod || '',
            JSON.stringify(c.idealWeatherConditions || {}),
            JSON.stringify(c.boundingBoxes || [])
          ]
        );
      }

      await this._upsertAgenciesWithConn(conn, agencies);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async _upsertAgenciesWithConn(conn, agencies = []) {
    for (const a of agencies) {
      await conn.query(
        `INSERT INTO agro_agencies (
          id, name, type, badge, license_no, rating, reviews_count, distance_km,
          address, phone, open_hours, is_open_now, has_agronomist_onsite,
          agronomist_name, payment_methods_json, medicines_stocked_json,
          lat_offset, lng_offset
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          type = VALUES(type),
          badge = VALUES(badge),
          license_no = VALUES(license_no),
          rating = VALUES(rating),
          reviews_count = VALUES(reviews_count),
          distance_km = VALUES(distance_km),
          address = VALUES(address),
          phone = VALUES(phone),
          open_hours = VALUES(open_hours),
          is_open_now = VALUES(is_open_now),
          has_agronomist_onsite = VALUES(has_agronomist_onsite),
          agronomist_name = VALUES(agronomist_name),
          payment_methods_json = VALUES(payment_methods_json),
          medicines_stocked_json = VALUES(medicines_stocked_json),
          lat_offset = VALUES(lat_offset),
          lng_offset = VALUES(lng_offset)`,
        [
          a.id,
          a.name,
          a.type,
          a.badge || '',
          a.licenseNo || '',
          a.rating ?? 4.5,
          a.reviewsCount ?? 0,
          a.distanceKm ?? 1.0,
          a.address || 'Nearby Local Market',
          a.phone || '1800-180-1551',
          a.openHours || '',
          a.isOpenNow ? 1 : 0,
          a.hasAgronomistOnsite ? 1 : 0,
          a.agronomistName || '',
          JSON.stringify(a.paymentMethods || []),
          JSON.stringify(a.medicinesStocked || []),
          a.latOffset ?? 0,
          a.lngOffset ?? 0
        ]
      );
    }
  }

  async upsertAgencies(agencies = []) {
    if (!Array.isArray(agencies) || agencies.length === 0) return;
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const ids = agencies.map(a => a.id).filter(Boolean);
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',');
        await conn.query(`DELETE FROM agro_agencies WHERE id NOT IN (${placeholders})`, ids);
      }
      await this._upsertAgenciesWithConn(conn, agencies);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async getStats() {
    const [[c], [a], [h], [p], [ch]] = await Promise.all([
      this.pool.query('SELECT COUNT(*) AS count FROM crop_diseases'),
      this.pool.query('SELECT COUNT(*) AS count FROM agro_agencies'),
      this.pool.query('SELECT COUNT(*) AS count FROM scan_history'),
      this.pool.query('SELECT COUNT(*) AS count FROM prescriptions'),
      this.pool.query('SELECT COUNT(*) AS count FROM chat_messages')
    ]);
    return {
      crops: Number(c[0].count),
      agencies: Number(a[0].count),
      history: Number(h[0].count),
      prescriptions: Number(p[0].count),
      chats: Number(ch[0].count)
    };
  }

  async listCrops({ category, crop, search } = {}) {
    const clauses = [];
    const params = [];
    if (category) {
      clauses.push('LOWER(category) = LOWER(?)');
      params.push(category);
    }
    if (crop) {
      clauses.push('LOWER(crop) LIKE LOWER(?)');
      params.push(`%${crop}%`);
    }
    if (search) {
      clauses.push('(LOWER(crop) LIKE LOWER(?) OR LOWER(disease_name) LIKE LOWER(?) OR LOWER(COALESCE(colab_label, "")) LIKE LOWER(?))');
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await this.pool.query(
      `SELECT * FROM crop_diseases ${where} ORDER BY COALESCE(model_class_index, 9999), crop`,
      params
    );
    return rows.map(mapCropRow);
  }

  async getCropById(id) {
    const [rows] = await this.pool.query(
      'SELECT * FROM crop_diseases WHERE id = ? OR colab_label = ? LIMIT 1',
      [id, id]
    );
    return mapCropRow(rows[0]);
  }

  async listAgencies() {
    const [rows] = await this.pool.query('SELECT * FROM agro_agencies ORDER BY distance_km ASC');
    return rows.map(mapAgencyRow);
  }

  async listHistory(limit = 20) {
    const [rows] = await this.pool.query(
      'SELECT * FROM scan_history ORDER BY timestamp DESC LIMIT ?',
      [Number(limit)]
    );
    return rows.map(mapHistoryRow);
  }

  async addHistory(record) {
    const ts = record.timestamp || Date.now();
    const [res] = await this.pool.query(
      `INSERT INTO scan_history (
        disease_id, crop, category, disease_name, pathogen, pathogen_type,
        severity, confidence, is_healthy, source, colab_label, sample_image,
        description, symptoms_json, causes_json, organic_remedy_json,
        chemical_treatment_json, preventative_measures_json, dosages_json,
        recovery_period, ideal_weather_json, bounding_boxes_json,
        top_predictions_json, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id || null,
        record.crop || 'Unknown',
        record.category || 'Produce',
        record.diseaseName || 'Diagnosis',
        record.pathogen || 'None',
        record.pathogenType || 'Unknown',
        record.severity || 'Moderate',
        record.confidence ?? 95.0,
        record.isHealthy ? 1 : 0,
        record.source || 'BACKEND_API',
        record.colabLabel || null,
        record.sampleImage || '',
        record.description || '',
        JSON.stringify(record.symptoms || []),
        JSON.stringify(record.causes || []),
        JSON.stringify(record.organicRemedy || []),
        JSON.stringify(record.chemicalTreatment || []),
        JSON.stringify(record.preventativeMeasures || []),
        JSON.stringify(record.dosages || {}),
        record.recoveryPeriod || '',
        JSON.stringify(record.idealWeatherConditions || {}),
        JSON.stringify(record.boundingBoxes || []),
        record.topPredictions ? JSON.stringify(record.topPredictions) : null,
        ts
      ]
    );
    const [rows] = await this.pool.query('SELECT * FROM scan_history WHERE id = ?', [res.insertId]);
    return mapHistoryRow(rows[0]);
  }

  async deleteHistoryItem(dbId) {
    await this.pool.query('DELETE FROM scan_history WHERE id = ?', [dbId]);
  }

  async clearHistory() {
    await this.pool.query('DELETE FROM scan_history');
  }

  async createPrescription(data) {
    const code = data.prescriptionCode || `RX-${Date.now().toString(36).toUpperCase()}`;
    let validAgencyId = null;
    if (data.agencyId) {
      const [existing] = await this.pool.query(
        'SELECT id FROM agro_agencies WHERE id = ? LIMIT 1',
        [data.agencyId]
      );
      if (existing.length > 0) {
        validAgencyId = data.agencyId;
      }
    }

    await this.pool.query(
      `INSERT INTO prescriptions (
        prescription_code, agency_id, agency_name, crop, disease_name,
        recommended_chemical, dosage_per_liter, sprayer_volume_liters,
        total_grams, safety_interval_days, farmer_phone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        agency_id = VALUES(agency_id),
        agency_name = VALUES(agency_name)`,
      [
        code,
        validAgencyId,
        data.agencyName || 'Certified Agro-Agency',
        data.crop,
        data.diseaseName,
        data.recommendedChemical,
        data.dosagePerLiter ?? 2.0,
        data.sprayerVolumeLiters ?? 15,
        data.totalGrams ?? ((data.dosagePerLiter ?? 2.0) * (data.sprayerVolumeLiters ?? 15)),
        data.safetyIntervalDays ?? 7,
        data.farmerPhone || null
      ]
    );
    const [rows] = await this.pool.query(
      'SELECT * FROM prescriptions WHERE prescription_code = ?',
      [code]
    );
    return mapPrescriptionRow(rows[0]);
  }

  async listPrescriptions(limit = 20) {
    const [rows] = await this.pool.query(
      'SELECT * FROM prescriptions ORDER BY created_at DESC LIMIT ?',
      [Number(limit)]
    );
    return rows.map(mapPrescriptionRow);
  }

  async logChat({ crop, diseaseName, language, userQuery, botReply, source }) {
    await this.pool.query(
      `INSERT INTO chat_messages (crop, disease_name, language, user_query, bot_reply, source)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [crop || null, diseaseName || null, language || 'en', userQuery, botReply, source || 'gemini']
    );
  }

  async listChats(limit = 30) {
    const [rows] = await this.pool.query(
      'SELECT * FROM chat_messages ORDER BY id DESC LIMIT ?',
      [Number(limit)]
    );
    return rows.map(r => ({
      id: r.id,
      crop: r.crop,
      diseaseName: r.disease_name,
      language: r.language,
      userQuery: r.user_query,
      botReply: r.bot_reply,
      source: r.source,
      createdAt: r.created_at
    }));
  }
}
