# Database Architecture (Dual DBMS: MySQL 8.0 + MongoDB)

AgriVision AI runs a **Dual-DBMS persistence layer** (`backend/src/db/index.js`) so every operation updates **both MySQL (`agrivision`)** and **MongoDB (`agrivision`)** in real time.

## 1. MySQL 8.0 (Relational — MySQL Workbench)
Schema file: `database/mysql_schema.sql`

- **`crop_diseases`** — 65 curated crop & disease reference profiles (`id`, `model_class_index`, `colab_label`, `crop`, `category`, `disease_name`, `pathogen`, `severity`, `symptoms_json`, `organic_remedy_json`, `chemical_treatment_json`, `dosages_json`, `ideal_weather_json`, `bounding_boxes_json`).
- **`agro_agencies`** — Live nearby agro-shops discovered via OpenStreetMap Overpass GPS/IP (`id`, `name`, `type`, `badge`, `license_no`, `rating`, `reviews_count`, `distance_km`, `address`, `phone`, `open_hours`, `is_open_now`, `has_agronomist_onsite`, `medicines_stocked_json`). Stale rows from previous locations are automatically pruned on sync.
- **`scan_history`** — Saved crop leaf scans & diagnoses (`disease_id`, `crop`, `disease_name`, `confidence`, `source`, `timestamp`, etc.).
- **`prescriptions`** — Generated farmer prescriptions linked via `fk_prescription_agency` (`ON DELETE SET NULL`) to `agro_agencies(id)`.
- **`chat_messages`** — Persisted Dr. Kisan AI agronomist Q&A history.

## 2. MongoDB (Document Store — Port 27017)
Mongoose models: `backend/src/db/mongoModels.js`

- `cropdiseases` (`CropDiseaseModel`)
- `agroagencies` (`AgroAgencyModel`)
- `scanhistories` (`ScanHistoryModel`)
- `prescriptions` (`PrescriptionModel`)
- `chatmessages` (`ChatMessageModel`)
