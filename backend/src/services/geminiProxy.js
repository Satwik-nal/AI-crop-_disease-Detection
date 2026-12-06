import { CROP_DISEASES, EXTENDED_DATASET_API } from '../data/cropDiseases.js';

const GEMINI_MODELS = EXTENDED_DATASET_API?.models || ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
const DATASET_CLASS_LIST = CROP_DISEASES.map(d => `${d.crop}: ${d.diseaseName}`).join('; ');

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
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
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
    ? `User optional crop hint: "${selectedCrop}" (verify visually and correct if the photo clearly shows a different plant/fruit/vegetable).`
    : 'Identify the exact crop, fruit, vegetable, or plant directly from the visual image.';

  const prompt = `
You are a world-class plant pathologist and agricultural AI.
${cropHintLine}
Analyze this photo carefully—it may be ANY fruit, vegetable, crop, leaf, stem, or horticultural produce worldwide.
Reference dataset classes (prefer matching these exact crop & disease names when the visual pathology matches): ${DATASET_CLASS_LIST}.
Diagnose whether it is HEALTHY or affected by any disease, pest, rot, mold, or nutrient deficiency, and give practical organic + chemical treatments and dosages.
Respond ONLY with raw JSON matching this exact schema:
{
  "id": "gemini-live-diagnosis",
  "crop": "Exact name of the fruit, vegetable, or crop",
  "diseaseName": "Accurate disease name or 'Healthy Specimen (No Disease Detected)'",
  "pathogen": "Scientific pathogen name or 'None'",
  "pathogenType": "Fungal / Bacterial / Viral / Insect / Nutritional / Healthy Flora",
  "severity": "Mild / Moderate / Severe / None",
  "confidence": 96.5,
  "isHealthy": false,
  "description": "2-sentence summary identifying the crop/produce and visual pathology observed",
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
  return {
    ...parsed,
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
