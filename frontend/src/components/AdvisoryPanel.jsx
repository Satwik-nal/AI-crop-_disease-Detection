import React, { useState } from 'react';
import { 
  Leaf, 
  FlaskConical, 
  ShieldAlert, 
  Calculator, 
  Check, 
  AlertOctagon, 
  Droplets,
  Calendar,
  Sparkles
} from 'lucide-react';

export default function AdvisoryPanel({ diagnosis, t }) {
  const [activeTab, setActiveTab] = useState('organic');
  const [sprayerVolume, setSprayerVolume] = useState(15); // Standard 15L knapsack tank

  if (!diagnosis) return null;

  const chemicalDosePerLiter = diagnosis.dosages?.chemicalGramsPerLiter || 2.0;
  const totalChemicalRequired = (sprayerVolume * chemicalDosePerLiter).toFixed(1);

  return (
    <div id="advisory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Field Advisory & Cure Protocol
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-2">
            {t.navAdvisory}: {diagnosis.diseaseName}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Science-backed agricultural prescriptions calibrated for {diagnosis.crop}.
          </p>
        </div>

        {/* Tab Pills */}
        <div className="flex flex-wrap rounded-2xl bg-slate-100 p-1.5 border border-slate-200 gap-1">
          <button
            onClick={() => setActiveTab('organic')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'organic'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabOrganic}
          </button>
          <button
            onClick={() => setActiveTab('chemical')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'chemical'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabChemical}
          </button>
          <button
            onClick={() => setActiveTab('prevention')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'prevention'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabPrevention}
          </button>
          <button
            onClick={() => setActiveTab('calculator')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'calculator'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.tabDosageCalc}
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md">
        
        {/* Tab 1: Organic & Biological */}
        {activeTab === 'organic' && (
          <div className="space-y-6">
            <div className="flex items-center space-x-3 text-emerald-700 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-100">
              <Leaf className="w-6 h-6 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-bold">Eco-Friendly & Non-Toxic Remedies</h4>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Safe for pollinators, soil microbiome, and organic export certification.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {diagnosis.organicRemedy?.map((remedy, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start space-x-3.5 hover:border-emerald-200 transition-colors">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-800 leading-snug">
                      {remedy}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Spray Schedule Tip */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start space-x-2.5">
              <Calendar className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                <strong>Application Frequency:</strong> Repeat biological sprays every 5-7 days. Always apply early in the morning before strong sunlight breaks down bio-compounds.
              </span>
            </div>
          </div>
        )}

        {/* Tab 2: Chemical Treatments */}
        {activeTab === 'chemical' && (
          <div className="space-y-6">
            <div className="flex items-center space-x-3 text-red-700 bg-red-50/70 p-4 rounded-2xl border border-red-100">
              <FlaskConical className="w-6 h-6 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-bold">Targeted Chemical Control & Systemic Curatives</h4>
                <p className="text-xs text-red-800 mt-0.5">
                  Follow exact manufacturer dilution ratios to prevent resistance buildup and phytotoxicity.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {diagnosis.chemicalTreatment?.map((chem, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start space-x-3 hover:border-red-200 transition-colors">
                  <div className="w-7 h-7 rounded-lg bg-red-100 text-red-700 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <p className="text-sm font-semibold text-slate-800 leading-snug">
                    {chem}
                  </p>
                </div>
              ))}
            </div>

            {/* Safety Interval Alert */}
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start space-x-2.5">
              <AlertOctagon className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <div>
                <strong>Pre-Harvest Interval (PHI) Warning:</strong> Withhold crop harvest for at least {diagnosis.dosages?.safetyIntervalDays || 7} days after spraying to ensure chemical residues degrade below maximum residue limits (MRL). Always wear protective masks and goggles.
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Cultural & Preventative */}
        {activeTab === 'prevention' && (
          <div className="space-y-6">
            <div className="flex items-center space-x-3 text-blue-700 bg-blue-50/70 p-4 rounded-2xl border border-blue-100">
              <ShieldAlert className="w-6 h-6 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-bold">Field Sanitation & Preventive Agronomy</h4>
                <p className="text-xs text-blue-800 mt-0.5">
                  Cultural practices break disease propagation cycles and protect the next planting season.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {diagnosis.preventativeMeasures?.map((prev, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start space-x-3.5 hover:border-blue-200 transition-colors">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                    <Check className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-medium text-slate-800 leading-snug">
                    {prev}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Interactive Dosage Calculator */}
        {activeTab === 'calculator' && (
          <div className="space-y-6">
            <div className="flex items-center space-x-3 text-indigo-700 bg-indigo-50/70 p-4 rounded-2xl border border-indigo-100">
              <Calculator className="w-6 h-6 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-bold">{t.tabDosageCalc}</h4>
                <p className="text-xs text-indigo-800 mt-0.5">
                  Calibrate your knapsack or tractor sprayer tank to mix the exact required dose.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-slate-50 p-6 rounded-2xl border border-slate-200">
              
              {/* Slider Controls */}
              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-800">
                  {t.sprayerSizeLabel}: <span className="text-emerald-600 font-extrabold">{sprayerVolume} Liters</span>
                </label>
                
                <input
                  type="range"
                  min="2"
                  max="100"
                  step="1"
                  value={sprayerVolume}
                  onChange={(e) => setSprayerVolume(Number(e.target.value))}
                  className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />

                {/* Common Presets */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {[5, 10, 15, 20, 50, 100].map(vol => (
                    <button
                      key={vol}
                      onClick={() => setSprayerVolume(vol)}
                      className={`px-3 py-1 text-xs rounded-lg font-semibold border transition-colors ${
                        sprayerVolume === vol
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {vol} L
                    </button>
                  ))}
                </div>

                <p className="text-xs text-slate-500">
                  Recommended Formulation: <strong className="text-slate-800">{diagnosis.dosages?.recommendedChemical}</strong>
                </p>
              </div>

              {/* Calculated Result Card */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center space-y-2">
                <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                  {t.calculatedDose}
                </span>
                <div className="text-4xl font-extrabold text-emerald-600 tracking-tight">
                  {totalChemicalRequired} <span className="text-xl text-slate-500 font-medium">grams / ml</span>
                </div>
                <p className="text-xs text-slate-600 pt-1">
                  Dissolve in a small bucket of water first before pouring into full {sprayerVolume}L tank.
                </p>
                <div className="pt-2">
                  <span className="inline-flex items-center text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <Droplets className="w-3 h-3 mr-1 text-emerald-600" /> Ratio: {chemicalDosePerLiter}g per 1 Liter
                  </span>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
