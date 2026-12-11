// Open-World Crop Gate & Gemini Vision Diagnosis Service (Zero Trained Dataset)
import { diagnoseViaBackend, chatViaBackend } from './apiClient';
import { checkIsCropInBrowser } from './cropGateService';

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

function formatGateLabel(label = '') {
  return label
    .replace(/^a (close-up )?photo of /i, '')
    .replace(/^a /i, '')
    .trim();
}

/**
 * Open-World Crop & Disease Diagnosis Pipeline (No fixed dataset / no trained CNN):
 *  1. Free In-Browser Zero-Shot CLIP Gate (@huggingface/transformers) rejects obvious non-crop photos ($0 API cost).
 *  2. Backend Google Gemini Vision AI verifies isCropOrPlant, detects ANY crop/plant worldwide,
 *     and diagnoses ANY disease, pest, or nutrient deficiency dynamically.
 */
export async function diagnoseCropLeaf(base64Image, _unusedApiKey = null, _unusedPresetId = null, metadata = {}) {
  const { selectedCrop = 'auto', fileName = '' } = metadata;

  // 1. Free client-side zero-shot CLIP non-crop pre-filter
  const gate = await checkIsCropInBrowser(base64Image);
  if (gate.checked && !gate.isCropOrPlant) {
    const subject = formatGateLabel(gate.topLabel);
    return {
      id: 'not-a-crop',
      isNotCrop: true,
      crop: 'Not a Crop',
      diseaseName: 'No Crop or Plant Detected',
      pathogen: 'None',
      pathogenType: 'Non-Plant Image',
      severity: 'None',
      confidence: gate.nonPlantScore || 0,
      isHealthy: false,
      visibleObjects: subject ? [subject] : [],
      description: `This image appears to show ${subject || 'a non-plant subject'} (${gate.nonPlantScore}% non-crop confidence) rather than a crop, leaf, fruit, or vegetable. No API quota was used.`,
      symptoms: [],
      causes: [],
      organicRemedy: [],
      chemicalTreatment: [],
      preventativeMeasures: [],
      sampleImage: base64Image,
      boundingBoxes: [],
      source: 'CLIP_BROWSER_GATE'
    };
  }

  // 2. Backend Open-World Gemini Vision Diagnosis (with strict server-side isCropOrPlant gate)
  try {
    const backendResult = await diagnoseViaBackend({
      imageBase64: base64Image,
      selectedCrop,
      fileName
    });

    if (backendResult?.isNotCrop) {
      return {
        ...backendResult,
        sampleImage: base64Image
      };
    }

    if (backendResult && backendResult.crop && backendResult.diseaseName) {
      return {
        ...backendResult,
        isNotCrop: false,
        sampleImage: base64Image,
        source: backendResult.source || 'GEMINI_VISION_LIVE'
      };
    }
  } catch (err) {
    console.warn('Backend Gemini Vision diagnosis unavailable:', err.message);
    const isKeyMissingOrOffline = err?.status === 503 || !err?.status;
    return {
      id: 'vision-unavailable',
      isServiceUnavailable: true,
      isNotCrop: false,
      crop: 'Unavailable',
      diseaseName: isKeyMissingOrOffline ? 'Live Vision API Not Connected' : 'Vision AI Request Failed',
      pathogen: 'None',
      pathogenType: isKeyMissingOrOffline ? 'Configuration Required' : 'API Error',
      severity: 'None',
      confidence: 0,
      isHealthy: false,
      description: isKeyMissingOrOffline
        ? `Backend Gemini Vision service is unreachable or GEMINI_API_KEY is not configured (${err.message}). Start the backend server locally or set GEMINI_API_KEY in Vercel Environment Variables.`
        : `Gemini Vision API returned an error (${err.message}). Please wait a moment and try again.`,
      symptoms: [],
      causes: [],
      organicRemedy: [],
      chemicalTreatment: [],
      preventativeMeasures: [],
      sampleImage: base64Image,
      boundingBoxes: [],
      source: 'BACKEND_UNAVAILABLE'
    };
  }

  return {
    id: 'unrecognized-image',
    isNotCrop: true,
    crop: 'Unknown',
    diseaseName: 'Could Not Analyze Image',
    pathogen: 'None',
    pathogenType: 'Unrecognized',
    severity: 'None',
    confidence: 0,
    isHealthy: false,
    description: 'Could not verify a crop or plant in this image. Please upload a clearer photo of a leaf, fruit, or crop.',
    symptoms: [],
    causes: [],
    organicRemedy: [],
    chemicalTreatment: [],
    preventativeMeasures: [],
    sampleImage: base64Image,
    boundingBoxes: [],
    source: 'OPEN_WORLD_GUARD'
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
