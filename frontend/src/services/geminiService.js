// Service for Backend Gemini Proxy, Colab-Trained PlantVillage MobileNetV2 (TensorFlow.js), and Leaf Feature Extractor
import {
  CROP_DISEASES,
  COLAB_CLASS_NAMES,
  EXTENDED_DATASET_API,
  generateDynamicCropProfile
} from '@backend-data/cropDiseases';
import { diagnoseViaBackend, chatViaBackend } from './apiClient';

/**
 * Convert file/blob to base64 data URL
 */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}

/**
 * Load & cache the Colab-trained PlantVillage MobileNetV2 TensorFlow.js model (/model/model.json)
 */
async function loadColabModel() {
  if (typeof window === 'undefined' || !window.tf) return null;
  if (!window.__colabPlantModelPromise) {
    window.__colabPlantModelPromise = window.tf.loadLayersModel('/model/model.json').catch((err) => {
      window.__colabPlantModelPromise = null;
      throw err;
    });
  }
  return window.__colabPlantModelPromise;
}

/**
 * Run inference using the Colab-trained 38-class Keras MobileNetV2 model (160x160, [-1, 1] rescaling)
 */
export async function classifyWithColabModel(imageSrc) {
  if (typeof window === 'undefined' || !window.tf || !imageSrc) return null;
  try {
    const model = await loadColabModel();
    if (!model) return null;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = imageSrc;
    });

    const probsArray = await window.tf.tidy(() => {
      // Exact preprocessing matching Keras Rescaling(1./127.5, offset=-1) on 160x160 RGB input
      const pixels = window.tf.browser.fromPixels(img);
      const resized = window.tf.image.resizeBilinear(pixels, [160, 160]);
      const normalized = resized.toFloat().div(127.5).sub(1.0);
      const batched = normalized.expandDims(0);
      const prediction = model.predict(batched);
      return prediction.dataSync();
    });

    const indexed = Array.from(probsArray).map((prob, index) => ({
      index,
      colabLabel: COLAB_CLASS_NAMES[index],
      prob,
      confidence: Number((prob * 100).toFixed(1)),
      profile: CROP_DISEASES[index]
    }));

    indexed.sort((a, b) => b.prob - a.prob);
    const best = indexed[0];

    return {
      classIndex: best.index,
      colabLabel: best.colabLabel,
      crop: best.profile?.crop || 'Tomato',
      confidence: best.confidence,
      profile: best.profile,
      allRanked: indexed,
      topPredictions: indexed.slice(0, 3).map(item => ({
        colabLabel: item.colabLabel,
        diseaseName: item.profile?.diseaseName || item.colabLabel,
        crop: item.profile?.crop || '',
        confidence: item.confidence
      }))
    };
  } catch (err) {
    console.warn('Colab TF.js model inference error:', err);
    return null;
  }
}

/**
 * Compatibility helper for quick crop auto-detection on upload
 */
export async function classifyWithMobileNet(base64Image) {
  const result = await classifyWithColabModel(base64Image);
  return result?.crop || null;
}

/**
 * Client-side Computer Vision Feature Extractor using HTML5 Canvas (used for lesion bounding boxes & fallback)
 */
