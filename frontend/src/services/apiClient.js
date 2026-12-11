const API_BASE = import.meta.env?.VITE_API_BASE_URL || '/api';

async function apiRequest(path, options = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
      ...options
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const err = new Error(errBody.error || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBackendHealth() {
  return apiRequest('/health', { method: 'GET' }, 4000);
}

export async function diagnoseViaBackend({ imageBase64, presetId = null, selectedCrop = 'auto', fileName = '' }) {
  return apiRequest('/diagnose', {
    method: 'POST',
    body: JSON.stringify({ imageBase64, presetId, selectedCrop, fileName })
  }, 30000);
}

export async function chatViaBackend({ userQuery, cropContext, language = 'en' }) {
  return apiRequest('/chat', {
    method: 'POST',
    body: JSON.stringify({ userQuery, cropContext, language })
  }, 20000);
}

export async function fetchScanHistory(limit = 20) {
  return apiRequest(`/history?limit=${limit}`, { method: 'GET' }, 5000);
}

export async function saveScanToBackend(record) {
  return apiRequest('/history', {
    method: 'POST',
    body: JSON.stringify(record)
  }, 5000);
}

export async function clearBackendHistory() {
  return apiRequest('/history', { method: 'DELETE' }, 5000);
}

export async function fetchAgenciesFromBackend(params = '') {
  const opts = typeof params === 'string' ? { medicine: params } : (params || {});
  const qs = new URLSearchParams();
  if (opts.medicine) qs.set('medicine', opts.medicine);
  if (Number.isFinite(opts.lat) && Number.isFinite(opts.lng)) {
    qs.set('lat', String(opts.lat));
    qs.set('lng', String(opts.lng));
  } else if (opts.useIpFallback) {
    qs.set('useIpFallback', '1');
  }
  if (opts.radiusKm) qs.set('radiusKm', String(opts.radiusKm));
  const query = qs.toString();
  return apiRequest(`/agencies${query ? `?${query}` : ''}`, { method: 'GET' }, 18000);
}

export async function savePrescriptionToBackend(payload) {
  return apiRequest('/prescriptions', {
    method: 'POST',
    body: JSON.stringify(payload)
  }, 5000);
}

export async function fetchLiveWeatherFromBackend({ lat, lng, useIpFallback = false } = {}) {
  const qs = new URLSearchParams();
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    qs.set('lat', String(lat));
    qs.set('lng', String(lng));
  } else if (useIpFallback) {
    qs.set('useIpFallback', '1');
  }
  const query = qs.toString();
  return apiRequest(`/weather-risk${query ? `?${query}` : ''}`, { method: 'GET' }, 12000);
}
