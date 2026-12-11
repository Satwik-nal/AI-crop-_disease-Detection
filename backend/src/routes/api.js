import express from 'express';
import { getDb, getDbEngine } from '../db/index.js';
import { calculateWeatherRisk, filterAgenciesByMedicine } from './helpers.js';
import {
  isGeminiConfigured,
  diagnoseWithGemini,
  chatWithGemini
} from '../services/geminiProxy.js';
import {
  fetchRealNearbyAgroAgencies,
  fetchApproximateLocationFromIp,
  reverseGeocodeLocation
} from '../services/nearbyAgencies.js';
import { fetchLiveWeather } from '../services/weatherService.js';

const router = express.Router();

// Health & DBMS status
router.get('/health', async (req, res, next) => {
  try {
    const db = getDb();
    const stats = await db.getStats();
    res.json({
      status: 'ok',
      dbEngine: getDbEngine(),
      geminiConfigured: isGeminiConfigured(),
      stats,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
});

// List crop disease profiles from DBMS
router.get('/crops', async (req, res, next) => {
  try {
    const db = getDb();
    const { category, crop, search } = req.query;
    const crops = await db.listCrops({ category, crop, search });
    res.json({ count: crops.length, crops });
  } catch (err) {
    next(err);
  }
});

// Single crop disease profile
router.get('/crops/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const item = await db.getCropById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Crop disease profile not found' });
    }
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Secure live Gemini Vision open-world diagnosis (API key stays on server)
router.post('/diagnose', async (req, res, next) => {
  try {
    const { imageBase64, selectedCrop, fileName, saveToHistory } = req.body || {};
    const db = getDb();

    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required' });
    }

    if (!isGeminiConfigured()) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the backend server'
      });
    }

    const result = await diagnoseWithGemini({ imageBase64, selectedCrop, fileName });
    if (saveToHistory && !result.isNotCrop) {
      await db.addHistory({ ...result, timestamp: Date.now() });
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Dr. Kisan AI Chatbot endpoints (persists to MySQL)
router.get('/chat', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
    const messages = await getDb().listChats(limit);
    res.json({ count: messages.length, messages });
  } catch (err) {
    next(err);
  }
});

function buildOfflineAgronomistReply(userQuery, cropContext) {
  const queryLower = String(userQuery || '').toLowerCase();
  const crop = cropContext?.crop || 'your crop';
  const disease = cropContext?.diseaseName || 'this condition';

  if (queryLower.includes('spray') || queryLower.includes('time') || queryLower.includes('when')) {
    return `🕒 **Optimal Spray Protocol for ${crop}**:
- **Timing**: Apply early morning (6:00 AM - 9:00 AM) or late afternoon (4:30 PM - 6:30 PM) when winds are calm (<8 km/h).
- **Caution**: Avoid spraying during peak sunshine (>30°C) or if rain is forecast within 4 hours.
- **Coverage**: Thoroughly coat the undersides of leaves.`;
  }
  if (queryLower.includes('organic') || queryLower.includes('neem') || queryLower.includes('home')) {
    return `🌿 **Organic Formulation for ${crop} (${disease})**:
1. **Cold-Pressed Neem Oil Spray**: Mix 4-5 ml Neem Oil (10,000 ppm) + 2 ml liquid soap in 1 Liter water. Shake well and spray weekly.
2. **Bio-Agent Drench**: Mix Trichoderma viride or Bacillus subtilis @ 5g per Liter around the root zone.
3. Prune and destroy heavily infected leaves to stop spore spread.`;
  }
  if (queryLower.includes('dosage') || queryLower.includes('tank') || queryLower.includes('quantity')) {
    const dose = cropContext?.dosages?.chemicalGramsPerLiter || 2.5;
    const chemical = cropContext?.dosages?.recommendedChemical || 'Mancozeb 75% WP';
    return `⚖️ **Dosage Calibration for ${crop}**:
- **Recommended Formulation**: ${chemical}
- **Concentration**: ${dose} grams per liter of water.
- **For Standard 15L Knapsack Sprayer**: Add **${(dose * 15).toFixed(1)} grams** into 15 liters of clean water.
- **Pre-Harvest Interval (PHI)**: Wait at least ${cropContext?.dosages?.safetyIntervalDays || 7} days before harvesting.`;
  }
  return `👨‍🌾 **Dr. Kisan's Advice for ${crop} (${disease})**:
- Isolate severely affected leaves and sanitize pruning shears between plants.
- Water at the soil line using drip irrigation rather than overhead sprinklers to keep foliage dry.
- Check nearby agro-shops in the map section below for the exact prescribed formulation.`;
}

router.post('/chat', async (req, res, next) => {
  try {
    const { userQuery, cropContext, language = 'en' } = req.body || {};
    if (!userQuery || !String(userQuery).trim()) {
      return res.status(400).json({ error: 'userQuery is required' });
    }

    const db = getDb();
    let reply = null;
    let source = 'agronomist-fallback';

    if (isGeminiConfigured()) {
      try {
        const resGemini = await chatWithGemini({ userQuery, cropContext, language });
        reply = resGemini.reply;
        source = resGemini.source;
      } catch (err) {
        console.warn('Gemini chat failed, using fallback & logging to DBMS:', err.message);
      }
    }

    if (!reply) {
      reply = buildOfflineAgronomistReply(userQuery, cropContext);
    }

    await db.logChat({
      crop: cropContext?.crop,
      diseaseName: cropContext?.diseaseName,
      language,
      userQuery,
      botReply: reply,
      source
    });

    return res.json({ reply, source });
  } catch (err) {
    next(err);
  }
});

