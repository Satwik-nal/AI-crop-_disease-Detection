import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Volume2,
  Download,
  MessageSquare,
  Layers,
  ShieldCheck,
  CloudRain,
  Ban,
  UploadCloud
} from 'lucide-react';
import { generatePdfReport } from '../services/pdfReportGenerator';

export default function DiagnosisResult({
  diagnosis,
  t,
  currentLang,
  onAskAgronomist,
  onScrollToScanner
}) {
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);

  if (!diagnosis) return null;

  // Non-crop image rejection or unavailable API state
  if (diagnosis.isNotCrop || diagnosis.isServiceUnavailable) {
    const isOffline = Boolean(diagnosis.isServiceUnavailable);
    return (
      <div
        id="diagnosis-result"
        className={`rounded-3xl p-6 sm:p-8 border shadow-lg ${
          isOffline
            ? 'bg-slate-50 border-slate-300'
            : 'bg-amber-50/70 border-amber-300'
        }`}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          {diagnosis.sampleImage && (
            <img
              src={diagnosis.sampleImage}
              alt="Uploaded non-crop preview"
              className="w-full md:w-52 h-36 object-cover rounded-2xl border border-amber-200 flex-shrink-0"
            />
          )}

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                isOffline
                  ? 'bg-slate-200 text-slate-800'
                  : 'bg-amber-200/80 text-amber-900'
              }`}>
                <Ban className="w-3.5 h-3.5" />
                <span>{isOffline ? 'API Configuration Required' : 'Non-Crop Image Rejected'}</span>
              </span>
              <span className="text-xs text-slate-500 font-mono">
                Gate: {diagnosis.source || 'OPEN_WORLD_GUARD'}
              </span>
            </div>

            <h3 className="text-2xl font-extrabold text-slate-900">
              {diagnosis.diseaseName}
            </h3>

            <p className="text-sm text-slate-700 leading-relaxed">
              {diagnosis.description}
            </p>

            {Array.isArray(diagnosis.visibleObjects) && diagnosis.visibleObjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">Detected in photo:</span>
                {diagnosis.visibleObjects.map((obj, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-lg bg-white border border-amber-200 text-slate-700 font-medium"
                  >
                    {obj}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-1">
              <button
                onClick={onScrollToScanner}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Upload a Crop / Plant Photo</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isHealthy = diagnosis.isHealthy;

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
      ? `Good news! Your ${diagnosis.crop} specimen is healthy with no detected pathogens. Continue standard care.`
      : `Diagnosis alert: Your ${diagnosis.crop} plant has been diagnosed with ${diagnosis.diseaseName}. Pathogen type is ${diagnosis.pathogen}. Recommended primary treatment is ${diagnosis.chemicalTreatment?.[0] || 'fungicidal spray'}.`;

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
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
    <div id="diagnosis-result" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-lg relative overflow-hidden">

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
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                isHealthy
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-red-100 text-red-700'
              }`}>
                {isHealthy ? 'Healthy Plant' : `${diagnosis.severity} Severity`}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Engine: {diagnosis.source || 'Open-World Gemini Vision'}
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {diagnosis.diseaseName}
            </h3>

            <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
              <div className="inline-flex items-center space-x-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1 shadow-sm">
                <span className="text-xs font-bold text-emerald-800">Detected Crop:</span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {diagnosis.crop}
                </span>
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

      {/* Main Diagnosis Content Layout */}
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

            {showHeatmap && (
              <div className="absolute inset-0 bg-gradient-to-tr from-red-600/40 via-yellow-400/30 to-blue-500/20 mix-blend-color-burn pointer-events-none flex items-center justify-center">
                <span className="text-xs font-bold bg-black/70 text-yellow-300 px-3 py-1 rounded-full border border-yellow-400/40">
                  Thermal Attention Activation Map
                </span>
              </div>
            )}

            {diagnosis.boundingBoxes?.map((b, i) => (
              <div
                key={i}
                style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.width}%`, height: `${b.height}%` }}
                className="absolute border-2 border-red-500 bg-red-500/20 rounded pointer-events-none"
              />
            ))}
          </div>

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
                {diagnosis.idealWeatherConditions?.temperature || '20 - 28°C'} • {diagnosis.idealWeatherConditions?.humidity || '> 75%'}
              </p>
            </div>
          </div>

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
