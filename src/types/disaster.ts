export type UserRole = 'Administrator' | 'Disaster Analyst' | 'Emergency Responder';

export type DisasterType =
  | 'Flood'
  | 'Earthquake'
  | 'Cyclone'
  | 'Landslide'
  | 'Other Natural Disaster';

export type DamageClassification =
  | 'No visible damage'
  | 'Possible minor damage'
  | 'Possible moderate damage'
  | 'Possible severe damage';

export type DetectionCategory =
  | 'People'
  | 'Vehicles'
  | 'Buildings'
  | 'Roads'
  | 'Water-affected regions'
  | 'Damaged structures'
  | 'Inaccessible areas';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ImageSourceType =
  | 'Satellite Imagery'
  | 'UAV / Drone Survey'
  | 'Aerial Photograph'
  | 'Disaster Video Frame';

export interface UserSession {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isDemo: boolean;
}

export interface CameraMetadata {
  latitude: number | null;
  longitude: number | null;
  altitudeMeters: number | null;
  headingDegrees: number | null;
  pitchDegrees: number | null;
  horizontalFovDegrees: number | null;
  imageWidth: number;
  imageHeight: number;
  gcpReferenceLat?: number | null;
  gcpReferenceLng?: number | null;
  gcpPixelX?: number | null;
  gcpPixelY?: number | null;
}

export interface Detection {
  id: string;
  category: DetectionCategory;
  label: string;
  confidence: number; // 0 to 1
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 space */
  bbox: [number, number, number, number];
  damageClassification: DamageClassification;
  latitude: number | null;
  longitude: number | null;
  georeferenced: boolean;
  accuracyStatus: 'Verified' | 'Unverified';
  positionalErrorMeters: number | null;
  notes: string;
}

export interface AgentOutput {
  id: string;
  stepOrder: number;
  name: string;
  role: string;
  status: 'Completed' | 'Pending' | 'Running' | 'Error';
  inputSummary: string;
  outputSummary: string;
  reasoningSummary: string;
  durationMs: number;
  modelUsed: string;
}

export interface RouteSuggestion {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  status: 'Suggested Route' | 'Potentially Blocked' | 'Verified Safe';
  reason: string;
  distanceKm: number;
  estimatedMinutes: number;
}

export interface ResponseAction {
  id: string;
  location: string;
  severity: PriorityLevel;
  reason: string;
  recommendedAction: string;
  priority: PriorityLevel;
  recommendedTeams: string[];
  equipment: string[];
  investigationRequired: boolean;
}

export interface AssessmentRecord {
  id: string;
  title: string;
  disasterType: DisasterType;
  locationName: string;
  capturedAt: string;
  createdAt: string;
  createdBy: string;
  imageSource: ImageSourceType;
  imageUrl: string;
  comparisonImageUrl?: string | null;
  mediaType: 'image' | 'video-frame';
  isDemoData: boolean;
  analysisMode: 'Gemini Vision + Agentic Pipeline' | 'Fallback CV Heuristic (Demo Mode)';
  overallSeverity: PriorityLevel;
  executiveSummary: string;
  limitations: string[];
  cameraMetadata: CameraMetadata;
  georeferencingSummary: {
    georeferenced: boolean;
    accuracyStatus: 'Verified' | 'Unverified';
    meanPositionalErrorMeters: number | null;
    targetMaxErrorMeters: number;
    methodDescription: string;
  };
  detections: Detection[];
  agents: AgentOutput[];
  routes: RouteSuggestion[];
  responseActions: ResponseAction[];
}

export interface SystemStatus {
  geminiConfigured: boolean;
  mapsConfigured: boolean;
  earthObservationAvailable: boolean;
  activeModel: string;
  fallbackModeActive: boolean;
  totalAssessments: number;
  demoAssessments: number;
  uploadedAssessments: number;
  nodeVersion: string;
  uptimeSeconds: number;
  environment: string;
}
