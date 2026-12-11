// In-browser Zero-Shot CLIP Crop Gate (@huggingface/transformers)
// Runs at $0 API cost to reject obvious non-crop photos before calling Gemini Vision AI.

const PLANT_LABELS = [
  'a close-up photo of a plant leaf, crop, or foliage',
  'a photo of a fruit, vegetable, or agricultural harvest',
  'a photo of a farm crop, seedling, or garden plant'
];

const NON_PLANT_LABELS = [
  'a photo of a person, human face, or portrait',
  'a photo of an indoor room, furniture, or everyday object',
  'a photo of a vehicle, building, street, or electronic device',
  'a photo of a pet or animal',
  'a screenshot, document, text page, or graphic'
];

const ALL_CANDIDATE_LABELS = [...PLANT_LABELS, ...NON_PLANT_LABELS];

let classifierPromise = null;

async function getClipClassifier() {
  if (typeof window === 'undefined') return null;
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      env.allowRemoteModels = true;
      return pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
        dtype: 'q8'
      });
    })().catch((err) => {
      classifierPromise = null;
      throw err;
    });
  }
  return classifierPromise;
}

/**
 * Optionally pre-warm the browser CLIP model in the background after an image is selected.
 */
export function prewarmCropGate() {
  if (typeof window === 'undefined') return;
  getClipClassifier().catch(() => {});
}

/**
 * Check whether an image looks like a plant/crop/produce or clearly a non-crop object.
 * Fails open (proceedToCloud: true) if the model is still downloading or offline,
 * so the backend Gemini Vision gate handles verification without stalling the user.
 */
export async function checkIsCropInBrowser(imageSrc, timeoutMs = 12000) {
  if (typeof window === 'undefined' || !imageSrc) {
    return { checked: false, isCropOrPlant: true, proceedToCloud: true };
  }

  try {
    const classifier = await Promise.race([
      getClipClassifier(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('CLIP gate load timeout')), timeoutMs))
    ]);

    if (!classifier) {
      return { checked: false, isCropOrPlant: true, proceedToCloud: true };
    }

    const results = await Promise.race([
      classifier(imageSrc, ALL_CANDIDATE_LABELS, {
        hypothesis_template: 'This is {}.'
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('CLIP inference timeout')), 8000))
    ]);

    if (!Array.isArray(results) || results.length === 0) {
      return { checked: false, isCropOrPlant: true, proceedToCloud: true };
    }

    let plantScore = 0;
    let nonPlantScore = 0;
    for (const item of results) {
      if (PLANT_LABELS.includes(item.label)) {
        plantScore += item.score;
      } else {
        nonPlantScore += item.score;
      }
    }

    const topResult = results[0];
    const isClearlyNonPlant =
      NON_PLANT_LABELS.includes(topResult.label) &&
      nonPlantScore >= 0.72 &&
      (nonPlantScore - plantScore) >= 0.44;

    return {
      checked: true,
      isCropOrPlant: !isClearlyNonPlant,
      proceedToCloud: !isClearlyNonPlant,
      plantScore: Number((plantScore * 100).toFixed(1)),
      nonPlantScore: Number((nonPlantScore * 100).toFixed(1)),
      topLabel: topResult.label,
      topConfidence: Number((topResult.score * 100).toFixed(1))
    };
  } catch (err) {
    console.warn('Browser CLIP gate skipped (falling back to backend Gemini gate):', err.message);
    return { checked: false, isCropOrPlant: true, proceedToCloud: true };
  }
}
