import React, { useState, useRef, useEffect } from 'react';
import { 
  UploadCloud, 
  Camera, 
  Leaf, 
  RefreshCw, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  Sliders,
  Crop,
  Layers,
  Filter,
  Search
} from 'lucide-react';
import { CROP_DISEASES } from '@backend-data/cropDiseases';
import { fileToBase64, identifyCropFromText, classifyWithColabModel } from '../services/geminiService';

export default function DetectionStudio({ 
  t, 
  onAnalyze, 
  isAnalyzing, 
  currentDiagnosis, 
  onSelectSamplePreset,
  selectedPresetId
}) {
  const defaultPreview = CROP_DISEASES.find(d => d.id === 'tomato-late-blight')?.sampleImage || CROP_DISEASES[0].sampleImage;
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' | 'camera' | 'samples'
  const [previewImage, setPreviewImage] = useState(defaultPreview);
  const [selectedFileName, setSelectedFileName] = useState('specimen_leaf_photo.jpg');
  const [selectedCrop, setSelectedCrop] = useState('auto'); // 'auto' | exact crop name
  const [customCropName, setCustomCropName] = useState('');
  const [sampleFilter, setSampleFilter] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [scanStepIndex, setScanStepIndex] = useState(0);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const scanSteps = [
    'Loading Colab Keras MobileNetV2 (160x160)...',
    'Rescaling Tensor Pixels [-1, 1] & Feature Maps...',
    'Evaluating 38 PlantVillage Disease Classes...',
    'Synthesizing Agronomic Advisory & Dosages...'
  ];

  const quickPillCrops = [
    { label: '🍎 Apple', value: 'Apple' },
    { label: '🫐 Blueberry', value: 'Blueberry' },
    { label: '🍒 Cherry', value: 'Cherry' },
    { label: '🌽 Corn (Maize)', value: 'Corn (Maize)' },
    { label: '🍇 Grape', value: 'Grape' },
    { label: '🍊 Orange', value: 'Orange' },
    { label: '🍑 Peach', value: 'Peach' },
    { label: '🫑 Bell Pepper', value: 'Pepper, Bell' },
    { label: '🥔 Potato', value: 'Potato' },
    { label: '🍓 Strawberry', value: 'Strawberry' },
    { label: '🍅 Tomato', value: 'Tomato' },
    { label: '🎃 Squash', value: 'Squash' }
  ];

  // Rotate through scan steps during analysis
  useEffect(() => {
    let interval;
    if (isAnalyzing) {
      setScanStepIndex(0);
      interval = setInterval(() => {
        setScanStepIndex((prev) => (prev + 1) % scanSteps.length);
      }, 400);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  // Clean up camera stream when component unmounts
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
      setSelectedFileName('webcam_captured_leaf.jpg');
      stopCamera();
      setActiveTab('upload');
      onSelectSamplePreset(null);
      const finalCrop = customCropName.trim() || selectedCrop;
      onAnalyze(dataUrl, null, { fileName: 'webcam_captured_leaf.jpg', selectedCrop: finalCrop });
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setPreviewImage(base64);
        setSelectedFileName(file.name);
        onSelectSamplePreset(null);
        
        // 1. Check filename / metadata
        const textDetected = identifyCropFromText(file.name);
        if (textDetected) {
          setSelectedCrop(textDetected);
          setCustomCropName('');
        } else {
          setSelectedCrop('auto');
          setCustomCropName('');
          // Pre-warm Colab Keras MobileNetV2 model in background
          classifyWithColabModel(base64);
        }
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
      onSelectSamplePreset(null);
      
      const textDetected = identifyCropFromText(file.name);
      if (textDetected) {
        setSelectedCrop(textDetected);
        setCustomCropName('');
      } else {
        setSelectedCrop('auto');
        setCustomCropName('');
        classifyWithColabModel(base64);
      }
    }
  };

  const handlePresetClick = (preset) => {
    setPreviewImage(preset.sampleImage);
    setSelectedFileName(`${preset.id}.jpg`);
    onSelectSamplePreset(preset.id);
  };

  const handleTriggerDiagnosis = () => {
    const presetToUse = activeTab === 'samples' ? selectedPresetId : null;
    const finalCrop = customCropName.trim() || selectedCrop;
    onAnalyze(previewImage, presetToUse, {
      fileName: selectedFileName,
      selectedCrop: finalCrop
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
          Scan any fruit, vegetable, or crop leaf to identify its condition and get treatment advice.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Input Modes & Controls (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Universal Fruit / Vegetable / Crop Selector */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                <Filter className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                Target Fruit, Vegetable, or Crop
              </label>
              <span className="text-[11px] text-emerald-700 font-semibold">
                Auto-detect or Select
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={selectedCrop}
                onChange={(e) => {
                  setSelectedCrop(e.target.value);
                  setCustomCropName('');
                }}
                className="w-full text-xs sm:text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="auto">🌱 Auto-Detect (Colab 38-Class Model + Extended DB)</option>
                
                <optgroup label="🍎 Fruits (15 Crops • 29 Classes)">
                  <option value="Apple">🍎 Apple (Scab, Black Rot, Cedar Rust, Healthy)</option>
                  <option value="Mango">🥭 Mango (Anthracnose, Healthy)</option>
                  <option value="Banana">🍌 Banana (Black Sigatoka, Healthy)</option>
                  <option value="Orange">🍊 Orange (Citrus Greening, Citrus Canker)</option>
                  <option value="Lemon">🍋 Lemon (Citrus Canker)</option>
                  <option value="Grape">🍇 Grape (Black Rot, Esca, Leaf Blight, Downy Mildew, Healthy)</option>
                  <option value="Strawberry">🍓 Strawberry (Leaf Scorch, Gray Mold, Healthy)</option>
                  <option value="Cherry">🍒 Cherry (Powdery Mildew, Healthy)</option>
                  <option value="Peach">🍑 Peach (Bacterial Spot, Healthy)</option>
                  <option value="Blueberry">🫐 Blueberry (Healthy)</option>
                  <option value="Raspberry">🫐 Raspberry (Healthy)</option>
                  <option value="Papaya">🍈 Papaya (Ringspot Virus)</option>
                  <option value="Guava">🍐 Guava (Guava Wilt)</option>
                  <option value="Watermelon">🍉 Watermelon (Anthracnose & Stem Blight)</option>
                  <option value="Pomegranate">🍎 Pomegranate (Bacterial Blight)</option>
                </optgroup>

                <optgroup label="🥕 Vegetables (10 Crops • 22 Classes)">
                  <option value="Tomato">🍅 Tomato (10 Classes incl. Blights, Mold, Viruses)</option>
                  <option value="Potato">🥔 Potato (Early Blight, Late Blight, Healthy)</option>
                  <option value="Pepper, Bell">🫑 Bell Pepper (Bacterial Spot, Healthy)</option>
                  <option value="Onion">🧅 Onion (Purple Blotch)</option>
                  <option value="Brinjal (Eggplant)">🍆 Brinjal / Eggplant (Little Leaf)</option>
                  <option value="Okra (Ladyfinger)">🌱 Okra / Ladyfinger (Yellow Vein Mosaic)</option>
                  <option value="Cabbage">🥬 Cabbage (Black Rot)</option>
                  <option value="Cauliflower">🥦 Cauliflower (Downy Mildew)</option>
                  <option value="Cucumber">🥒 Cucumber (Powdery Mildew)</option>
                  <option value="Squash">🎃 Squash (Powdery Mildew)</option>
                </optgroup>

                <optgroup label="🌾 Field & Cash Crops (8 Crops • 14 Classes)">
                  <option value="Corn (Maize)">🌽 Corn / Maize (Gray Spot, Common Rust, NLB, Healthy)</option>
                  <option value="Rice (Paddy)">🌾 Rice / Paddy (Rice Blast, Brown Spot, Healthy)</option>
                  <option value="Wheat">🌾 Wheat (Stripe Rust, Healthy)</option>
                  <option value="Soybean">🌱 Soybean (Healthy)</option>
                  <option value="Cotton">☁️ Cotton (Bacterial Blight)</option>
                  <option value="Sugarcane">🎋 Sugarcane (Red Rot)</option>
                  <option value="Groundnut (Peanut)">🥜 Groundnut / Peanut (Tikka Leaf Spot)</option>
                  <option value="Coffee">☕ Coffee (Leaf Rust)</option>
                </optgroup>
              </select>
            </div>

            {/* Quick Click Badges */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickPillCrops.map(pill => (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => {
                    setSelectedCrop(pill.value);
                    setCustomCropName('');
                  }}
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                    selectedCrop === pill.value
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Optional write-in for any exotic produce */}
            <div className="pt-1 flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 whitespace-nowrap">Or type any name:</span>
              <input
                type="text"
                placeholder="e.g. Avocado, Dragonfruit, Kiwi..."
                value={customCropName}
                onChange={(e) => {
                  setCustomCropName(e.target.value);
                  if (e.target.value) setSelectedCrop(e.target.value);
                }}
                className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              onClick={() => { stopCamera(); setActiveTab('upload'); onSelectSamplePreset(null); }}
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
              onClick={() => { setActiveTab('camera'); startCamera(); onSelectSamplePreset(null); }}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'camera'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>{t.tabCamera}</span>
            </button>

            <button
              onClick={() => { stopCamera(); setActiveTab('samples'); }}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'samples'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Leaf className="w-4 h-4" />
              <span>{t.tabSamples}</span>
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
                Upload any fruit, vegetable, or crop photo (JPG, PNG, WebP)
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
                      Align produce inside frame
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

          {/* Tab 3: Colab Dataset 38-Class Samples Gallery */}
          {activeTab === 'samples' && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  All Dataset Classes ({CROP_DISEASES.length})
                </p>
                <input
                  type="text"
                  placeholder="Filter class..."
                  value={sampleFilter}
                  onChange={(e) => setSampleFilter(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 w-36"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {CROP_DISEASES.filter(p =>
                  !sampleFilter.trim() ||
                  p.crop.toLowerCase().includes(sampleFilter.toLowerCase()) ||
                  p.diseaseName.toLowerCase().includes(sampleFilter.toLowerCase()) ||
                  (p.colabLabel || '').toLowerCase().includes(sampleFilter.toLowerCase())
                ).map((preset) => (
                  <div
                    key={preset.id}
                    onClick={() => handlePresetClick(preset)}
                    className={`group cursor-pointer rounded-xl p-2.5 border transition-all text-left flex items-center space-x-2.5 ${
                      selectedPresetId === preset.id
                        ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500'
                        : 'border-slate-200 hover:border-emerald-300 hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={preset.sampleImage}
                      alt={preset.diseaseName}
                      className="w-11 h-11 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {preset.crop}
                      </p>
                      <p className={`text-[11px] truncate font-medium ${preset.isHealthy ? 'text-emerald-700' : 'text-red-600'}`}>
                        {preset.diseaseName}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main Diagnose Action Button */}
          <button
            onClick={handleTriggerDiagnosis}
            disabled={isAnalyzing}
            className="w-full py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>{t.analyzing}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Diagnose Fruit / Vegetable / Crop</span>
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
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Target Specimen Inspection
                </span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {selectedFileName || 'Specimen Tensor Input'}
              </span>
            </div>

            {/* Specimen Frame with Scanning Animation */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center group shadow-inner">
              <img
                src={previewImage}
                alt="Leaf Specimen"
                className={`w-full h-full object-cover transition-transform duration-500 ${
                  isAnalyzing ? 'scale-105 filter contrast-125' : ''
                }`}
              />

              {/* Simulated Scanning Laser Bar */}
              {isAnalyzing && (
                <>
                  <div className="absolute inset-0 bg-emerald-500/10 pointer-events-none"></div>
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#10b981] animate-scan-laser pointer-events-none"></div>
                  
                  {/* Grid overlay */}
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#10b98115_1px,transparent_1px),linear-gradient(to_bottom,#10b98115_1px,transparent_1px)] bg-[size:30px_30px] pointer-events-none"></div>

                  {/* Dynamic Step Toast */}
                  <div className="absolute bottom-4 left-4 right-4 bg-slate-900/90 backdrop-blur border border-emerald-500/50 rounded-xl px-4 py-2.5 flex items-center space-x-3 text-white">
                    <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin flex-shrink-0" />
                    <p className="text-xs font-mono text-emerald-300 truncate">
                      {scanSteps[scanStepIndex]}
                    </p>
                  </div>
                </>
              )}

              {/* Bounding box infection overlay when diagnosis already performed */}
              {!isAnalyzing && currentDiagnosis?.boundingBoxes?.length > 0 && (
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
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>38 Colab MobileNetV2 classes + 27 extended fruit, vegetable &amp; field crop profiles</span>
              </span>
              <span className="font-medium text-emerald-700">
                Mode: {customCropName || (selectedCrop === 'auto' ? 'Auto-Detect' : selectedCrop)}
              </span>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}
