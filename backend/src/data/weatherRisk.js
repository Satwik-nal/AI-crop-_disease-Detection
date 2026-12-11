// Meteorological pathogen risk rules & Gemini Vision model configuration

export function calculateWeatherRisk(temperature, humidity, rainfall) {
  const risks = [];

  if (humidity >= 80 && temperature >= 14 && temperature <= 22) {
    risks.push({
      disease: 'Late Blight (Tomato, Potato & Solanaceous Crops)',
      risk: 'CRITICAL',
      color: 'red',
      advice: 'High risk of Phytophthora spore release. Apply preventive Cymoxanil + Mancozeb spray immediately.'
    });
  } else if (humidity >= 75 && temperature >= 15 && temperature <= 25) {
    risks.push({
      disease: 'Fungal Scab & Leaf Blight',
      risk: 'HIGH',
      color: 'amber',
      advice: 'Wet cool conditions favor foliar lesions. Inspect lower leaves and maintain canopy airflow.'
    });
  }

  if (temperature >= 24 && temperature <= 32 && humidity >= 70) {
    risks.push({
      disease: 'Early Blight, Leaf Spot & Bacterial Spot',
      risk: 'HIGH',
      color: 'amber',
      advice: 'Warm humid weather favors Alternaria, Cercospora, and Xanthomonas. Water at soil level only.'
    });
  }

  if (temperature >= 20 && temperature <= 28 && humidity < 65) {
    risks.push({
      disease: 'Powdery Mildew & Spider Mites',
      risk: 'ELEVATED',
      color: 'amber',
      advice: 'Warm dry days encourage powdery mildew and spider mites. Spray sulfur or cold-pressed Neem oil.'
    });
  }

  if (rainfall > 10 && humidity >= 85) {
    risks.push({
      disease: 'Anthracnose, Black Rot & Leaf Scorch',
      risk: 'HIGH',
      color: 'red',
      advice: 'Rain splash spreads overwintered spores rapidly. Apply protective Captan or Mancozeb after rain stops.'
    });
  }

  if (risks.length === 0) {
    risks.push({
      disease: 'General Foliar Pathogens',
      risk: 'LOW',
      color: 'green',
      advice: 'Current weather parameters are unfavorable for rapid pathogen escalation. Normal maintenance adequate.'
    });
  }

  return risks;
}

export const GEMINI_VISION_CONFIG = {
  provider: 'Google Gemini Vision AI',
  endpoint: '/api/diagnose',
  envVar: 'GEMINI_API_KEY',
  models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.7-flash', 'gemini-flash-lite-latest'],
  description: 'Open-world plant gate, crop identification, and pathology engine (no fixed training dataset)'
};
