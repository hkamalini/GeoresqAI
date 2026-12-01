import { jsPDF } from 'jspdf';
import type { AssessmentRecord } from '../types/disaster.ts';

export function downloadAssessmentPdf(assessment: AssessmentRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxTextWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += 16;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y - 10, pageWidth - margin, y - 10);
  };

  const writeParagraph = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, maxTextWidth) as string[];
    ensureSpace(lines.length * (fontSize + 4) + 6);
    doc.text(lines, margin, y);
    y += lines.length * (fontSize + 3.5) + 6;
  };

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('DisasterGuardAI — Emergency Assessment Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${assessment.disasterType} | ${assessment.locationName} | Priority: ${assessment.overallSeverity}`,
    margin,
    50
  );
  y = 92;

  writeHeading('1. Disaster & Acquisition Metadata');
  writeParagraph(
    `Assessment ID: ${assessment.id} | Source: ${assessment.imageSource} | Dataset Origin: ${
      assessment.isDemoData ? 'Demonstration Dataset' : 'Uploaded User Analysis'
    }\nAnalysis Mode: ${assessment.analysisMode}\nCaptured: ${assessment.capturedAt} | Created By: ${assessment.createdBy}`
  );

  writeHeading('2. Executive Situation Summary');
  writeParagraph(assessment.executiveSummary);

  writeHeading('3. Geospatial & Accuracy Verification');
  writeParagraph(
    `Georeferenced: ${assessment.georeferencingSummary.georeferenced ? 'Yes' : 'No (Pixel-space only)'} | ` +
      `Accuracy Status: ${assessment.georeferencingSummary.accuracyStatus} | ` +
      `Measured Mean Positional Error: ${
        assessment.georeferencingSummary.meanPositionalErrorMeters !== null
          ? `${assessment.georeferencingSummary.meanPositionalErrorMeters}m (Target <= ${assessment.georeferencingSummary.targetMaxErrorMeters}m)`
          : 'Unverified (No GCP validation points supplied)'
      }\n${assessment.georeferencingSummary.methodDescription}`
  );

  writeHeading(`4. Visual Detections & Damage Indicators (${assessment.detections.length})`);
  assessment.detections.forEach((d, idx) => {
    const coords =
      d.latitude !== null && d.longitude !== null
        ? `${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}`
        : 'Ungeoreferenced';
    writeParagraph(
      `${idx + 1}. [${d.category}] ${d.label} — Conf: ${(d.confidence * 100).toFixed(0)}% | Damage: ${d.damageClassification} | Coords: ${coords}\n   Note: ${d.notes}`,
      9
    );
  });

  writeHeading('5. Prioritized Emergency Response Actions');
  assessment.responseActions.forEach((ra, idx) => {
    writeParagraph(
      `${idx + 1}. ${ra.location} [Priority: ${ra.priority} | Severity: ${ra.severity}]\n   Reason: ${ra.reason}\n   Action: ${ra.recommendedAction}\n   Teams: ${ra.recommendedTeams.join(', ')} | Equipment: ${ra.equipment.join(', ')}`,
      9
    );
  });

  writeHeading('6. Route Corridor Assessment');
  assessment.routes.forEach((r, idx) => {
    writeParagraph(
      `${idx + 1}. ${r.name} — Status: ${r.status} (${r.distanceKm.toFixed(1)} km, ~${r.estimatedMinutes} min)\n   ${r.reason}`,
      9
    );
  });

  writeHeading('7. Multi-Agent Workflow Outputs');
  assessment.agents.forEach((ag) => {
    writeParagraph(
      `Step ${ag.stepOrder} — ${ag.name} (${ag.status}): ${ag.outputSummary}\n   Reasoning: ${ag.reasoningSummary}`,
      8.8
    );
  });

  writeHeading('8. Limitations & Confidence Caveats');
  assessment.limitations.forEach((lim) => {
    writeParagraph(`• ${lim}`, 9);
  });

  doc.save(`${assessment.id}_report.pdf`);
}
