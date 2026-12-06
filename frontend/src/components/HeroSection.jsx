import React from 'react';
import { 
  ScanLine, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  Globe2, 
  ArrowRight,
  TrendingUp,
  Leaf
} from 'lucide-react';

export default function HeroSection({ t, onScrollToScanner, onSelectPreset }) {
  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-slate-50 pt-8 pb-12 sm:pt-14 sm:pb-16 border-b border-emerald-100/50">
      
      {/* Decorative Background Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute top-10 left-1/4 w-80 h-80 bg-emerald-300 rounded-full blur-3xl mix-blend-multiply filter animate-pulse"></div>
        <div className="absolute top-16 right-1/4 w-80 h-80 bg-teal-300 rounded-full blur-3xl mix-blend-multiply filter"></div>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        


        {/* Main Title */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight max-w-4xl mx-auto leading-tight sm:leading-none">
          {t.heroHeading.split(',')[0]}
          {t.heroHeading.includes(',') && (
            <span className="block mt-2 bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              {t.heroHeading.split(',')[1]}
            </span>
          )}
        </h1>

        {/* Subtitle */}
        <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {t.heroSubheading}
        </p>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <button
            onClick={onScrollToScanner}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2.5 px-7 py-3.5 rounded-xl text-base font-semibold text-white bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 shadow-lg shadow-emerald-600/30 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <ScanLine className="w-5 h-5" />
            <span>{t.heroCta}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => onSelectPreset('tomato-late-blight')}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-xl text-base font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition-all hover:border-slate-300"
          >
            <Leaf className="w-5 h-5 text-emerald-600" />
            <span>{t.heroLiveDemo}</span>
          </button>
        </div>

        {/* Quick Stats Grid */}
        <div className="mt-12 sm:mt-16 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6 max-w-4xl mx-auto">
          
          <div className="bg-white/80 backdrop-blur rounded-2xl p-4 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-center w-10 h-10 mx-auto rounded-xl bg-blue-50 text-blue-600 mb-2">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">65+</div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">{t.statDiseases}</div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-2xl p-4 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-center w-10 h-10 mx-auto rounded-xl bg-amber-50 text-amber-600 mb-2">
              <Zap className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">&lt; 1.5s</div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">{t.statInstant}</div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-2xl p-4 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-center w-10 h-10 mx-auto rounded-xl bg-purple-50 text-purple-600 mb-2">
              <Globe2 className="w-5 h-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900">7+</div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">{t.statLanguages}</div>
          </div>

        </div>

      </div>
    </div>
  );
}
