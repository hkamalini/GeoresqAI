# DisasterGuardAI

**Agentic AI-Powered Disaster Assessment & Emergency Response Platform**

DisasterGuardAI analyzes aerial, UAV/drone, satellite, and disaster video frames to detect affected people, vehicles, buildings, roads, floodwater, and structural damage indicators, project detections onto real-world coordinates, orchestrate a six-agent reasoning pipeline, and generate actionable emergency response plans and exports.

---

## Core Capabilities

- **Role-Based Access & Authentication (`scrypt` + HMAC-SHA256)**: Operator sign-in, account registration, role selection (`Administrator`, `Disaster Analyst`, `Emergency Responder`), and one-click Demo Access.
- **Multi-Modal Upload & Video Frame Sampling**: Accepts `JPG`, `JPEG`, `PNG`, `WEBP`, `MP4` (automatic client-side keyframe extraction), `GeoJSON` coordinates, optional pre-disaster comparison imagery, and GNSS/camera intrinsics.
- **Computer Vision & Explainable Damage Assessment**: Uses Gemini Vision (`gemini-4-hydrogen`) on the server to classify detections (`People`, `Vehicles`, `Buildings`, `Roads`, `Water-affected regions`, `Damaged structures`, `Inaccessible areas`) with explainable surface-damage classifications and explicit visual limitations. Includes a clearly labeled Fallback Demo Mode if API credentials are unavailable.
- **Six-Agent Modular Workflow**:
  1. Image Interpretation Agent
  2. Damage Assessment Agent
  3. Spatial Reasoning Agent
  4. Prioritization Agent
  5. Emergency Planning Agent
  6. Report Generation Agent
- **Geospatial Intelligence & Honest Accuracy Reporting**: Projects pixel bounding boxes to WGS84 coordinates using GNSS + pinhole camera intrinsics (altitude, heading, pitch, HFOV) without assuming pixel coordinates equal geographic coordinates. Reports positional error in meters only when Ground Control Points (GCPs) are supplied (target `<= 10m`), otherwise clearly marks accuracy as `Unverified`.
- **Google Maps Platform + Offline Fallback**: Uses `@vis.gl/react-google-maps` (`AdvancedMarker`, `Pin`, `InfoWindow`, `Routes API`) with automatic fallback to an interactive WGS84 vector grid when offline or unconfigured.
- **Reports & Exports**: Downloadable **CSV**, **GeoJSON**, **PDF**, and **Annotated PNG**.

---

## Local Setup & Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and add your keys:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Server-side Gemini API key (optional; falls back cleanly to Demo Mode if omitted).
   - `VITE_GOOGLE_MAPS_API_KEY`: Google Maps Platform browser key (optional; falls back cleanly to Offline WGS84 Grid if omitted).

3. **Run the development server (port 3000)**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Run automated tests & typecheck**
   ```bash
   npm test
   npm run lint
   ```

---

## Google Cloud Run Deployment

Build and deploy directly using the included `Dockerfile`:

```bash
# 1. Build production bundle locally (optional verification)
npm run build

# 2. Deploy to Google Cloud Run
gcloud run deploy disasterguard-ai \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars "NODE_ENV=production" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

Health check endpoint: `GET /api/health`