function extractLeafFeatures(base64Image) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      return resolve({
        greenRatio: 0.5,
        necroticRatio: 0.2,
        rustRatio: 0.05,
        yellowRatio: 0.1,
        redRatio: 0.1,
        purpleRatio: 0.05,
        isElongated: false,
        boxes: []
      });
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 120;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);

        const imgData = ctx.getImageData(0, 0, size, size);
        const data = imgData.data;

        let greenPixels = 0;
        let necroticPixels = 0;
        let rustPixels = 0;
        let yellowPixels = 0;
        let redPixels = 0;
        let purplePixels = 0;
        let totalPlantPixels = 0;

        let minPlantX = size, maxPlantX = 0, minPlantY = size, maxPlantY = 0;
        let minNecroX = size, maxNecroX = 0, minNecroY = size, maxNecroY = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          const brightness = (r + g + b) / 3;
          if (brightness < 18 || brightness > 245) continue;

          const x = (i / 4) % size;
          const y = Math.floor((i / 4) / size);

          totalPlantPixels++;
          if (x < minPlantX) minPlantX = x;
          if (x > maxPlantX) maxPlantX = x;
          if (y < minPlantY) minPlantY = y;
          if (y > maxPlantY) maxPlantY = y;

          if (g > r && g > b) {
            greenPixels++;
          } else if (r > 160 && g > 130 && b < 100) {
            yellowPixels++;
          } else if (r > 150 && g < 100 && b < 100) {
            redPixels++;
          } else if (r > 70 && b > 70 && g < Math.min(r, b) * 0.8) {
            purplePixels++;
          } else if ((r > 90 && g > 70 && b < 80 && (r - b) > 25) || (r > 60 && g < 75 && b < 55 && brightness < 95)) {
            necroticPixels++;
            if (x < minNecroX) minNecroX = x;
            if (x > maxNecroX) maxNecroX = x;
            if (y < minNecroY) minNecroY = y;
            if (y > maxNecroY) maxNecroY = y;
          } else if (r > 120 && g > 55 && g < 135 && b < 70 && (r - g) > 15) {
            rustPixels++;
            if (x < minNecroX) minNecroX = x;
            if (x > maxNecroX) maxNecroX = x;
            if (y < minNecroY) minNecroY = y;
            if (y > maxNecroY) maxNecroY = y;
          }
        }

        const validTotal = Math.max(totalPlantPixels, 1);
        const greenRatio = greenPixels / validTotal;
        const necroticRatio = necroticPixels / validTotal;
        const rustRatio = rustPixels / validTotal;
        const yellowRatio = yellowPixels / validTotal;
        const redRatio = redPixels / validTotal;
        const purpleRatio = purplePixels / validTotal;

        const plantWidth = Math.max(1, maxPlantX - minPlantX);
        const plantHeight = Math.max(1, maxPlantY - minPlantY);
        const aspectRatio = Math.max(plantWidth / plantHeight, plantHeight / plantWidth);
        const isElongated = aspectRatio > 1.45 || img.height / img.width > 1.35 || img.width / img.height > 1.35;

        const boxes = [];
        if (necroticRatio > 0.04 || rustRatio > 0.03) {
          const boxX = Math.max(8, Math.floor((minNecroX / size) * 100));
          const boxY = Math.max(8, Math.floor((minNecroY / size) * 100));
          const boxW = Math.min(65, Math.max(22, Math.floor(((maxNecroX - minNecroX) / size) * 100)));
          const boxH = Math.min(65, Math.max(22, Math.floor(((maxNecroY - minNecroY) / size) * 100)));
          boxes.push({
            x: boxX,
            y: boxY,
            width: boxW,
            height: boxH,
            label: rustRatio > necroticRatio ? 'Active Rust Pustules' : 'Necrotic Lesion'
          });
        }

        resolve({
          greenRatio,
          necroticRatio,
          rustRatio,
          yellowRatio,
          redRatio,
          purpleRatio,
          isElongated,
          boxes
        });
      } catch (err) {
        console.warn('Canvas pixel feature extraction error:', err);
        resolve({ greenRatio: 0.5, necroticRatio: 0.2, rustRatio: 0.05, yellowRatio: 0.1, redRatio: 0.1, purpleRatio: 0.05, isElongated: false, boxes: [] });
      }
    };
    img.onerror = () => {
      resolve({ greenRatio: 0.5, necroticRatio: 0.2, rustRatio: 0.05, yellowRatio: 0.1, redRatio: 0.1, purpleRatio: 0.05, isElongated: false, boxes: [] });
    };
    img.src = base64Image;
  });
}

/**
 * Crop Keyword Detector mapped to all Colab (14) + Extended (13+) crops
 */
