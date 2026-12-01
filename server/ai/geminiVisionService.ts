import { GoogleGenAI, Type } from '@google/genai';
import { SERVER_CONFIG } from '../config/env.ts';
import type {
  DamageClassification,
  Detection,
  DetectionCategory,
  DisasterType,
} from '../../src/types/disaster.ts';

export interface VisionAnalysisResult {
  detections: Detection[];
  visualSummary: string;
  analysisMode: 'Gemini Vision + Agentic Pipeline' | 'Fallback CV Heuristic (Demo Mode)';
  limitations: string[];
  modelError?: string;
}

const VALID_CATEGORIES: DetectionCategory[] = [
  'People',
  'Vehicles',
  'Buildings',
  'Roads',
  'Water-affected regions',
  'Damaged structures',
  'Inaccessible areas',
];

const VALID_DAMAGE: DamageClassification[] = [
  'No visible damage',
  'Possible minor damage',
  'Possible moderate damage',
  'Possible severe damage',
];

function createGeminiClient(): GoogleGenAI | null {
  if (!SERVER_CONFIG.geminiApiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: SERVER_CONFIG.geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeCategory(raw: string): DetectionCategory {
  const found = VALID_CATEGORIES.find(
    (c) => c.toLowerCase() === String(raw || '').trim().toLowerCase()
  );
  if (found) return found;
  const lower = String(raw || '').toLowerCase();
  if (lower.includes('person') || lower.includes('people') || lower.includes('human')) return 'People';
  if (lower.includes('car') || lower.includes('truck') || lower.includes('vehicle')) return 'Vehicles';
  if (lower.includes('water') || lower.includes('flood')) return 'Water-affected regions';
  if (lower.includes('damage') || lower.includes('collapse') || lower.includes('rubble')) return 'Damaged structures';
  if (lower.includes('block') || lower.includes('inaccess') || lower.includes('landslide')) return 'Inaccessible areas';
  if (lower.includes('road') || lower.includes('street') || lower.includes('highway')) return 'Roads';
  return 'Buildings';
}

function normalizeDamage(raw: string): DamageClassification {
  const found = VALID_DAMAGE.find(
    (d) => d.toLowerCase() === String(raw || '').trim().toLowerCase()
  );
  if (found) return found;
  const lower = String(raw || '').toLowerCase();
  if (lower.includes('severe') || lower.includes('collaps')) return 'Possible severe damage';
  if (lower.includes('moderate')) return 'Possible moderate damage';
  if (lower.includes('minor')) return 'Possible minor damage';
  return 'No visible damage';
}

export async function analyzeDisasterImagery(params: {
  imageBase64: string;
  mimeType: string;
  comparisonImageBase64?: string | null;
  comparisonMimeType?: string | null;
  disasterType: DisasterType;
  locationName: string;
}): Promise<VisionAnalysisResult> {
  const ai = createGeminiClient();
  if (!ai) {
    return buildFallbackVisionAnalysis(
      params.disasterType,
      params.locationName,
      'GEMINI_API_KEY is not configured in server environment.'
    );
  }

  const disasterGuidance: Record<DisasterType, string> = {
    Flood:
      'Identify visible water-affected regions, submerged or stranded vehicles, buildings surrounded by floodwater, accessible vs submerged road segments, and any visible people. Compare pre-disaster and post-disaster imagery if two images are provided.',
    Earthquake:
      'Identify visible structural collapse indicators, cracked/debris-covered buildings, rubble blocking roads, emergency or civilian vehicles, and visible people/responders.',
    Cyclone:
      'Identify visible roof/facade wind damage, downed trees or debris obstructing roads, coastal surge/water pooling, intact structures, vehicles, and people.',
    Landslide:
      'Identify visible slope failure/mudslide scar, debris-covered road segments, inaccessible zones, nearby intact or threatened buildings, vehicles, and people.',
    'Other Natural Disaster':
      'Identify visible hazard-affected areas, damaged structures, blocked roads, vehicles, buildings, and people.',
  };

  const parts: Array<
    { inlineData: { mimeType: string; data: string } } | { text: string }
  > = [
    {
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64,
      },
    },
  ];

  if (params.comparisonImageBase64 && params.comparisonMimeType) {
    parts.push({
      inlineData: {
        mimeType: params.comparisonMimeType,
        data: params.comparisonImageBase64,
      },
    });
  }

  const promptText = `You are a disaster remote-sensing computer vision analyzer inspecting aerial/satellite/UAV imagery for ${params.disasterType} at "${params.locationName}".
${params.comparisonImageBase64 ? 'Two images are provided: Image 1 is POST-DISASTER and Image 2 is PRE-DISASTER baseline. Compare visible changes.' : 'One post-disaster image is provided.'}

Task:
1. Detect up to 16 salient visual elements across ONLY these categories:
   "People", "Vehicles", "Buildings", "Roads", "Water-affected regions", "Damaged structures", "Inaccessible areas".
2. Return normalized bounding boxes [ymin, xmin, ymax, xmax] scaled 0 to 1000.
3. For each detection, provide an explainable damageClassification strictly from:
   "No visible damage", "Possible minor damage", "Possible moderate damage", "Possible severe damage".
   IMPORTANT: Never claim ordinary optical imagery proves hidden internal structural integrity; qualify visible indicators honestly.
4. ${disasterGuidance[params.disasterType]}
5. Provide a concise visualSummary and a list of honest limitations (e.g., nadir occlusion, shadow, tree canopy, or lack of structural engineering inspection).`;

  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model: SERVER_CONFIG.geminiModel,
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            visualSummary: { type: Type.STRING },
            limitations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            detections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  label: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  ymin: { type: Type.INTEGER },
                  xmin: { type: Type.INTEGER },
                  ymax: { type: Type.INTEGER },
                  xmax: { type: Type.INTEGER },
                  damageClassification: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const rawDetections = Array.isArray(parsed.detections) ? parsed.detections : [];

    const detections: Detection[] = rawDetections.slice(0, 20).map((d: any, idx: number) => {
      const ymin = Math.max(0, Math.min(990, Number(d.ymin) || 100));
      const xmin = Math.max(0, Math.min(990, Number(d.xmin) || 100));
      const ymax = Math.max(ymin + 10, Math.min(1000, Number(d.ymax) || ymin + 80));
      const xmax = Math.max(xmin + 10, Math.min(1000, Number(d.xmax) || xmin + 80));
      const rawConf = Number(d.confidence);
      const confidence = Number.isFinite(rawConf)
        ? Math.max(0.1, Math.min(0.99, rawConf > 1 ? rawConf / 100 : rawConf))
        : 0.78;

      return {
        id: `det_${idx + 1}`,
        category: normalizeCategory(d.category),
        label: String(d.label || d.category || 'Detected object').slice(0, 64),
        confidence: Number(confidence.toFixed(2)),
        bbox: [Math.round(ymin), Math.round(xmin), Math.round(ymax), Math.round(xmax)],
        damageClassification: normalizeDamage(d.damageClassification),
        latitude: null,
        longitude: null,
        georeferenced: false,
        accuracyStatus: 'Unverified',
        positionalErrorMeters: null,
        notes: String(d.notes || 'Identified via aerial visual inspection.'),
      };
    });

    const limitations = Array.isArray(parsed.limitations) && parsed.limitations.length > 0
      ? parsed.limitations.map(String)
      : [
          'Visual inspection from optical imagery only indicates surface-level damage indicators and cannot certify internal structural safety.',
          'Tree canopy, shadows, or nadir camera angles may occlude people or lower-story damage.',
        ];

    return {
      detections,
      visualSummary:
        String(parsed.visualSummary || '').trim() ||
        `Analyzed ${params.disasterType} imagery for ${params.locationName} with ${detections.length} visual detections.`,
      analysisMode: 'Gemini Vision + Agentic Pipeline',
      limitations,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini Vision request failed';
    return buildFallbackVisionAnalysis(params.disasterType, params.locationName, msg);
  }
}

function buildFallbackVisionAnalysis(
  disasterType: DisasterType,
  locationName: string,
  reason: string
): VisionAnalysisResult {
  // Transparently labeled Demo Mode fallback — never claims real AI detection
  const detections: Detection[] = [
    {
      id: 'demo_det_1',
      category: disasterType === 'Flood' ? 'Water-affected regions' : 'Damaged structures',
      label: `Demo Zone: ${disasterType} Impact Sector (Fallback)`,
      confidence: 0.74,
      bbox: [220, 180, 620, 680],
      damageClassification: 'Possible moderate damage',
      latitude: null,
      longitude: null,
      georeferenced: false,
      accuracyStatus: 'Unverified',
      positionalErrorMeters: null,
      notes: 'Fallback demonstration bounding region generated because live model inference was unavailable.',
    },
    {
      id: 'demo_det_2',
      category: 'Roads',
      label: 'Primary Access Corridor (Fallback)',
      confidence: 0.71,
      bbox: [640, 120, 840, 860],
      damageClassification: 'Possible minor damage',
      latitude: null,
      longitude: null,
      georeferenced: false,
      accuracyStatus: 'Unverified',
      positionalErrorMeters: null,
      notes: 'Requires live Gemini Vision or field verification to confirm route clearance.',
    },
  ];

  return {
    detections,
    visualSummary: `[Fallback Demo Mode] Live AI model could not be reached (${reason}). Showing baseline structural template for ${disasterType} at ${locationName}.`,
    analysisMode: 'Fallback CV Heuristic (Demo Mode)',
    limitations: [
      `Fallback Demo Mode active: ${reason}`,
      'Detections shown in Fallback Demo Mode are structural placeholders and not live computer-vision inference.',
    ],
    modelError: reason,
  };
}
