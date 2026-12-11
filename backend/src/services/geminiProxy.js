import { GEMINI_VISION_CONFIG } from '../data/weatherRisk.js';

const GEMINI_MODELS = GEMINI_VISION_CONFIG?.models || ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.7-flash', 'gemini-flash-lite-latest'];

export function isGeminiConfigured() {
  return Boolean((process.env.GEMINI_API_KEY || '').trim().length > 15);
}

async function resolveImageInlineData(imageSrc) {
  if (imageSrc.startsWith('data:')) {
    const match = imageSrc.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1] || 'image/jpeg', data: match[2] };
    }
  }
  const res = await fetch(imageSrc);
  if (!res.ok) {
    throw new Error(`Unable to fetch image URL (${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const contentType = res.headers.get('content-type') || 'image/jpeg';
  return {
    mimeType: contentType.split(';')[0],
    data: Buffer.from(arrayBuffer).toString('base64')
  };
}

async function callGemini(body) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (apiKey.length <= 15) {
    throw new Error('GEMINI_API_KEY is not configured on backend');
  }

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );

      if (response.ok) {
        const data = await response.json();
        const parts = data.candidates?.[0]?.content?.parts || [];
        const textPart = parts.find(p => typeof p?.text === 'string' && !p.thought) || parts.find(p => typeof p?.text === 'string');
        const text = textPart?.text;
        if (text) return { text, model };
      } else {
        const errBody = await response.text();
        lastError = `${model} (${response.status}): ${errBody}`;
        console.warn('Backend Gemini warning:', lastError);
      }
    } catch (err) {
      lastError = err.message;
      console.warn(`Backend Gemini ${model} error:`, err.message);
    }
  }
  throw new Error(lastError || 'Gemini API request failed');
}

export async function diagnoseWithGemini({ imageBase64, selectedCrop = 'auto' }) {
  const { mimeType, data } = await resolveImageInlineData(imageBase64);

  const cropHintLine = selectedCrop && selectedCrop !== 'auto'
    ? `User optional crop hint: "${selectedCrop}" (verify visually; if the photo is NOT a plant/crop at all, still set "isCropOrPlant": false, and if it shows a different plant/crop, report the true visual plant).`
    : 'Automatically identify the exact crop, plant, fruit, vegetable, or herb purely from the visual image without restricting to any preset list.';

  const prompt = `
You are a strict, world-class plant pathologist and agricultural AI.

STEP 1 — PLANT / CROP VERIFICATION GATE:
First examine what is actually visible in the image and list the main objects in "visibleObjects".
Determine whether this photo genuinely shows a plant, crop, leaf, stem, root, seed, flower, fruit, or vegetable.
If the image shows anything else (for example: a person/face, animal, car/vehicle, building, indoor room/furniture, electronics, screenshot, document/text, random household object, or unrecognizable image), you MUST:
- Set "isCropOrPlant": false
- Set "rejectionReason": a clear 1-sentence explanation of what the image shows instead of a crop/plant
- Do NOT guess or invent a crop name or disease.

STEP 2 — OPEN-WORLD CROP & PATHOLOGY DIAGNOSIS (ONLY IF "isCropOrPlant": true):
${cropHintLine}
Do NOT limit yourself to any fixed training dataset—identify ANY plant, crop, fruit, vegetable, spice, tree, or garden species worldwide.
Diagnose whether it is HEALTHY or affected by any disease, fungal/bacterial/viral infection, pest damage, rot, mold, or nutrient deficiency, and provide practical organic + chemical remedies and dosages.

Respond ONLY with raw JSON matching this exact schema:
{
  "isCropOrPlant": true,
  "visibleObjects": ["object 1", "object 2"],
  "rejectionReason": null,
  "id": "gemini-open-world-diagnosis",
  "crop": "Exact name of the crop, plant, fruit, or vegetable (or 'Not a Crop' if isCropOrPlant is false)",
  "category": "Fruit / Vegetable / Field Crop / Herb / Ornamental / Plant",
  "diseaseName": "Accurate disease/pest/deficiency name or 'Healthy Specimen (No Disease Detected)'",
  "pathogen": "Scientific pathogen/pest/deficiency name or 'None'",
  "pathogenType": "Fungal / Bacterial / Viral / Insect / Nutritional / Abiotic / Healthy Flora",
  "severity": "Mild / Moderate / Severe / None",
  "confidence": 94.0,
  "isHealthy": false,
  "description": "2-sentence summary identifying the plant/crop and visual pathology observed",
  "symptoms": ["Symptom 1", "Symptom 2", "Symptom 3"],
  "causes": ["Cause 1", "Cause 2"],
  "organicRemedy": ["Organic remedy 1 with dosage", "Organic remedy 2 with dosage"],
  "chemicalTreatment": ["Chemical spray 1 with dosage", "Chemical spray 2 with dosage"],
  "preventativeMeasures": ["Prevention step 1", "Prevention step 2"],
  "dosages": {
    "sprayerVolumeLiters": 15,
    "chemicalGramsPerLiter": 2.0,
    "recommendedChemical": "Recommended curative or bio-agent",
    "safetyIntervalDays": 7
  },
  "recoveryPeriod": "10 - 14 Days",
  "idealWeatherConditions": { "temperature": "20 - 28°C", "humidity": "> 80%", "riskLevel": "HIGH" },
  "boundingBoxes": [{ "x": 28, "y": 28, "width": 42, "height": 36, "label": "Detected Region" }]
}`;

  const { text, model } = await callGemini({
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data } }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  });

  const cleanedJson = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');

  const parsed = JSON.parse(cleanedJson);

  if (parsed.isCropOrPlant === false) {
    const detectedSummary = Array.isArray(parsed.visibleObjects) && parsed.visibleObjects.length > 0
      ? `Detected instead: ${parsed.visibleObjects.join(', ')}.`
      : '';
    return {
      id: 'not-a-crop',
      isNotCrop: true,
      crop: 'Not a Crop',
      diseaseName: 'No Crop or Plant Detected',
      pathogen: 'None',
      pathogenType: 'Non-Plant Image',
      severity: 'None',
      confidence: 0,
      isHealthy: false,
      visibleObjects: parsed.visibleObjects || [],
      description: parsed.rejectionReason || `This photo does not appear to contain a crop, leaf, fruit, or vegetable. ${detectedSummary}`.trim(),
      symptoms: [],
      causes: [],
      organicRemedy: [],
      chemicalTreatment: [],
      preventativeMeasures: [],
      sampleImage: imageBase64,
      boundingBoxes: [],
      source: `GEMINI_VISION_GATE (${model})`
    };
  }

  return {
    ...parsed,
    isNotCrop: false,
    sampleImage: imageBase64,
    boundingBoxes: parsed.isHealthy ? [] : (parsed.boundingBoxes || []),
    source: `GEMINI_VISION_LIVE (${model})`
  };
}

export async function chatWithGemini({ userQuery, cropContext, language = 'en' }) {
  const systemInstruction = `You are "Dr. Kisan", a friendly, deeply knowledgeable senior agricultural scientist and agronomist advising farmers.
Current diagnosis context:
- Crop: ${cropContext?.crop || 'Crop'}
- Diagnosed Condition: ${cropContext?.diseaseName || 'None'}
- Pathogen: ${cropContext?.pathogen || 'N/A'}
Answer clearly in bullet points with practical farmer-friendly steps, safety tips, organic remedies, and chemical dosages.
Respond in language code: ${language}.`;

  const { text, model } = await callGemini({
    contents: [{ parts: [{ text: `${systemInstruction}\n\nFarmer question: ${userQuery}` }] }]
  });

  return { reply: text, source: model };
}
