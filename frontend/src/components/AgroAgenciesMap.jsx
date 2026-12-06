import React, { useState, useEffect, useRef } from 'react';
import { 
  MapPin, 
  Navigation, 
  Store, 
  Phone, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  ExternalLink, 
  FileText, 
  Search, 
  LocateFixed,
  Filter,
  AlertCircle,
  Sparkles,
  Award
} from 'lucide-react';
import { fetchAgenciesFromBackend, savePrescriptionToBackend } from '../services/apiClient';
import PrescriptionSlipModal from './PrescriptionSlipModal';

export default function AgroAgenciesMap({ diagnosis, t }) {
  const [agencies, setAgencies] = useState([]);
  const [selectedAgency, setSelectedAgency] = useState(null);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [activePrescriptionCode, setActivePrescriptionCode] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'in-stock' | 'govt' | 'open'
  const [searchQuery, setSearchQuery] = useState('');
  const [farmerCoords, setFarmerCoords] = useState({ lat: 30.9010, lng: 75.8573 }); // Fallback Ludhiana Agri Hub
  const [gpsResolved, setGpsResolved] = useState(false);
  const [gpsBlocked, setGpsBlocked] = useState(false);
  const [gpsRefreshKey, setGpsRefreshKey] = useState(0);
  const [isLocating, setIsLocating] = useState(false);
  const [isLoadingAgencies, setIsLoadingAgencies] = useState(false);
  const [agenciesSource, setAgenciesSource] = useState('DBMS_DIRECTORY');
  const [locationName, setLocationName] = useState('Locating your farm via GPS...');

  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const skipCoordsFetchRef = useRef(false);

  const recommendedMedicine = diagnosis?.dosages?.recommendedChemical || diagnosis?.chemicalTreatment?.[0] || 'Mancozeb 75% WP';

  // Auto-detect user's live GPS on mount (falls back to IP geolocation if GPS is blocked)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationName('Detecting city via IP location...');
      setGpsBlocked(true);
      setGpsResolved(true);
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setGpsBlocked(false);
        setFarmerCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationName('Live GPS Farm Location');
        setGpsResolved(true);
      },
      () => {
        setIsLocating(false);
        setGpsBlocked(true);
        setLocationName('Detecting city via IP location...');
        setGpsResolved(true);
      },
      { timeout: 6000, enableHighAccuracy: true }
    );
  }, []);

  // Fetch real-time nearby agro-agencies around user's GPS or IP-detected coordinates
  useEffect(() => {
    if (!gpsResolved) return;
    if (skipCoordsFetchRef.current) {
      skipCoordsFetchRef.current = false;
      return;
    }
    let active = true;
    setIsLoadingAgencies(true);
    fetchAgenciesFromBackend(
      gpsBlocked
        ? { medicine: recommendedMedicine, useIpFallback: true, radiusKm: 25 }
        : { medicine: recommendedMedicine, lat: farmerCoords.lat, lng: farmerCoords.lng, radiusKm: 25 }
    )
      .then((res) => {
        if (!active) return;
        if (gpsBlocked && res?.coords && Number.isFinite(res.coords.lat) && Number.isFinite(res.coords.lng)) {
          skipCoordsFetchRef.current = true;
          setFarmerCoords({ lat: res.coords.lat, lng: res.coords.lng });
        }
        if (res?.locationLabel) {
          setLocationName(res.locationLabel);
        }
        if (res?.source) {
          setAgenciesSource(res.source);
        }
        if (Array.isArray(res?.agencies)) {
          setAgencies(res.agencies);
          setSelectedAgency((prev) => res.agencies.find(a => a.id === prev?.id) || res.agencies[0] || null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingAgencies(false);
      });
    return () => { active = false; };
  }, [gpsResolved, gpsBlocked, gpsRefreshKey, recommendedMedicine, farmerCoords.lat, farmerCoords.lng]);

  // Check which stores stock the recommended medicine
  const enrichedAgencies = agencies.map(agency => {
    const medKey = recommendedMedicine.toLowerCase().split(' ')[0];
    const isTargetInStock = agency.medicinesStocked.some(m => m.toLowerCase().includes(medKey));
    return {
      ...agency,
      isTargetInStock
    };
  });

  // Filter agencies
  const filteredAgencies = enrichedAgencies.filter(agency => {
    if (activeFilter === 'in-stock' && !agency.isTargetInStock) return false;
    if (activeFilter === 'govt' && !agency.type.includes('Govt')) return false;
    if (activeFilter === 'open' && !agency.isOpenNow) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        agency.name.toLowerCase().includes(q) ||
        agency.address.toLowerCase().includes(q) ||
        agency.type.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Initialize or re-render Leaflet Map
  useEffect(() => {
    if (typeof window === 'undefined' || !window.L) return;

    const mapContainer = document.getElementById('agri-agencies-map');
    if (!mapContainer) return;

    if (!mapInstanceRef.current) {
      const map = window.L.map('agri-agencies-map', {
        center: [farmerCoords.lat, farmerCoords.lng],
        zoom: 13,
        scrollWheelZoom: false
      });

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([farmerCoords.lat, farmerCoords.lng], 13);
    }

    const map = mapInstanceRef.current;

    // Clear existing markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    // 1. Farmer / Current Location Marker
    const farmerIcon = window.L.divIcon({
      className: 'custom-farmer-icon',
      html: `
        <div style="background-color: #2563eb; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 15px rgba(37,99,235,0.7); border: 3px solid white; font-size: 16px;">
          📍
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 34]
    });

    const farmerMarker = window.L.marker([farmerCoords.lat, farmerCoords.lng], { icon: farmerIcon })
      .addTo(map)
      .bindPopup(`<b>🌾 Your Farm Location</b><br><span style="font-size:11px;color:#64748b;">${locationName}</span>`);
    markersRef.current.push(farmerMarker);

    // 2. Agro-Agency Store Markers
    filteredAgencies.forEach((agency) => {
      const agencyLat = Number.isFinite(agency.lat) ? agency.lat : (farmerCoords.lat + (agency.latOffset || 0));
      const agencyLng = Number.isFinite(agency.lng) ? agency.lng : (farmerCoords.lng + (agency.lngOffset || 0));

      const markerColor = agency.isTargetInStock ? '#16a34a' : '#d97706';
      const storeIcon = window.L.divIcon({
        className: 'custom-store-icon',
        html: `
          <div style="background-color: ${markerColor}; color: white; width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 10px rgba(0,0,0,0.25); border: 2px solid white; font-weight: bold; font-size: 13px;">
            🏪
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32]
      });

      const popupContent = `
        <div style="min-width: 180px; font-family: sans-serif;">
          <h4 style="margin:0 0 4px; font-size:13px; font-weight:bold; color:#0f172a;">${agency.name}</h4>
          <p style="margin:0 0 6px; font-size:11px; color:#64748b;">${agency.address} • <b>${agency.distanceKm} km</b></p>
          <div style="font-size:11px; font-weight:bold; color:${agency.isTargetInStock ? '#15803d' : '#b45309'}; margin-bottom: 8px;">
            ${agency.isTargetInStock ? '✅ In Stock: ' + recommendedMedicine.split(' ')[0] : '⚠️ May require substitute'}
          </div>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${agencyLat},${agencyLng}" target="_blank" rel="noreferrer" style="display:inline-block; background:#16a34a; color:white; padding:4px 8px; border-radius:6px; font-size:11px; text-decoration:none; font-weight:bold;">
            Directions ➔
          </a>
        </div>
      `;

      const agencyMarker = window.L.marker([agencyLat, agencyLng], { icon: storeIcon })
        .addTo(map)
        .bindPopup(popupContent);

      agencyMarker.on('click', () => {
        setSelectedAgency(agency);
      });

      markersRef.current.push(agencyMarker);
    });

  }, [farmerCoords, filteredAgencies, recommendedMedicine]);

  // Live GPS Geolocation
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;
        setGpsBlocked(false);
        setFarmerCoords({ lat: latitude, lng: longitude });
        setLocationName('Live GPS Detected Farm Coordinates');
        setGpsResolved(true);
        setGpsRefreshKey((k) => k + 1);
      },
      () => {
        setIsLocating(false);
        setGpsBlocked(true);
        setLocationName('Detecting city via IP location...');
        setGpsResolved(true);
        setGpsRefreshKey((k) => k + 1);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleSelectAgencyCard = (agency) => {
    setSelectedAgency(agency);
    if (mapInstanceRef.current) {
      const targetLat = Number.isFinite(agency.lat) ? agency.lat : (farmerCoords.lat + (agency.latOffset || 0));
      const targetLng = Number.isFinite(agency.lng) ? agency.lng : (farmerCoords.lng + (agency.lngOffset || 0));
      mapInstanceRef.current.setView([targetLat, targetLng], 14, { animate: true });
    }
  };

  const openPrescriptionForAgency = (agency = selectedAgency) => {
    const targetAgency = agency || selectedAgency;
    const code = `RX-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    setSelectedAgency(targetAgency);
    setActivePrescriptionCode(code);
    setIsPrescriptionModalOpen(true);
    if (diagnosis) {
      const dosePerLiter = diagnosis?.dosages?.chemicalGramsPerLiter || 2.0;
      const sprayerVol = diagnosis?.dosages?.sprayerVolumeLiters || 15;
      savePrescriptionToBackend({
        prescriptionCode: code,
        agencyId: targetAgency?.id,
        agencyName: targetAgency?.name,
        crop: diagnosis.crop,
        diseaseName: diagnosis.diseaseName,
        recommendedChemical: recommendedMedicine,
        dosagePerLiter: dosePerLiter,
        sprayerVolumeLiters: sprayerVol,
        totalGrams: Number((dosePerLiter * sprayerVol).toFixed(1)),
        safetyIntervalDays: diagnosis?.dosages?.safetyIntervalDays ?? 7
      }).catch(() => {});
    }
  };

  return (
    <div id="agencies" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      
      {/* Title & Introduction */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-3 py-1 rounded-full border border-emerald-200">
            Local Agro-Agencies & Farm Clinics
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-2 flex items-center">
            <span>Nearby Certified Agri-Shops for Your Medicine</span>
            <span className="ml-2.5 inline-flex items-center text-xs font-bold bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
              GPS Enabled
            </span>
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-3xl leading-relaxed">
            Take the guesswork out of chemical terminologies. Visit verified agro-dealers and Krishi Seva Kendras to purchase the prescribed medicine or show them your digital prescription slip.
          </p>
        </div>

        {/* Prescription Slip CTA Button */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => openPrescriptionForAgency(selectedAgency)}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/25 flex items-center justify-center space-x-2 transition-all transform hover:-translate-y-0.5"
          >
            <FileText className="w-4 h-4" />
            <span>Show Prescription to Shopkeeper</span>
          </button>
        </div>
      </div>

      {/* Recommended Medicine Highlight Banner */}
      <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 font-bold text-sm">
            Rx
          </div>
          <div>
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">
              {diagnosis
                ? `Prescribed Chemical for ${diagnosis.crop} (${diagnosis.diseaseName}):`
                : 'Recommended Broad-Spectrum Fungicide (Scan a leaf for crop-specific Rx):'}
            </span>
            <p className="text-sm sm:text-base font-extrabold text-slate-900">
              {recommendedMedicine}
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-600 flex items-center space-x-2">
          <span className="inline-flex items-center text-emerald-700 font-bold bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 mr-1.5" />
            Stock matched at nearby shops
          </span>
        </div>
      </div>

      {/* Main Map + Directory Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left: Interactive OpenStreetMap (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-md space-y-3">
            
            {/* Map Top Controls: Geolocation button & Location Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                onClick={handleLocateMe}
                disabled={isLocating}
                className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
              >
                <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
                <span>{isLocating ? 'Acquiring GPS...' : 'Locate My Farm (GPS)'}</span>
              </button>

              <div className="flex-1 max-w-sm flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Filter by shop or market..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs bg-transparent focus:outline-none text-slate-800 placeholder-slate-400"
                />
              </div>
            </div>

            {/* The Map Div */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-inner h-80 sm:h-96 z-0">
              <div id="agri-agencies-map" className="w-full h-full"></div>

              {/* Map Legend Overlay */}
              <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-200 text-[11px] shadow-sm space-y-1 z-[1000]">
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                  <span className="font-semibold text-slate-700">Your Farm</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                  <span className="font-semibold text-slate-700">Agro-Store (Medicine in Stock)</span>
                </div>
              </div>
            </div>

            {/* Map Footer Information */}
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span className="flex items-center">
                <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                {isLoadingAgencies || !gpsResolved
                  ? 'Searching real nearby agro-shops...'
                  : `Live nearby stores near ${locationName}`}
              </span>
              <span className="font-semibold text-emerald-700">
                {filteredAgencies.length} Stores Available
              </span>
            </div>

          </div>
        </div>

        {/* Right: Agency Cards Directory & Contact (5 Cols) */}
        <div className="lg:col-span-5 space-y-3">
          
          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Stores ({enrichedAgencies.length})
            </button>
            <button
              onClick={() => setActiveFilter('in-stock')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                activeFilter === 'in-stock'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Medicine In Stock</span>
            </button>
            <button
              onClick={() => setActiveFilter('govt')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeFilter === 'govt'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              Govt KVK / IFFCO
            </button>
          </div>

          {/* Agency Cards Scrollable List */}
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {(isLocating || isLoadingAgencies || !gpsResolved) && filteredAgencies.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl text-center border border-slate-200 text-slate-500 text-xs">
                Detecting your live location and searching nearby agro-agencies...
              </div>
            ) : filteredAgencies.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl text-center border border-slate-200 text-slate-500 text-xs">
                No nearby agro-agencies found for this filter. Try resetting to "All Stores" or clicking "Locate My Farm (GPS)".
              </div>
            ) : (
              filteredAgencies.map((agency) => {
                const isSelected = selectedAgency?.id === agency.id;
                const agencyLat = Number.isFinite(agency.lat) ? agency.lat : (farmerCoords.lat + (agency.latOffset || 0));
                const agencyLng = Number.isFinite(agency.lng) ? agency.lng : (farmerCoords.lng + (agency.lngOffset || 0));

                return (
                  <div
                    key={agency.id}
                    onClick={() => handleSelectAgencyCard(agency)}
                    className={`bg-white rounded-2xl p-4 border transition-all cursor-pointer relative space-y-2.5 ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md bg-emerald-50/20'
                        : 'border-slate-200 hover:border-slate-300 shadow-xs'
                    }`}
                  >
                    {/* Header: Name, Distance & Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                            {agency.type}
                          </span>
                          {agency.hasAgronomistOnsite && (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                              Doctor Onsite
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-extrabold text-slate-900 mt-1">
                          {agency.name}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {agency.address}
                        </p>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200 inline-block">
                          {agency.distanceKm} km
                        </span>
                        <div className="text-[11px] text-amber-500 font-bold mt-1">
                          ★ {agency.rating} <span className="text-slate-400 font-normal">({agency.reviewsCount})</span>
                        </div>
                      </div>
                    </div>

                    {/* Medicine Availability Pill */}
                    <div className={`p-2.5 rounded-xl text-xs flex items-center justify-between ${
                      agency.isTargetInStock
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}>
                      <div className="flex items-center space-x-1.5 font-semibold">
                        <CheckCircle2 className={`w-4 h-4 ${agency.isTargetInStock ? 'text-emerald-600' : 'text-amber-600'}`} />
                        <span>
                          {agency.isTargetInStock ? 'In Stock: ' + recommendedMedicine : 'Substitutes Available'}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold opacity-80">
                        {agency.openHours.split(':')[1]?.slice(0, 15) || 'Open'}
                      </span>
                    </div>

                    {/* Actions: Call Store, Directions, Show Slip */}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <a
                        href={`tel:${agency.phone.replace(/[^0-9]/g, '')}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 py-2 px-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center space-x-1 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Call Store</span>
                      </a>

                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${agencyLat},${agencyLng}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 py-2 px-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center space-x-1 shadow-xs transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Directions</span>
                      </a>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openPrescriptionForAgency(agency);
                        }}
                        className="py-2 px-2.5 rounded-xl text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 flex items-center justify-center space-x-1 transition-colors"
                        title="Show digital prescription slip to this shop"
                      >
                        <FileText className="w-3.5 h-3.5 text-teal-700" />
                        <span>Prescription</span>
                      </button>
                    </div>

                  </div>
                );
              })
            )}
          </div>

        </div>

      </div>

      {/* Prescription Slip Modal */}
      <PrescriptionSlipModal
        isOpen={isPrescriptionModalOpen}
        onClose={() => setIsPrescriptionModalOpen(false)}
        diagnosis={diagnosis}
        selectedAgency={selectedAgency}
        prescriptionCode={activePrescriptionCode}
      />

    </div>
  );
}