// Scan History CRUD
router.get('/history', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const records = await getDb().listHistory(limit);
    res.json({ count: records.length, records });
  } catch (err) {
    next(err);
  }
});

router.post('/history', async (req, res, next) => {
  try {
    const record = req.body;
    if (!record || !record.crop || !record.diseaseName) {
      return res.status(400).json({ error: 'crop and diseaseName are required' });
    }
    const saved = await getDb().addHistory({
      ...record,
      timestamp: record.timestamp || Date.now()
    });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

router.delete('/history/:id', async (req, res, next) => {
  try {
    await getDb().deleteHistoryItem(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/history', async (req, res, next) => {
  try {
    await getDb().clearHistory();
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

// Nearby Agro-Agencies directory (Real-Time GPS/IP via OpenStreetMap + DBMS fallback)
router.get('/agencies', async (req, res, next) => {
  try {
    const { medicine = '', filter = 'all', search = '', lat, lng, radiusKm = '20', useIpFallback } = req.query;
    let parsedLat = lat !== undefined && lat !== '' ? Number(lat) : NaN;
    let parsedLng = lng !== undefined && lng !== '' ? Number(lng) : NaN;
    let hasCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

    let enriched = [];
    let source = 'DBMS_DIRECTORY';
    let locationLabel = null;

    if (!hasCoords && useIpFallback === '1') {
      const ipLoc = await fetchApproximateLocationFromIp();
      if (ipLoc) {
        parsedLat = ipLoc.lat;
        parsedLng = ipLoc.lng;
        hasCoords = true;
        locationLabel = ipLoc.label ? `${ipLoc.label} (IP Location)` : 'Detected City (IP Location)';
      }
    }

    if (hasCoords) {
      const requestedRadius = Math.min(50, Math.max(5, Number(radiusKm) || 25));
      let [liveAgencies, areaName] = await Promise.all([
        fetchRealNearbyAgroAgencies({
          lat: parsedLat,
          lng: parsedLng,
          radiusKm: requestedRadius,
          medicine
        }),
        locationLabel ? Promise.resolve(locationLabel) : reverseGeocodeLocation(parsedLat, parsedLng)
      ]);
      locationLabel = areaName || locationLabel;

      if (liveAgencies.length === 0 && requestedRadius < 45) {
        liveAgencies = await fetchRealNearbyAgroAgencies({
          lat: parsedLat,
          lng: parsedLng,
          radiusKm: 45,
          medicine
        });
      }

      source = useIpFallback === '1' && (lat === undefined || lat === '') ? 'LIVE_IP_OSM' : 'LIVE_GPS_OSM';
      enriched = liveAgencies;

      if (liveAgencies.length > 0) {
        try {
          await getDb().upsertAgencies(liveAgencies);
        } catch (syncErr) {
          console.warn('Agencies DBMS sync warning:', syncErr.message);
        }
      }
    }

    if (filter === 'in-stock') {
      enriched = enriched.filter(a => a.isTargetMedicineInStock);
    } else if (filter === 'govt') {
      enriched = enriched.filter(a => a.type.includes('Govt'));
    } else if (filter === 'open') {
      enriched = enriched.filter(a => a.isOpenNow);
    }

    if (String(search).trim()) {
      const q = String(search).toLowerCase();
      enriched = enriched.filter(
        a =>
          a.name.toLowerCase().includes(q) ||
          a.address.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)
      );
    }

    res.json({
      count: enriched.length,
      source,
      locationLabel,
      coords: hasCoords ? { lat: parsedLat, lng: parsedLng } : null,
      agencies: enriched
    });
  } catch (err) {
    next(err);
  }
});

// Farmer Prescription Slips CRUD
router.get('/prescriptions', async (req, res, next) => {
  try {
    const prescriptions = await getDb().listPrescriptions(20);
    res.json({ count: prescriptions.length, prescriptions });
  } catch (err) {
    next(err);
  }
});

router.post('/prescriptions', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.crop || !body.diseaseName || !body.recommendedChemical) {
      return res.status(400).json({ error: 'crop, diseaseName, and recommendedChemical are required' });
    }
    const created = await getDb().createPrescription(body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Real-time GPS/IP weather & disease risk advisory
router.get('/weather-risk', async (req, res, next) => {
  try {
    const { lat, lng, useIpFallback } = req.query;
    const hasCoords = lat !== undefined && lng !== undefined && lat !== '' && lng !== '';

    if (hasCoords || useIpFallback === '1') {
      const live = await fetchLiveWeather({
        lat,
        lng,
        useIpFallback: useIpFallback === '1'
      });
      const rainScore = Math.max(live.rainfallProb, live.rainfallMm * 10);
      const risks = calculateWeatherRisk(live.temperature, live.humidity, rainScore);
      return res.json({
        live: true,
        ...live,
        risks
      });
    }

    const temperature = Number(req.query.temperature ?? 24);
    const humidity = Number(req.query.humidity ?? 75);
    const rainfall = Number(req.query.rainfall ?? 5);
    const risks = calculateWeatherRisk(temperature, humidity, rainfall);
    res.json({ live: false, temperature, humidity, rainfall, risks });
  } catch (err) {
    next(err);
  }
});

export default router;
