import React from 'react';
import { 
  X, 
  FileText, 
  CheckCircle2, 
  Share2, 
  Printer, 
  AlertCircle, 
  Phone, 
  Store, 
  ShieldCheck,
  Droplets,
  Calendar
} from 'lucide-react';

export default function PrescriptionSlipModal({ 
  isOpen, 
  onClose, 
  diagnosis, 
  selectedAgency,
  prescriptionCode
}) {
  if (!isOpen || !diagnosis) return null;

  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const slipId = prescriptionCode || `RX-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

  const handleShareWhatsApp = () => {
    const text = `🌱 *AgriVision AI Crop Prescription Slip* (${slipId})\n\n` +
      `*Farmer Crop:* ${diagnosis.crop}\n` +
      `*Diagnosed Condition:* ${diagnosis.diseaseName}\n` +
      `*Recommended Medicine:* ${diagnosis.dosages?.recommendedChemical || diagnosis.chemicalTreatment?.[0]}\n` +
      `*Dosage:* ${diagnosis.dosages?.chemicalGramsPerLiter || 2.0}g per Liter of clean water (${(diagnosis.dosages?.chemicalGramsPerLiter || 2.0) * 15}g for 15L sprayer tank)\n` +
      `*Organic Option:* ${diagnosis.organicRemedy?.[0]}\n` +
      `*Safety Interval:* ${diagnosis.dosages?.safetyIntervalDays || 7} days\n\n` +
      `Please dispense genuine certified formulation.`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Slip Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 via-green-700 to-teal-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-300 font-bold">
              Rx
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg tracking-tight">
                Store Prescription Slip
              </h3>
              <p className="text-xs text-emerald-200">
                Show this screen to the fertilizer / seed shopkeeper
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prescription Paper Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 bg-amber-50/20 text-slate-800">
          
          {/* Slip Metadata Bar */}
          <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-3 text-xs text-slate-500 font-mono">
            <span>SLIP ID: <strong className="text-slate-800">{slipId}</strong></span>
            <span>DATE: <strong className="text-slate-800">{dateStr}</strong></span>
          </div>

          {/* Target Shop Context (if selected) */}
          {selectedAgency && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">
                  Prescription Addressed To:
                </span>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {selectedAgency.name}
                </p>
                <p className="text-[11px] text-slate-500">{selectedAgency.address}</p>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-white px-2 py-1 rounded-lg border border-emerald-200">
                {selectedAgency.distanceKm} km away
              </span>
            </div>
          )}

          {/* Diagnosed Problem */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Diagnosed Crop & Disease
            </span>
            <div className="flex items-baseline space-x-2">
              <h4 className="text-xl font-extrabold text-slate-900">
                {diagnosis.crop} — {diagnosis.diseaseName}
              </h4>
            </div>
            <p className="text-xs text-slate-500 italic">
              Pathogen: {diagnosis.pathogen} • Severity: {diagnosis.severity}
            </p>
          </div>

          {/* PRIMARY MEDICINE TO DISPENSE (High Contrast for Shopkeeper) */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 p-4 rounded-2xl border-2 border-emerald-500 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-800 uppercase tracking-wide flex items-center">
                <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" /> Primary Chemical Medicine to Dispense
              </span>
              <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                VERIFIED RX
              </span>
            </div>

            <div className="text-xl font-black text-slate-900 tracking-tight">
              {diagnosis.dosages?.recommendedChemical || diagnosis.chemicalTreatment?.[0]}
            </div>

            {/* Sprayer Dosage Calculation */}
            <div className="p-3 bg-white/90 rounded-xl border border-emerald-200 text-xs text-slate-700 space-y-1">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>Concentration:</span>
                <span className="text-emerald-700 font-extrabold font-mono">
                  {diagnosis.dosages?.chemicalGramsPerLiter || 2.0}g per Liter of water
                </span>
              </div>
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>For 15L Knapsack Tank:</span>
                <span className="text-emerald-700 font-extrabold font-mono">
                  {(diagnosis.dosages?.chemicalGramsPerLiter || 2.0) * 15} grams total
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                Dilute in a clean bucket first before pouring into sprayer tank.
              </p>
            </div>
          </div>

          {/* ORGANIC ALTERNATIVE (If chemical unavailable) */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center">
              <Droplets className="w-3.5 h-3.5 mr-1 text-teal-600" /> Organic Alternative (If chemical out of stock)
            </span>
            <p className="text-sm font-bold text-slate-800">
              {diagnosis.organicRemedy?.[0]}
            </p>
            <p className="text-xs text-slate-500">
              Bio-agent safe for pollinators and zero chemical residues.
            </p>
          </div>

          {/* Safety Warning */}
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Pre-Harvest Safety Interval (PHI):</strong> Withhold harvest for at least {diagnosis.dosages?.safetyIntervalDays || 7} days after spraying. Wear face mask and spray against the wind direction.
            </span>
          </div>

          {/* Digital Certification Stamp */}
          <div className="pt-2 flex items-center justify-between border-t border-dashed border-slate-300 text-xs text-slate-400">
            <span className="flex items-center">
              <ShieldCheck className="w-4 h-4 text-emerald-600 mr-1" />
              AgriVision AI Certified Digital Prescription
            </span>
            <span className="font-mono text-[10px]">Doc ID: {slipId}</span>
          </div>

        </div>

        {/* Modal Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleShareWhatsApp}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center space-x-1.5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Send via WhatsApp</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center space-x-1.5 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print Slip</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
