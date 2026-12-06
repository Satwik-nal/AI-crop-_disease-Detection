# AgriVision AI — AI Crop Disease Detection & Advisory System

A 3-tier precision agriculture platform built with **React + Vite + TensorFlow.js** (`frontend/`), **Node.js + Express + Gemini Vision API + OpenStreetMap Overpass GPS** (`backend/`), and **MySQL 8.0** (`database/`).

---

## Project Architecture (`frontend/`, `backend/`, `database/`)

```text
AI-crop-_disease-Detection-main/
├── frontend/                   # React 18 + Vite + Tailwind CSS + TF.js + Leaflet Map
│   ├── public/model/           # Colab-trained 38-class PlantVillage MobileNetV2 model
│   └── src/
│       ├── components/         # UI modules (Studio, Map, Chat, Prescriptions, History)
│       ├── services/           # apiClient.js, geminiService.js, pdfReportGenerator.js
│       └── data/               # UI translations (translations.js)
├── backend/                    # Node.js + Express REST API (port 5001)
│   ├── .env.example            # Template for backend/.env
│   └── src/
│       ├── data/               # Curated 65-profile dataset (cropDiseases.js) + helpers
│       ├── db/                 # MySQL connection pool, schema init & seeding
│       ├── routes/             # REST endpoints (/api/diagnose, /api/agencies, etc.)
│       └── services/           # Gemini Vision proxy & Overpass GPS agro-shop finder
├── database/                   # MySQL 8.0 InnoDB schema (mysql_schema.sql)
├── package.json                # Root workspace scripts (dev:frontend, dev:backend, seed)
└── architecture.txt            # Presentation-ready system architecture guide
```

---

## How to Download ZIP & Run on Any Laptop (Mac / Windows)

### 1. Prerequisites
Install these two tools on your laptop first:
1. **Node.js (v18+):** https://nodejs.org/
2. **MySQL Community Server 8.0 + MySQL Workbench:** https://dev.mysql.com/downloads/

*(Make sure the **MySQL Server** is running before starting the backend — on Mac check **System Settings → MySQL → Start MySQL Server**.)*

---

### 2. Unzip & Open the Project
1. Download the ZIP from GitHub (`Code → Download ZIP`) and unzip **`AI-crop-_disease-Detection-main.zip`**.
2. Open the unzipped **`AI-crop-_disease-Detection-main`** folder in **VS Code** (or `cd` into it in Terminal).

---

### 3. Install Dependencies (One-time setup)
Run inside the main `AI-crop-_disease-Detection-main` folder:
```bash
npm run install:all
```

> **macOS Users Only (if Gatekeeper or npm script approval blocks Vite/esbuild):**
> ```bash
> xattr -dr com.apple.quarantine .
> npm --prefix frontend install-scripts approve esbuild fsevents core-js
> ```

---

### 4. Create `backend/.env` (One-time setup)
*(Because `.env` is ignored by `.gitignore`, it is not included in the GitHub ZIP.)*

Copy the example file:
- **Mac / Linux:** `cp backend/.env.example backend/.env`
- **Windows (PowerShell):** `Copy-Item backend\.env.example backend\.env`

Open **`backend/.env`** and enter your **Gemini API key** and your **MySQL `root` password**:
```env
PORT=5001
GEMINI_API_KEY=your_gemini_api_key_here

MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_root_password
MYSQL_DATABASE=agrivision
```

---

### 5. Seed the MySQL Database (One-time setup)
This automatically creates the `agrivision` database, all 5 tables, and seeds the 65 crop/disease profiles:
```bash
npm run seed
```

---

### 6. Start Backend & Frontend (Every time you run)
Open **2 Terminal tabs** inside `AI-crop-_disease-Detection-main`:

**Tab 1 — Start Backend (`http://localhost:5001`):**
```bash
npm run dev:backend
```
*(Wait until you see `Connected to MySQL DBMS (agrivision) successfully.`)*

**Tab 2 — Start Frontend (`http://localhost:3000`):**
```bash
npm run dev:frontend
```

---

### 7. Open in Browser & Allow Location
1. Open **`http://localhost:3000/`** in **Safari** or **Chrome**.
   *(Use Safari/Chrome instead of VS Code's built-in preview tab so real GPS permission works.)*
2. Click **Allow** when asked for **Location** permission — the map will immediately load live nearby agro-agencies around your GPS and sync them to MySQL.

---

## Viewing Live Data in MySQL Workbench
Connect in **MySQL Workbench** to `127.0.0.1:3306` (`root`) and run:
```sql
USE agrivision;
SELECT * FROM crop_diseases;
SELECT * FROM agro_agencies;
SELECT * FROM scan_history;
SELECT * FROM prescriptions;
SELECT * FROM chat_messages;
```

---

## Hybrid AI Diagnosis Pipeline
1. **Primary Dataset (`backend/src/data/cropDiseases.js` + Colab TF.js MobileNetV2):** Fast in-browser + 65-profile curated pathology matching.
2. **Extended AI Dataset (`GEMINI_API_KEY` via `/api/diagnose`):** Automatically handles crops, fruits, vegetables, and diseases outside the 65 curated profiles or when local confidence is `< 65%`.

---

## Disclaimer
Built for educational and precision agriculture advisory purposes. Always verify chemical dosages and Pre-Harvest Intervals (PHI) with local agricultural extension officers.