export function identifyCropFromText(text) {
  if (!text) return null;
  const fn = text.toLowerCase();

  // Colab 14 crops
  if (['apple', 'seb', 'malus', 'scab', 'cedar'].some(k => fn.includes(k))) return 'Apple';
  if (['blueberry', 'blueberries'].some(k => fn.includes(k))) return 'Blueberry';
  if (['cherry', 'cherries'].some(k => fn.includes(k))) return 'Cherry';
  if (['maze', 'maiz', 'maize', 'corn', 'makka', 'bhutta', 'zea', 'cercospora'].some(k => fn.includes(k))) return 'Corn (Maize)';
  if (['grape', 'grapes', 'angoor', 'vitis', 'esca', 'isariopsis'].some(k => fn.includes(k))) return 'Grape';
  if (['orange', 'santra', 'citrus', 'mosambi', 'mandarin', 'huanglongbing', 'haunglongbing', 'greening'].some(k => fn.includes(k))) return 'Orange';
  if (['peach', 'aadu'].some(k => fn.includes(k))) return 'Peach';
  if (['pepper', 'bell', 'capsicum', 'chilli', 'chili', 'mirch', 'shimla'].some(k => fn.includes(k))) return 'Pepper, Bell';
  if (['potato', 'aloo', 'alu', 'potatoes', 'spud'].some(k => fn.includes(k))) return 'Potato';
  if (['raspberry', 'raspberries'].some(k => fn.includes(k))) return 'Raspberry';
  if (['soybean', 'soya'].some(k => fn.includes(k))) return 'Soybean';
  if (['squash', 'zucchini', 'pumpkin', 'kaddu'].some(k => fn.includes(k))) return 'Squash';
  if (['strawberry', 'strawberries'].some(k => fn.includes(k))) return 'Strawberry';
  if (['tomato', 'tamatar', 'lycopersicon', 'septoria', 'tylcv'].some(k => fn.includes(k))) return 'Tomato';

  // Extended Fruits, Vegetables & Field Crops
  if (['mango', 'aam', 'mangifera'].some(k => fn.includes(k))) return 'Mango';
  if (['banana', 'kela', 'musa', 'sigatoka'].some(k => fn.includes(k))) return 'Banana';
  if (['lemon', 'nimbu', 'lime'].some(k => fn.includes(k))) return 'Lemon';
  if (['papaya', 'papita', 'carica'].some(k => fn.includes(k))) return 'Papaya';
  if (['guava', 'amrood', 'psidium'].some(k => fn.includes(k))) return 'Guava';
  if (['watermelon', 'tarbooj', 'melon', 'citrullus'].some(k => fn.includes(k))) return 'Watermelon';
  if (['pomegranate', 'anaar', 'anar'].some(k => fn.includes(k))) return 'Pomegranate';
  if (['onion', 'pyaz', 'allium'].some(k => fn.includes(k))) return 'Onion';
  if (['garlic', 'lehsun'].some(k => fn.includes(k))) return 'Garlic';
  if (['ginger', 'adrak'].some(k => fn.includes(k))) return 'Ginger';
  if (['brinjal', 'eggplant', 'baingan', 'aubergine'].some(k => fn.includes(k))) return 'Brinjal (Eggplant)';
  if (['okra', 'bhindi', 'ladyfinger'].some(k => fn.includes(k))) return 'Okra (Ladyfinger)';
  if (['cabbage', 'patta gobhi'].some(k => fn.includes(k))) return 'Cabbage';
  if (['cauliflower', 'phool gobhi', 'gobhi'].some(k => fn.includes(k))) return 'Cauliflower';
  if (['cucumber', 'kheera', 'kakdi'].some(k => fn.includes(k))) return 'Cucumber';
  if (['rice', 'paddy', 'chawal', 'dhan', 'oryza'].some(k => fn.includes(k))) return 'Rice (Paddy)';
  if (['wheat', 'gehun', 'kanak', 'triticum'].some(k => fn.includes(k))) return 'Wheat';
  if (['cotton', 'kapas', 'ruii'].some(k => fn.includes(k))) return 'Cotton';
  if (['sugarcane', 'ganna'].some(k => fn.includes(k))) return 'Sugarcane';
  if (['groundnut', 'peanut', 'moongphali', 'tikka'].some(k => fn.includes(k))) return 'Groundnut (Peanut)';
  if (['coffee'].some(k => fn.includes(k))) return 'Coffee';
  if (['tea', 'chai'].some(k => fn.includes(k))) return 'Tea';

  return null;
}

