import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  Camera,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Image as ImageIcon
} from 'lucide-react';
import { fileToBase64 } from '../services/geminiService';
import { prewarmCropGate } from '../services/cropGateService';

export default function DetectionStudio({
  t,
  onAnalyze,
  isAnalyzing,
  currentDiagnosis
}) {
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' | 'camera'
  const [previewImage, setPreviewImage] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [customCropHint, setCustomCropHint] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [scanStepIndex, setScanStepIndex] = useState(0);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const scanSteps = [
    'Step 1: Running Zero-Shot CLIP Crop Gate in Browser...',
    'Step 2: Verifying Plant / Crop Presence (Rejecting Non-Crops)...',
    'Step 3: Identifying Crop Species & Disease Open-World...',
    'Step 4: Generating Organic & Chemical Advisory...'
  ];

  useEffect(() => {
    let interval;
    if (isAnalyzing) {
      setScanStepIndex(0);
      interval = setInterval(() => {
        setScanStepIndex((prev) => (prev + 1) % scanSteps.length);
      }, 650);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    prewarmCropGate();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError('Unable to access camera. Please allow camera permissions or upload an image.');
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setPreviewImage(dataUrl);
      setSelectedFileName('camera_captured_photo.jpg');
      stopCamera();
      setActiveTab('upload');
      onAnalyze(dataUrl, null, {
        fileName: 'camera_captured_photo.jpg',
        selectedCrop: customCropHint.trim() || 'auto'
      });
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setPreviewImage(base64);
        setSelectedFileName(file.name);
        prewarmCropGate();
      } catch (err) {
        console.error('Error reading file:', err);
      }
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      setPreviewImage(base64);
      setSelectedFileName(file.name);
      prewarmCropGate();
    }
  };

  const handleTriggerDiagnosis = () => {
    if (!previewImage) return;
    onAnalyze(previewImage, null, {
      fileName: selectedFileName,
      selectedCrop: customCropHint.trim() || 'auto'
    });
  };

  return (
    <div id="scanner" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* Section Title */}
      <div className="text-center max-w-3xl mx-auto mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          {t.navScanner}
        </h2>
        <p className="mt-2 text-slate-600 text-sm sm:text-base">
          Upload any photo—AI first verifies whether it is a real crop or plant, then automatically identifies the crop and diagnoses any disease.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Left Column: Input Modes & Controls (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">

          {/* Open-World Gate Info + Optional Crop Hint */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                Open-World Plant Verification
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold">
                Zero Fixed Dataset
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Non-crop images (people, vehicles, buildings, objects, documents) are rejected automatically before diagnosis. Any fruit, vegetable, field crop, or plant is supported.
            </p>

            <div className="pt-1 flex items-center space-x-2">
              <span className="text-[11px] text-slate-500 whitespace-nowrap font-medium">Optional hint:</span>
              <input
                type="text"
                placeholder="Leave blank for Auto-Detect (e.g. Mango, Paddy...)"
                value={customCropHint}
                onChange={(e) => setCustomCropHint(e.target.value)}
                className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              onClick={() => { stopCamera(); setActiveTab('upload'); }}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'upload'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>{t.tabUpload}</span>
            </button>

            <button
              onClick={() => { setActiveTab('camera'); startCamera(); }}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'camera'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>{t.tabCamera}</span>
            </button>
          </div>

          {/* Tab 1: Upload Dropzone */}
          {activeTab === 'upload' && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-emerald-500 bg-emerald-50/50 scale-[1.01]'
                  : 'border-slate-300 hover:border-emerald-400 bg-white hover:bg-slate-50/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
              />
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                {t.dragDropText}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Upload any photo (JPG, PNG, WebP) to verify &amp; diagnose
              </p>
              {selectedFileName && (
                <div className="mt-3 inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-mono max-w-full truncate">
                  <span>📄 {selectedFileName}</span>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Live Camera Feed */}
          {activeTab === 'camera' && (
            <div className="bg-black rounded-2xl overflow-hidden relative border border-slate-700 shadow-md aspect-video flex flex-col justify-center items-center">
              {cameraError ? (
                <div className="p-6 text-center text-white">
                  <AlertCircle className="w-10 h-10 text-amber-400 mx-auto mb-2" />
                  <p className="text-sm">{cameraError}</p>
                  <button
                    onClick={startCamera}
                    className="mt-3 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Retry Camera
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-8 border-2 border-white/50 rounded-xl pointer-events-none flex items-center justify-center">
                    <span className="text-xs text-white/80 bg-black/50 px-2 py-0.5 rounded">
                      Align plant or crop inside frame
                    </span>
                  </div>

                  <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-4">
                    <button
                      onClick={capturePhoto}
                      className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg flex items-center space-x-2"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{t.cameraCapture}</span>
                    </button>
                    <button
                      onClick={stopCamera}
                      className="px-4 py-2.5 rounded-full bg-slate-800/80 hover:bg-slate-900 text-white text-xs font-semibold"
                    >
                      {t.cameraClose}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Main Diagnose Action Button */}
          <button
            onClick={handleTriggerDiagnosis}
            disabled={isAnalyzing || !previewImage}
            className="w-full py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>{t.analyzing}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>{previewImage ? 'Verify Crop & Diagnose' : 'Upload or Capture Photo First'}</span>
              </>
            )}
          </button>

        </div>

        {/* Right Column: Live Image Preview & Scanning Laser View (7 Cols) */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/90 shadow-md relative overflow-hidden">

            {/* Header / Info bar */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <span className={`w-2.5 h-2.5 rounded-full ${previewImage ? 'bg-emerald-500 animate-ping' : 'bg-slate-300'}`}></span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Target Specimen Inspection
                </span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {selectedFileName || 'Waiting for upload'}
              </span>
            </div>

            {/* Specimen Frame with Scanning Animation */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center group shadow-inner">
              {previewImage ? (
                <img
                  src={previewImage}
                  alt="Uploaded Specimen"
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    isAnalyzing ? 'scale-105 filter contrast-125' : ''
                  }`}
                />
              ) : (
                <div
                  onClick={() => activeTab === 'upload' && fileInputRef.current?.click()}
                  className="text-center p-8 cursor-pointer text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <ImageIcon className="w-14 h-14 mx-auto mb-3 opacity-60" />
                  <p className="text-sm font-semibold">No photo selected yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Upload an image or open the live camera to verify &amp; diagnose any crop
                  </p>
                </div>
              )}

              {/* Simulated Scanning Laser Bar */}
              {isAnalyzing && (
                <>
                  <div className="absolute inset-0 bg-emerald-500/10 pointer-events-none"></div>
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#10b981] animate-scan-laser pointer-events-none"></div>
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#10b98115_1px,transparent_1px),linear-gradient(to_bottom,#10b98115_1px,transparent_1px)] bg-[size:30px_30px] pointer-events-none"></div>

                  <div className="absolute bottom-4 left-4 right-4 bg-slate-900/90 backdrop-blur border border-emerald-500/50 rounded-xl px-4 py-2.5 flex items-center space-x-3 text-white">
                    <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin flex-shrink-0" />
                    <p className="text-xs font-mono text-emerald-300 truncate">
                      {scanSteps[scanStepIndex]}
                    </p>
                  </div>
                </>
              )}

              {/* Bounding box infection overlay when valid diagnosis exists */}
              {!isAnalyzing && !currentDiagnosis?.isNotCrop && currentDiagnosis?.boundingBoxes?.length > 0 && (
                currentDiagnosis.boundingBoxes.map((box, idx) => (
                  <div
                    key={idx}
                    style={{
                      left: `${box.x}%`,
                      top: `${box.y}%`,
                      width: `${box.width}%`,
                      height: `${box.height}%`
                    }}
                    className="absolute border-2 border-dashed border-red-500 bg-red-500/20 rounded pointer-events-none animate-pulse flex items-start justify-end p-1"
                  >
                    <span className="text-[10px] font-bold bg-red-600 text-white px-1.5 py-0.5 rounded shadow">
                      {box.label}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Quick Helper caption */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Browser Zero-Shot CLIP Gate + Gemini Vision Open-World Pathology</span>
              </span>
              <span className="font-medium text-emerald-700">
                Mode: {customCropHint.trim() ? `Hint (${customCropHint.trim()})` : 'Full Auto-Detect'}
              </span>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}
