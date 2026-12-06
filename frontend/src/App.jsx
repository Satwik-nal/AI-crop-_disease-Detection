import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { TRANSLATIONS } from './data/translations';
import { CROP_DISEASES, generateDynamicCropProfile } from '@backend-data/cropDiseases';
import { diagnoseCropLeaf } from './services/geminiService';
import {
  fetchBackendHealth,
  fetchScanHistory,
  saveScanToBackend,
  clearBackendHistory
} from './services/apiClient';

// Components
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import DetectionStudio from './components/DetectionStudio';
import DiagnosisResult from './components/DiagnosisResult';
import AdvisoryPanel from './components/AdvisoryPanel';
import AgroAgenciesMap from './components/AgroAgenciesMap';
import WeatherRiskAdvisory from './components/WeatherRiskAdvisory';
import AgronomistChat from './components/AgronomistChat';
import ScanHistory from './components/ScanHistory';
import SettingsModal from './components/SettingsModal';

export default function App() {
  const [currentLang, setCurrentLang] = useState('en');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [currentDiagnosis, setCurrentDiagnosis] = useState(
    () => CROP_DISEASES.find(d => d.id === 'tomato-late-blight') || CROP_DISEASES[0]
  ); // Start with rich initial diagnosis (Tomato Late Blight)
  const [selectedPresetId, setSelectedPresetId] = useState('tomato-late-blight');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeSection, setActiveSection] = useState('scanner');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('agrivision_scan_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  // Ensure initial page load starts at the top/first screen + sync status & history from backend DBMS
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, behavior: 'instant' });

    fetchBackendHealth()
      .then((health) => {
        if (health && typeof health.geminiConfigured === 'boolean') {
          setHasApiKey(health.geminiConfigured);
        }
      })
      .catch(() => {});

    fetchScanHistory(20)
      .then((data) => {
        if (Array.isArray(data?.records) && data.records.length > 0) {
          setHistory(data.records);
        }
      })
      .catch(() => {});
  }, []);

  // Save history to localStorage fallback
  useEffect(() => {
    try {
      localStorage.setItem('agrivision_scan_history', JSON.stringify(history));
    } catch (err) {
      console.warn('Could not save history to localStorage:', err);
    }
  }, [history]);

  // Perform Analysis
  const handleAnalyze = async (imageSrc, presetId = null, metadata = {}) => {
    setIsAnalyzing(true);
    try {
      const result = await diagnoseCropLeaf(imageSrc, null, presetId, metadata);
      setCurrentDiagnosis(result);

      // Trigger celebration if plant is healthy!
      if (result.isHealthy) {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 }
        });
      }

      // Add to audit history & persist to backend DBMS
      const newRecord = {
        ...result,
        timestamp: Date.now()
      };
      setHistory(prev => [newRecord, ...prev.slice(0, 19)]); // keep last 20 scans
      saveScanToBackend(newRecord).catch(() => {});

      // Smooth scroll down to diagnosis result
      setTimeout(() => {
        const el = document.getElementById('advisory');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 500);

    } catch (err) {
      console.error('Diagnosis failed:', err);
      alert('Diagnostic analysis error. Please check your image or try another sample.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSamplePreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return; // Don't trigger if preset is just being cleared for upload
    const found = CROP_DISEASES.find(d => d.id === presetId);
    if (found) {
      handleAnalyze(found.sampleImage, presetId);
    }
  };

  const handleSelectHistoricalRecord = (record) => {
    setCurrentDiagnosis(record);
    setSelectedPresetId(record.id);
    const el = document.getElementById('advisory');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleClearHistory = () => {
    if (window.confirm('Clear all historical crop scans from this device?')) {
      setHistory([]);
      localStorage.removeItem('agrivision_scan_history');
      clearBackendHistory().catch(() => {});
    }
  };

  const handleScrollToScanner = () => {
    const el = document.getElementById('scanner');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSwitchCrop = (newCropName) => {
    const cropKey = newCropName.toLowerCase().split(/[\s,(]/)[0].replace(/[^a-z]/g, '');
    const matchingProfiles = CROP_DISEASES.filter(d => d.crop.toLowerCase().includes(cropKey));
    let newProfile = null;

    if (matchingProfiles.length > 0) {
      newProfile = currentDiagnosis?.isHealthy
        ? (matchingProfiles.find(d => d.isHealthy) || matchingProfiles[0])
        : (matchingProfiles.find(d => !d.isHealthy) || matchingProfiles[0]);
    } else {
      newProfile = generateDynamicCropProfile(newCropName, currentDiagnosis?.isHealthy ? 'Healthy' : 'Diseased');
    }

    if (newProfile) {
      setCurrentDiagnosis(prev => ({
        ...newProfile,
        sampleImage: prev?.sampleImage || newProfile.sampleImage,
        source: prev?.source || 'HYBRID_ENGINE'
      }));
    }
  };

  const handleAskAgronomist = (diag) => {
    const el = document.getElementById('chatbot');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-emerald-500 selection:text-white">
      
      {/* Navigation */}
      <Navbar
        currentLang={currentLang}
        setCurrentLang={setCurrentLang}
        t={t}
        onOpenSettings={() => setIsSettingsOpen(true)}
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        hasApiKey={hasApiKey}
      />

      {/* Hero Header */}
      <HeroSection
        t={t}
        onScrollToScanner={handleScrollToScanner}
        onSelectPreset={handleSelectSamplePreset}
      />

      {/* Main Content Area */}
      <main className="flex-1 space-y-12">
        
        {/* Detection Studio (Input, Camera & Scanner) */}
        <DetectionStudio
          t={t}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          currentDiagnosis={currentDiagnosis}
          onSelectSamplePreset={handleSelectSamplePreset}
          selectedPresetId={selectedPresetId}
        />

        {/* Diagnostic Result Bulletin */}
        {currentDiagnosis && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <DiagnosisResult
              diagnosis={currentDiagnosis}
              t={t}
              currentLang={currentLang}
              onAskAgronomist={handleAskAgronomist}
              onSwitchCrop={handleSwitchCrop}
            />
          </div>
        )}

        {/* Advisory Panel (Organic, Chemical & Dosage Calculator) */}
        {currentDiagnosis && (
          <AdvisoryPanel
            diagnosis={currentDiagnosis}
            t={t}
          />
        )}

        {/* Nearby Agro-Agencies Map & Prescription Slip (always visible on home page with live GPS) */}
        <AgroAgenciesMap
          diagnosis={currentDiagnosis}
          t={t}
        />

        {/* Weather-based Risk Warning & Outbreak Forecaster */}
        <WeatherRiskAdvisory
          t={t}
        />

        {/* Interactive Dr. Kisan Agronomist Chatbot */}
        <AgronomistChat
          currentDiagnosis={currentDiagnosis}
          t={t}
          currentLang={currentLang}
        />

        {/* Audit Scan History */}
        <ScanHistory
          history={history}
          onSelectHistoricalRecord={handleSelectHistoricalRecord}
          onClearHistory={handleClearHistory}
          t={t}
        />

      </main>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        hasApiKey={hasApiKey}
        t={t}
      />

      {/* Professional Agricultural Footer */}
      <footer className="mt-20 bg-slate-900 text-slate-400 border-t border-slate-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-white font-bold text-lg">
                <span className="text-emerald-400">🌱</span>
                <span>{t.appTitle}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Autonomous Computer Vision and Multimodal Advisory System for precision crop health management.
              </p>
              <div className="text-xs text-emerald-400 font-semibold">
                Kisan Helpline: 1800-180-1551 (Toll Free)
              </div>
            </div>


            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Agricultural Disclaimer</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Diagnostic predictions are generated for educational and decision-support guidance. Verify high-risk chemical treatments with your local agricultural extension service or certified agronomist before large-scale application.
              </p>
            </div>

          </div>

          <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
            <p>© {new Date().getFullYear()} AgriVision AI Systems. Built for Full Stack AI Precision Agriculture.</p>
            <p className="mt-2 sm:mt-0">Precision Agronomy • Zero Crop Loss</p>
          </div>
        </div>
      </footer>

    </div>
  );
}
