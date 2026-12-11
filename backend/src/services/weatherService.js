import { fetchApproximateLocationFromIp, reverseGeocodeLocation } from './nearbyAgencies.js';

function pickCurrentRainProbability(currentTime, hourlyTimes = [], hourlyProbs = []) {
  if (!Array.isArray(hourlyProbs) || hourlyProbs.length === 0) return 0;
  if (currentTime && Array.isArray(hourlyTimes)) {
    const hourPrefix = String(currentTime).slice(0, 13);
    const idx = hourlyTimes.findIndex(t => String(t).startsWith(hourPrefix));
    if (idx >= 0 && Number.isFinite(Number(hourlyProbs[idx]))) {
      return Math.round(Number(hourlyProbs[idx]));
    }
  }
  const firstValid = hourlyProbs.find(v => Number.isFinite(Number(v)));
  return firstValid !== undefined ? Math.round(Number(firstValid)) : 0;
}

/**
 * Fetch real-time weather conditions for a GPS coordinate (or IP fallback) via Open-Meteo (free, no API key).
 */
export async function fetchLiveWeather({ lat, lng, useIpFallback = false } = {}) {
  let resolvedLat = Number(lat);
  let resolvedLng = Number(lng);
  let hasCoords = Number.isFinite(resolvedLat) && Number.isFinite(resolvedLng);
  let locationLabel = null;
  let source = 'LIVE_GPS_OPEN_METEO';

  if (!hasCoords && useIpFallback) {
    const ipLoc = await fetchApproximateLocationFromIp();
    if (ipLoc) {
      resolvedLat = ipLoc.lat;
      resolvedLng = ipLoc.lng;
      hasCoords = true;
      locationLabel = ipLoc.label ? `${ipLoc.label} (IP Location)` : 'Detected City (IP Location)';
      source = 'LIVE_IP_OPEN_METEO';
    }
  }

  if (!hasCoords) {
    throw new Error('Valid GPS coordinates (lat, lng) are required for live weather');
  }

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(resolvedLat)}` +
    `&longitude=${encodeURIComponent(resolvedLng)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code` +
    `&hourly=precipitation_probability&forecast_days=1&timezone=auto`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const [weatherRes, areaName] = await Promise.all([
      fetch(weatherUrl, { signal: controller.signal }),
      locationLabel ? Promise.resolve(locationLabel) : reverseGeocodeLocation(resolvedLat, resolvedLng)
    ]);

    if (!weatherRes.ok) {
      throw new Error(`Open-Meteo HTTP ${weatherRes.status}`);
    }

    const data = await weatherRes.json();
    const current = data.current || {};
    const hourly = data.hourly || {};

    const temperature = Number.isFinite(Number(current.temperature_2m))
      ? Math.round(Number(current.temperature_2m))
      : 24;
    const humidity = Number.isFinite(Number(current.relative_humidity_2m))
      ? Math.round(Number(current.relative_humidity_2m))
      : 70;
    const windSpeed = Number.isFinite(Number(current.wind_speed_10m))
      ? Math.round(Number(current.wind_speed_10m))
      : 8;
    const rainfallMm = Number.isFinite(Number(current.precipitation))
      ? Number(current.precipitation)
      : 0;
    const rainfallProb = pickCurrentRainProbability(
      current.time,
      hourly.time,
      hourly.precipitation_probability
    );

    return {
      source,
      coords: { lat: resolvedLat, lng: resolvedLng },
      locationLabel: areaName || `${resolvedLat.toFixed(2)}, ${resolvedLng.toFixed(2)}`,
      temperature,
      humidity,
      windSpeed,
      rainfallProb,
      rainfallMm,
      observedAt: current.time || new Date().toISOString()
    };
  } finally {
    clearTimeout(timer);
  }
}
