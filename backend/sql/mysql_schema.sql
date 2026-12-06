-- AgriVision AI — MySQL 8.0 / MySQL Workbench Schema
-- You can open and execute this file directly in MySQL Workbench.

CREATE DATABASE IF NOT EXISTS agrivision
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE agrivision;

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
) ENGINE=InnoDB;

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
) ENGINE=InnoDB;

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
) ENGINE=InnoDB;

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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  crop VARCHAR(100),
  disease_name VARCHAR(200),
  language VARCHAR(20) DEFAULT 'en',
  user_query TEXT NOT NULL,
  bot_reply LONGTEXT NOT NULL,
  source VARCHAR(80) DEFAULT 'gemini',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
