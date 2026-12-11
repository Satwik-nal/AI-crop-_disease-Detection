import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudRain,
  Thermometer,
  Droplets,
  Wind,
  AlertTriangle,
  ShieldCheck,
  MapPin,
  Sliders,
  LocateFixed,
  RefreshCw
} from 'lucide-react';
import { calculateWeatherRisk } from '@backend-data/weatherRisk';
import { fetchLiveWeatherFromBackend } from '../services/apiClient';

export default function WeatherRiskAdvisory({ t }) {
  const [location, setLocation] = useState('Detecting your GPS weather...');
  const [weatherMode, setWeatherMode] = useState('loading'); // 'loading' | 'gps' | 'ip' | 'preset' | 'simulated'
  const [temperature, setTemperature] = useState(24);
  const [humidity, setHumidity] = useState(70);
  const [rainfallProb, setRainfallProb] = useState(15);
  const [windSpeed, setWindSpeed] = useState(8);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const locations = [
    { name: 'Punjab Agricultural Belt (Ludhiana)', temp: 21, hum: 86, rain: 70, wind: 6 },
    { name: 'Maharashtra Nashik Belt', temp: 28, hum: 58, rain: 20, wind: 12 },
    { name: 'Uttar Pradesh Gangetic Plain', temp: 19, hum: 89, rain: 60, wind: 5 },
    { name: 'Andhra Pradesh Coastal Paddy Zone', temp: 29, hum: 92, rain: 80, wind: 15 },
    { name: 'Himachal Apple Orchard Valley', temp: 16, hum: 82, rain: 50, wind: 8 },
    { name: 'California Central Valley', temp: 26, hum: 42, rain: 5, wind: 10 }
  ];

  const loadLiveWeather = useCallback(async ({ lat, lng, useIpFallback = false } = {}) => {
    setIsLoadingWeather(true);
    setWeatherError(null);
    try {
      const data = await fetchLiveWeatherFromBackend({ lat, lng, useIpFallback });
      if (data && typeof data.temperature === 'number') {
        setTemperature(data.temperature);
        setHumidity(data.humidity);
        setRainfallProb(data.rainfallProb ?? 0);
        setWindSpeed(data.windSpeed ?? 0);
        setLocation(data.locationLabel || 'Your Live Location');
        setWeatherMode(data.source === 'LIVE_IP_OPEN_METEO' ? 'ip' : 'gps');
      }
    } catch (err) {
      setWeatherError('Could not fetch live weather right now. Showing local reference values.');
      if (weatherMode === 'loading') {
        setLocation('Punjab Agricultural Belt (Ludhiana)');
        setWeatherMode('preset');
      }
    } finally {
      setIsLoadingWeather(false);
    }
  }, [weatherMode]);

  const requestGpsWeather = useCallback(() => {
    setWeatherError(null);
    setIsLoadingWeather(true);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocation('Detecting city weather via IP...');
      loadLiveWeather({ useIpFallback: true });
      return;
    }

    setLocation('Locating your farm via GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadLiveWeather({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
      },
      () => {
        setLocation('GPS blocked — detecting city weather via IP...');
        loadLiveWeather({ useIpFallback: true });
      },
      { timeout: 6500, enableHighAccuracy: true }
    );
  }, [loadLiveWeather]);

  useEffect(() => {
    requestGpsWeather();
    // Run once on mount to load real-time user GPS weather
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLocationChange = (locName) => {
    if (locName === '__live__') {
      requestGpsWeather();
      return;
    }
    setLocation(locName);
    setWeatherMode('preset');
    setWeatherError(null);
    const found = locations.find(l => l.name === locName);
    if (found) {
      setTemperature(found.temp);
      setHumidity(found.hum);
      setRainfallProb(found.rain);
      setWindSpeed(found.wind);
    }
  };

  const handleSliderChange = (setter) => (e) => {
    setter(Number(e.target.value));
    setWeatherMode('simulated');
  };

  const risks = calculateWeatherRisk(temperature, humidity, rainfallProb);
  const isLiveLocation = weatherMode === 'gps' || weatherMode === 'ip';

  return (
    <div id="weather" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* Title & Live GPS Weather Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
              Meteorological Pathogen Warning System
            </span>
            {isLiveLocation && (
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                {weatherMode === 'gps' ? '● Live GPS Weather' : '● Live IP Weather'}
              </span>
            )}
            {weatherMode === 'simulated' && (
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                Simulated Microclimate
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-2">
            {t.weatherTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            {t.weatherDesc}
          </p>
        </div>

        {/* Live GPS Button + Location Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={requestGpsWeather}
            disabled={isLoadingWeather}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all disabled:opacity-60"
            title="Fetch real-time weather using your GPS location"
          >
            {isLoadingWeather ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span>{isLoadingWeather ? 'Fetching GPS...' : 'Use Live GPS'}</span>
          </button>

          <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm">
            <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <select
              value={locations.some(l => l.name === location) ? location : '__live__'}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="text-xs sm:text-sm font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer max-w-[230px] truncate"
            >
              {!locations.some(l => l.name === location) && (
                <option value="__live__">{location}</option>
              )}
              {locations.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {weatherError && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {weatherError}
        </div>
      )}

      {/* Weather Metric Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">

        {/* Temperature */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
            <Thermometer className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">{t.temp}</span>
            <div className="text-2xl font-extrabold text-slate-900">{temperature}°C</div>
            <span className="text-[11px] text-slate-400">Optimal Range: 20-28°C</span>
          </div>
        </div>

        {/* Humidity */}
        <div className={`p-5 rounded-2xl border shadow-sm flex items-center space-x-4 ${
          humidity >= 80 ? 'bg-red-50/50 border-red-200' : 'bg-white border-slate-200'
        }`}>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
            humidity >= 80 ? 'bg-red-100 text-red-600' : 'bg-blue-50 text-blue-600'
          }`}>
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">{t.humidity}</span>
            <div className="text-2xl font-extrabold text-slate-900">{humidity}%</div>
            <span className={`text-[11px] font-semibold ${humidity >= 80 ? 'text-red-600' : 'text-slate-400'}`}>
              {humidity >= 80 ? '⚠️ High Spore Risk' : 'Normal Moisture'}
            </span>
          </div>
        </div>

        {/* Rain Risk */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
            <CloudRain className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">{t.rainRisk}</span>
            <div className="text-2xl font-extrabold text-slate-900">{rainfallProb}%</div>
            <span className="text-[11px] text-slate-400">Precipitation Chance</span>
          </div>
        </div>

        {/* Wind Speed */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0">
            <Wind className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">{t.wind}</span>
            <div className="text-2xl font-extrabold text-slate-900">{windSpeed} km/h</div>
            <span className={`text-[11px] font-medium ${windSpeed <= 12 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {windSpeed <= 12 ? 'Safe for Spraying (≤12km/h)' : 'Windy — Delay Spraying'}
            </span>
          </div>
        </div>

      </div>

      {/* Interactive Microclimate Simulator Toggle */}
      <div className="mb-6">
        <button
          onClick={() => setIsSimulating(!isSimulating)}
          className="text-xs font-semibold text-slate-600 hover:text-emerald-700 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{isSimulating ? 'Hide Simulation Sliders' : 'Simulate Microclimate Conditions'}</span>
        </button>

        {isSimulating && (
          <div className="mt-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fadeIn">
            <div>
              <label className="text-xs font-bold text-slate-700">Temperature: {temperature}°C</label>
              <input
                type="range" min="10" max="45" value={temperature}
                onChange={handleSliderChange(setTemperature)}
                className="w-full accent-emerald-600 mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Humidity: {humidity}%</label>
              <input
                type="range" min="20" max="100" value={humidity}
                onChange={handleSliderChange(setHumidity)}
                className="w-full accent-blue-600 mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Rain Probability: {rainfallProb}%</label>
              <input
                type="range" min="0" max="100" value={rainfallProb}
                onChange={handleSliderChange(setRainfallProb)}
                className="w-full accent-indigo-600 mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Wind Speed: {windSpeed} km/h</label>
              <input
                type="range" min="0" max="40" value={windSpeed}
                onChange={handleSliderChange(setWindSpeed)}
                className="w-full accent-teal-600 mt-1"
              />
            </div>
          </div>
        )}
      </div>

      {/* Active Disease Threat Alerts Generated by Weather Matrix */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          Current Meteorological Disease Outbreak Predictions
        </h4>

        {risks.map((r, i) => (
          <div
            key={i}
            className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              r.risk === 'CRITICAL'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : r.risk === 'HIGH'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-start space-x-3.5">
              <div className={`p-2 rounded-xl flex-shrink-0 ${
                r.risk === 'CRITICAL'
                  ? 'bg-rose-200 text-rose-800'
                  : r.risk === 'HIGH'
                  ? 'bg-amber-200 text-amber-800'
                  : 'bg-emerald-200 text-emerald-800'
              }`}>
                {r.risk === 'LOW' ? <ShieldCheck className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-sm sm:text-base">{r.disease}</span>
                  <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                    r.risk === 'CRITICAL'
                      ? 'bg-rose-600 text-white'
                      : r.risk === 'HIGH'
                      ? 'bg-amber-600 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}>
                    {r.risk} RISK
                  </span>
                </div>
                <p className="text-xs sm:text-sm mt-1 opacity-90 leading-relaxed">
                  {r.advice}
                </p>
              </div>
            </div>

            <div className="text-right sm:flex-shrink-0">
              <span className="text-[11px] font-semibold opacity-75">
                Target Action: {r.risk === 'LOW' ? 'Standard Monitoring' : 'Immediate Prophylactic Spray'}
              </span>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}