/**
 * Primary Pathology Diagnosis Pipeline
 * Priority:
 *  0. Explicit Preset (cropDiseases.js)
 *  1. Primary Curated Dataset (cropDiseases.js + Colab 38-Class Keras MobileNetV2)
 *  2. Extended Dataset Fallback -> Backend Gemini Vision API (GEMINI_API_KEY in backend/.env)
 *     when cropDiseases.js / Colab fails or has low confidence (< 65%) or unknown crop
 *  3. Offline Heuristic Fallback (if both Colab TF.js and Gemini backend are unavailable)
 */
export async function diagnoseCropLeaf(base64Image, _unusedApiKey = null, presetId = null, metadata = {}) {
  const { fileName = '', selectedCrop = 'auto' } = metadata;
  const lowerFileName = (fileName || '').toLowerCase();
  const minDatasetConfidence = EXTENDED_DATASET_API?.confidenceThreshold ?? 65.0;

  // 0. Explicit sample preset selection from cropDiseases.js
  if (presetId) {
    const found = CROP_DISEASES.find(d => d.id === presetId);
    if (found) {
      await new Promise(r => setTimeout(r, 700));
      return {
        ...found,
        sampleImage: base64Image || found.sampleImage,
        source: 'COLAB_DATASET_PRESET'
      };
    }
  }

  // Extract visual lesion boxes & text hints for cropDiseases.js matching
  const features = await extractLeafFeatures(base64Image);
  const textHintCrop = selectedCrop !== 'auto' ? selectedCrop : identifyCropFromText(lowerFileName);
  const isHealthyHint = lowerFileName.includes('healthy') || lowerFileName.includes('clean') || (features.greenRatio > 0.72 && features.necroticRatio < 0.05 && features.rustRatio < 0.02);

  // 1. PRIMARY DATASET: cropDiseases.js + COLAB-TRAINED KERAS MOBILENETV2 MODEL (38 classes)
  const colabResult = await classifyWithColabModel(base64Image);
  if (colabResult && colabResult.allRanked?.length > 0) {
    let chosen = colabResult.allRanked[0];

    if (textHintCrop) {
      const cropKey = textHintCrop.toLowerCase().split(/[\s,(]/)[0].replace(/[^a-z]/g, '');
      const colabCropMatch = colabResult.allRanked.find(item =>
        item.profile?.crop?.toLowerCase().includes(cropKey)
      );
      if (colabCropMatch && colabCropMatch.confidence >= minDatasetConfidence) {
        const profile = colabCropMatch.profile;
        return {
          ...profile,
          confidence: Math.max(55.0, Math.min(99.9, colabCropMatch.confidence || profile.confidence)),
          sampleImage: base64Image,
          boundingBoxes: profile.isHealthy ? [] : (features.boxes.length > 0 ? features.boxes : (profile.boundingBoxes || [])),
          topPredictions: colabResult.topPredictions,
          source: 'COLAB_KERAS_MOBILENETV2'
        };
      }

      const dbMatches = CROP_DISEASES.filter(d => d.crop.toLowerCase().includes(cropKey));
      if (dbMatches.length > 0) {
        const extProfile = isHealthyHint
          ? (dbMatches.find(d => d.isHealthy) || dbMatches[0])
          : (dbMatches.find(d => !d.isHealthy) || dbMatches[0]);

        return {
          ...extProfile,
          sampleImage: base64Image,
          boundingBoxes: extProfile.isHealthy ? [] : (features.boxes.length > 0 ? features.boxes : (extProfile.boundingBoxes || [])),
          topPredictions: colabResult.topPredictions,
          source: 'CROP_DISEASES_DATASET'
        };
      }
      // If textHintCrop is NOT in cropDiseases.js, fall through to Extended Gemini API dataset!
    } else if (chosen?.profile && chosen.confidence >= minDatasetConfidence) {
      const profile = chosen.profile;
      const confidence = Math.max(55.0, Math.min(99.9, chosen.confidence || profile.confidence));
      const boxes = profile.isHealthy
        ? []
        : (features.boxes.length > 0 ? features.boxes : (profile.boundingBoxes || []));

      return {
        ...profile,
        confidence,
        sampleImage: base64Image,
        boundingBoxes: boxes,
        topPredictions: colabResult.topPredictions,
        source: 'COLAB_KERAS_MOBILENETV2'
      };
    }
  } else if (textHintCrop) {
    // Even if TF.js CDN failed to load, check cropDiseases.js for explicit crop match
    const cropKey = textHintCrop.toLowerCase().split(/[\s,(]/)[0].replace(/[^a-z]/g, '');
    const dbMatches = CROP_DISEASES.filter(d => d.crop.toLowerCase().includes(cropKey));
    if (dbMatches.length > 0) {
      const extProfile = isHealthyHint
        ? (dbMatches.find(d => d.isHealthy) || dbMatches[0])
        : (dbMatches.find(d => !d.isHealthy) || dbMatches[0]);

      return {
        ...extProfile,
        sampleImage: base64Image,
        boundingBoxes: extProfile.isHealthy ? [] : (features.boxes.length > 0 ? features.boxes : (extProfile.boundingBoxes || [])),
        source: 'CROP_DISEASES_DATASET'
      };
    }
  }

  // 2. EXTENDED DATASET FALLBACK: Backend Gemini Vision API (uses GEMINI_API_KEY in backend/.env)
  try {
    const backendResult = await diagnoseViaBackend({
      imageBase64: base64Image,
      presetId: null,
      selectedCrop,
      fileName
    });
    if (backendResult && backendResult.crop && backendResult.diseaseName) {
      return {
        ...backendResult,
        source: backendResult.source || 'EXTENDED_DATASET_GEMINI_API'
      };
    }
  } catch (err) {
    console.warn('Extended Gemini Vision API unavailable, using offline heuristic fallback:', err.message);
  }

  // 3. OFFLINE HEURISTIC FALLBACK (if both cropDiseases.js/Colab and Gemini API failed)
  await new Promise(r => setTimeout(r, 800));
  let targetCommodity = textHintCrop;
  if (!targetCommodity) {
    if (features.rustRatio > 0.03 || features.isElongated) targetCommodity = 'Corn (Maize)';
    else if (features.redRatio > 0.15) targetCommodity = 'Tomato';
    else if (features.necroticRatio > 0.22) targetCommodity = 'Potato';
    else targetCommodity = 'Tomato';
  }

  const cropKeyword = targetCommodity.toLowerCase().split(/[\s,(]/)[0].replace(/[^a-z]/g, '');
  const matchingProfiles = CROP_DISEASES.filter(d => d.crop.toLowerCase().includes(cropKeyword));

  let finalProfile = null;
  if (matchingProfiles.length > 0) {
    finalProfile = isHealthyHint
      ? (matchingProfiles.find(d => d.isHealthy) || matchingProfiles[0])
      : (matchingProfiles.find(d => !d.isHealthy) || matchingProfiles[0]);
  } else {
    finalProfile = generateDynamicCropProfile(targetCommodity, isHealthyHint ? 'Healthy' : 'Diseased');
  }

  return {
    ...finalProfile,
    sampleImage: base64Image,
    boundingBoxes: finalProfile.isHealthy ? [] : (features.boxes.length > 0 ? features.boxes : (finalProfile.boundingBoxes || [])),
    source: 'HYBRID_FALLBACK'
  };
}

/**
 * Ask Dr. Kisan (AI Agronomist)
 */
export async function askAgronomist(userQuery, cropContext, _unusedApiKey = null, language = 'en') {
  try {
    const res = await chatViaBackend({ userQuery, cropContext, language });
    if (res?.reply) return res.reply;
  } catch (err) {
    console.warn('Backend chat unavailable, using offline agronomist fallback:', err.message);
  }

  await new Promise(r => setTimeout(r, 800));
  const queryLower = userQuery.toLowerCase();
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
