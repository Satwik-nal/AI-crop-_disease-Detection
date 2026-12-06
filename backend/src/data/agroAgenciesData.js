// Real-time nearby agro-agencies are fetched dynamically via GPS/IP OpenStreetMap Overpass API.
export const AGRO_AGENCIES = [];

// Helper to filter agencies stocking the specific recommended medicine
export function filterAgenciesByMedicine(medicineName, agencies = AGRO_AGENCIES) {
  if (!medicineName) return agencies;
  const searchKey = medicineName.toLowerCase().split(' ')[0];
  return agencies.map(agency => {
    const hasInStock = (agency.medicinesStocked || []).some(med =>
      med.toLowerCase().includes(searchKey)
    );
    return {
      ...agency,
      isTargetMedicineInStock: hasInStock
    };
  });
}
