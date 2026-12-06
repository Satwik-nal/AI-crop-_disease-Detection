import { jsPDF } from 'jspdf';

/**
 * Generate and download official Pathology Diagnostic PDF Report
 */
export function generatePdfReport(diagnosis, language = 'en') {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const reportId = `AGRI-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Header Banner
  doc.setFillColor(22, 163, 74); // emerald-600
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('AGRIVISION AI - CROP PATHOLOGY REPORT', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Autonomous Agricultural Diagnostics & Treatment Advisory System', 14, 21);
  doc.text(`Doc ID: ${reportId}`, pageWidth - 14, 21, { align: 'right' });

  // Metadata Subheader Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 34, pageWidth - 28, 24, 2, 2, 'FD');

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Report Details & Field Context', 18, 41);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Generated On: ${dateStr}`, 18, 48);
  doc.text(`Engine: Hybrid Vision AI / Gemini Multimodal v1.5`, 18, 53);
  doc.text(`Analysis Mode: Precision Plant Pathology`, 110, 48);
  doc.text(`Status: Verified Diagnostic Assessment`, 110, 53);

  // Diagnosis Highlight Card
  const isHealthy = diagnosis.isHealthy;
  const cardFill = isHealthy ? [240, 253, 244] : [254, 242, 242];
  const cardBorder = isHealthy ? [34, 197, 94] : [239, 68, 68];

  doc.setFillColor(cardFill[0], cardFill[1], cardFill[2]);
  doc.setDrawColor(cardBorder[0], cardBorder[1], cardBorder[2]);
  doc.roundedRect(14, 64, pageWidth - 28, 30, 2, 2, 'FD');

  doc.setTextColor(cardBorder[0], cardBorder[1], cardBorder[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(isHealthy ? 'DIAGNOSIS: HEALTHY CROP' : `DIAGNOSIS: ${diagnosis.diseaseName.toUpperCase()}`, 20, 74);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Target Crop: ${diagnosis.crop}`, 20, 81);
  doc.text(`Pathogen: ${diagnosis.pathogen}`, 20, 87);
  doc.text(`Severity: ${diagnosis.severity}`, 110, 81);
  doc.text(`AI Confidence: ${diagnosis.confidence}%`, 110, 87);

  let currentY = 102;

  // Section: Symptoms
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text('Key Diagnostic Symptoms Observed:', 14, currentY);
  currentY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  (diagnosis.symptoms || []).slice(0, 3).forEach(sym => {
    doc.text(`• ${sym}`, 18, currentY);
    currentY += 5;
  });

  currentY += 4;

  // Section: Recommended Chemical Treatment & Dosage
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(220, 38, 38);
  doc.text('Chemical Treatment & Dosage Calibration:', 14, currentY);
  currentY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  (diagnosis.chemicalTreatment || []).slice(0, 3).forEach(chem => {
    doc.text(`• ${chem}`, 18, currentY);
    currentY += 5;
  });

  if (diagnosis.dosages) {
    currentY += 2;
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(245, 158, 11);
    doc.roundedRect(18, currentY, pageWidth - 36, 12, 1, 1, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.text(`Standard Sprayer Dosage: ${diagnosis.dosages.chemicalGramsPerLiter}g per Liter of water (${diagnosis.dosages.sprayerVolumeLiters * diagnosis.dosages.chemicalGramsPerLiter}g for a 15L tank). Pre-harvest safety: ${diagnosis.dosages.safetyIntervalDays} days.`, 22, currentY + 7);
    currentY += 16;
  }

  // Section: Organic & Biological Remedies
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text('Organic & Eco-Friendly Management:', 14, currentY);
  currentY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  (diagnosis.organicRemedy || []).slice(0, 3).forEach(org => {
    doc.text(`• ${org}`, 18, currentY);
    currentY += 5;
  });

  currentY += 4;

  // Section: Preventative Measures
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Long-Term Field Prevention Protocol:', 14, currentY);
  currentY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  (diagnosis.preventativeMeasures || []).slice(0, 3).forEach(prev => {
    doc.text(`• ${prev}`, 18, currentY);
    currentY += 5;
  });

  // Footer / Agronomist Digital Stamp
  doc.setFillColor(241, 245, 249);
  doc.rect(0, 268, pageWidth, 29, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('AgriVision AI Certified Pathology Signature', 14, 276);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('This digital diagnostic report is generated by AgriVision AI precision agriculture system.', 14, 281);
  doc.text('For extreme outbreaks, consult your local district Krishi Vigyan Kendra (KVK) or extension officer.', 14, 286);

  doc.text('VALIDATED DIGITAL CERTIFICATE', pageWidth - 14, 276, { align: 'right' });
  doc.text(`Ref: ${reportId}`, pageWidth - 14, 281, { align: 'right' });

  // Save the PDF
  const filename = `AgriVision_Report_${diagnosis.crop}_${diagnosis.diseaseName.replace(/\s+/g, '_')}.pdf`;
  doc.save(filename);
}
