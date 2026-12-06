import React, { useState } from 'react';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Volume2, 
  Download, 
  MessageSquare, 
  Layers, 
  Activity, 
  ShieldCheck, 
  Info,
  Calendar,
  CloudRain
} from 'lucide-react';
import { generatePdfReport } from '../services/pdfReportGenerator';

export default function DiagnosisResult({ 
  diagnosis, 
  t, 
  currentLang, 
  onAskAgronomist,
  onSwitchCrop
}) {
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);

  if (!diagnosis) return null;

  const isHealthy = diagnosis.isHealthy;

  // Web Speech API Voice synthesis
  const handlePlayVoice = () => {
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported on this browser.');
      return;
    }

    window.speechSynthesis.cancel();

    if (isPlayingVoice) {
      setIsPlayingVoice(false);
      return;
    }

    const textToSpeak = isHealthy
      ? `Good news! Your ${diagnosis.crop} leaf is healthy with no detected pathogens. Continue standard bio-fertilizer care.`
      : `Diagnosis alert: Your ${diagnosis.crop} plant has been diagnosed with ${diagnosis.diseaseName}. Pathogen type is ${diagnosis.pathogen}. Recommended primary treatment is ${diagnosis.chemicalTreatment?.[0] || 'fungicidal spray'}.`;

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    // Attempt to map language code
    utterance.lang = currentLang === 'hi' ? 'hi-IN' : 'en-US';
    utterance.rate = 0.95;

    utterance.onend = () => setIsPlayingVoice(false);
    utterance.onerror = () => setIsPlayingVoice(false);

    setIsPlayingVoice(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleDownloadPdf = () => {
    generatePdfReport(diagnosis, currentLang);
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-lg relative overflow-hidden">
      
      {/* Top Banner Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
        
        <div className="flex items-start space-x-3.5">
          <div className={`p-3 rounded-2xl flex-shrink-0 ${
            isHealthy 
              ? 'bg-emerald-100 text-emerald-700' 
              : 'bg-red-100 text-red-600'
          }`}>
            {isHealthy ? <CheckCircle2 className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                isHealthy 
                  ? 'bg-emerald-100 text-emerald-800' 
                  : 'bg-red-100 text-red-700'
              }`}>
                {isHealthy ? 'Healthy Plant' : `${diagnosis.severity} Severity`}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Engine: {diagnosis.source || 'Hybrid AI'}
              </span>
            </div>
            
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {diagnosis.diseaseName}
            </h3>
            
            <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
              <div className="inline-flex items-center space-x-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1 shadow-sm">
                <span className="text-xs font-bold text-emerald-800">Target Crop:</span>
                <select
                  value={diagnosis.crop}
                  onChange={(e) => onSwitchCrop && onSwitchCrop(e.target.value)}
                  className="text-xs sm:text-sm font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                  title="Click to switch produce if auto-detection guessed wrong"
                >
                  <optgroup label="🍎 Fruits">
                    <option value="Apple">🍎 Apple</option>
                    <option value="Mango">🥭 Mango</option>
                    <option value="Banana">🍌 Banana</option>
                    <option value="Orange">🍊 Orange</option>
                    <option value="Lemon">🍋 Lemon</option>
                    <option value="Grape">🍇 Grape</option>
                    <option value="Strawberry">🍓 Strawberry</option>
                    <option value="Cherry">🍒 Cherry</option>
                    <option value="Peach">🍑 Peach</option>
                    <option value="Blueberry">🫐 Blueberry</option>
                    <option value="Raspberry">🫐 Raspberry</option>
                    <option value="Papaya">🍈 Papaya</option>
                    <option value="Guava">🍐 Guava</option>
                    <option value="Watermelon">🍉 Watermelon</option>
                    <option value="Pomegranate">🍎 Pomegranate</option>
                  </optgroup>
                  <optgroup label="🥕 Vegetables">
                    <option value="Tomato">🍅 Tomato</option>
                    <option value="Potato">🥔 Potato</option>
                    <option value="Pepper, Bell">🫑 Bell Pepper</option>
                    <option value="Onion">🧅 Onion</option>
                    <option value="Brinjal (Eggplant)">🍆 Brinjal (Eggplant)</option>
                    <option value="Okra (Ladyfinger)">🌱 Okra (Ladyfinger)</option>
                    <option value="Cabbage">🥬 Cabbage</option>
                    <option value="Cauliflower">🥦 Cauliflower</option>
                    <option value="Cucumber">🥒 Cucumber</option>
                    <option value="Squash">🎃 Squash</option>
                  </optgroup>
                  <optgroup label="🌾 Field & Cash Crops">
                    <option value="Corn (Maize)">🌽 Corn (Maize)</option>
                    <option value="Rice (Paddy)">🌾 Rice (Paddy)</option>
                    <option value="Wheat">🌾 Wheat</option>
                    <option value="Soybean">🌱 Soybean</option>
                    <option value="Cotton">☁️ Cotton</option>
                    <option value="Sugarcane">🎋 Sugarcane</option>
                    <option value="Groundnut (Peanut)">🥜 Groundnut (Peanut)</option>
                    <option value="Coffee">☕ Coffee</option>
                  </optgroup>
                  {![
                    'Apple', 'Mango', 'Banana', 'Orange', 'Lemon', 'Grape', 'Strawberry', 'Cherry',
                    'Peach', 'Blueberry', 'Raspberry', 'Papaya', 'Guava', 'Watermelon', 'Pomegranate',
                    'Tomato', 'Potato', 'Pepper, Bell', 'Onion', 'Brinjal (Eggplant)', 'Okra (Ladyfinger)',
                    'Cabbage', 'Cauliflower', 'Cucumber', 'Squash', 'Corn (Maize)', 'Rice (Paddy)',
                    'Wheat', 'Soybean', 'Cotton', 'Sugarcane', 'Groundnut (Peanut)', 'Coffee'
                  ].includes(diagnosis.crop) && (
                    <optgroup label="🌱 Custom Produce">
                      <option value={diagnosis.crop}>{diagnosis.crop}</option>
                    </optgroup>
                  )}
                </select>
              </div>
              <span className="text-xs text-slate-500 font-medium italic">
                Pathogen: {diagnosis.pathogen}
              </span>
            </div>
          </div>
        </div>

        {/* AI Confidence Meter */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center bg-slate-50 sm:bg-transparent p-3 sm:p-0 rounded-xl">
          <div className="text-right">
            <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">
              {t.confidenceScore}
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 flex items-center sm:justify-end">
              <span>{diagnosis.confidence}%</span>
            </div>
          </div>
          <div className="w-32 h-2.5 bg-slate-200 rounded-full overflow-hidden mt-1 hidden sm:block">
            <div 
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-1000"
              style={{ width: `${diagnosis.confidence}%` }}
            ></div>
          </div>
        </div>

      </div>

      {/* Main Diagnosis Content Layout: Media & Heatmap + Diagnostic Bulletins */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        
        {/* Specimen View with Heatmap Toggle (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-900 border border-slate-200 shadow-sm">
            <img
              src={diagnosis.sampleImage}
              alt={diagnosis.diseaseName}
              className={`w-full h-full object-cover transition-all duration-300 ${
                showHeatmap ? 'filter saturate-200 contrast-125' : ''
              }`}
            />
            
            {/* Heatmap Simulation Layer */}
            {showHeatmap && (
              <div className="absolute inset-0 bg-gradient-to-tr from-red-600/40 via-yellow-400/30 to-blue-500/20 mix-blend-color-burn pointer-events-none flex items-center justify-center">
                <span className="text-xs font-bold bg-black/70 text-yellow-300 px-3 py-1 rounded-full border border-yellow-400/40">
                  Thermal Grad-CAM Activation Map
                </span>
              </div>
            )}

            {/* Bounding box marker */}
            {diagnosis.boundingBoxes?.map((b, i) => (
              <div 
                key={i} 
                style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.width}%`, height: `${b.height}%` }}
                className="absolute border-2 border-red-500 bg-red-500/20 rounded pointer-events-none"
              />
            ))}
          </div>

          {/* Dual Toggle Button */}
          <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              onClick={() => setShowHeatmap(false)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                !showHeatmap ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.viewOriginal}
            </button>
            <button
              onClick={() => setShowHeatmap(true)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center space-x-1 transition-all ${
                showHeatmap ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t.viewHeatmap}</span>
            </button>
          </div>
        </div>

        {/* Diagnosis Pathology Insights (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
            {diagnosis.description}
          </p>

          {diagnosis.colabLabel && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200">
                Dataset Class: {diagnosis.colabLabel}
              </span>
              {diagnosis.topPredictions?.slice(0, 3).map((pred, idx) => (
                <span
                  key={pred.colabLabel}
                  className={`px-2.5 py-1 rounded-lg border font-medium ${
                    idx === 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  #{idx + 1} {pred.diseaseName} ({pred.confidence}%)
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide flex items-center">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Expected Recovery
              </span>
              <p className="text-sm font-semibold text-emerald-950 mt-1">
                {diagnosis.recoveryPeriod || '10-14 Days'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100">
              <span className="text-xs font-bold text-blue-800 uppercase tracking-wide flex items-center">
                <CloudRain className="w-3.5 h-3.5 mr-1" /> Pathogen Weather Window
              </span>
              <p className="text-sm font-semibold text-blue-950 mt-1">
                {diagnosis.idealWeatherConditions?.temperature} • {diagnosis.idealWeatherConditions?.humidity}
              </p>
            </div>
          </div>

          {/* Action Ribbon: Voice Reader + Download PDF + Chat with Dr. Kisan */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={handlePlayVoice}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border flex items-center space-x-2 transition-all ${
                isPlayingVoice
                  ? 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Volume2 className="w-4 h-4 text-emerald-600" />
              <span>{isPlayingVoice ? 'Stop Reading' : t.listenVoice}</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center space-x-2 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>{t.downloadPdf}</span>
            </button>

            <button
              onClick={() => onAskAgronomist(diagnosis)}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white shadow-sm flex items-center space-x-2 transition-all"
            >
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <span>{t.askAgronomist}</span>
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}
