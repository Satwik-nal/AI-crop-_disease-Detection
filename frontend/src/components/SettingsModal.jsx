import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  Cpu, 
  ShieldCheck, 
  Sliders, 
  Save
} from 'lucide-react';

export default function SettingsModal({ 
  isOpen, 
  onClose, 
  hasApiKey, 
  t 
}) {
  const [threshold, setThreshold] = useState(85);

  if (!isOpen) return null;

  const handleSave = () => {
    localStorage.setItem('agrivision_confidence_threshold', String(threshold));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-emerald-700 to-teal-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-white/10 border border-white/20">
              <Cpu className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg">{t.settingsTitle}</h3>
              <p className="text-xs text-emerald-200">Vision Model Configuration</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          
          {/* Protected API Status (Key Hidden) */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-start space-x-3">
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700 flex-shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center space-x-1.5">
                <span>AI Credentials Protected</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {hasApiKey
                  ? 'Live Multimodal Vision API is connected and hidden from client UI.'
                  : 'Backend GEMINI_API_KEY is missing. Only the browser zero-shot CLIP non-crop gate is active.'}
              </p>
            </div>
          </div>

          {/* Inference Mode Indicator */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Active Inference Engine:</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                hasApiKey
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}>
                {hasApiKey ? 'CLIP Gate + Gemini Vision' : 'CLIP Gate Only (API Key Needed)'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {hasApiKey
                ? 'In-browser CLIP blocks non-crop photos for $0; Gemini Vision identifies any crop and disease worldwide.'
                : 'Add GEMINI_API_KEY in backend/.env or Vercel Environment Variables to enable open-world diagnosis.'}
            </p>
          </div>

          {/* Confidence Filter Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="flex items-center">
                <Sliders className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Confidence Acceptance Threshold
              </span>
              <span className="text-emerald-600 font-mono">{threshold}%</span>
            </div>
            <input
              type="range"
              min="70"
              max="99"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <p className="text-[11px] text-slate-400">
              Filters predictions below this probability threshold to prevent false disease positives.
            </p>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center space-x-1.5 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{t.saveSettings}</span>
          </button>
        </div>

      </div>
    </div>
  );
}
