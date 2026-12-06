import React from 'react';
import { 
  History, 
  Trash2, 
  ChevronRight, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle,
  FileText
} from 'lucide-react';

export default function ScanHistory({ 
  history, 
  onSelectHistoricalRecord, 
  onClearHistory, 
  t 
}) {
  return (
    <div id="history" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      
      {/* Title & Actions */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
            Audit & Farm Records
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-2">
            {t.navHistory}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Archived leaf specimen examinations and advisory footprints.
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={onClearHistory}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.clearHistory}</span>
          </button>
        )}
      </div>

      {/* History Grid */}
      {history.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <History className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900 mb-1">
            {t.noHistory}
          </h3>
          <p className="text-xs text-slate-500">
            Every diagnosed leaf photo and treatment summary is saved locally to maintain your farm's health diary.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {history.map((record) => (
            <div
              key={record.timestamp}
              onClick={() => onSelectHistoricalRecord(record)}
              className="group bg-white rounded-2xl p-4 border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex items-center space-x-3.5"
            >
              <img
                src={record.sampleImage}
                alt={record.diseaseName}
                className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
              />
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-1.5 mb-1">
                  <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                    record.isHealthy
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {record.isHealthy ? 'Healthy' : record.severity}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {record.confidence}%
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                  {record.crop}: {record.diseaseName}
                </h4>

                <div className="flex items-center text-[11px] text-slate-400 mt-1">
                  <Calendar className="w-3 h-3 mr-1" />
                  <span>{new Date(record.timestamp).toLocaleDateString()}</span>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
