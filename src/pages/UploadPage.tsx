import { Film, Image as ImageIcon, Play, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { analyzeDisasterUpload } from '../lib/apiClient.ts';
import type {
  AssessmentRecord,
  DisasterType,
  ImageSourceType,
} from '../types/disaster.ts';

interface UploadPageProps {
  onAssessmentCreated: (record: AssessmentRecord) => void;
}

const SAMPLE_SCENARIOS: Array<{
  label: string;
  disasterType: DisasterType;
  locationName: string;
  imageUrl: string;
  imageSource: ImageSourceType;
  lat: string;
  lng: string;
  alt: string;
}> = [
  {
    label: 'Flood Aerial (Riverside)',
    disasterType: 'Flood',
    locationName: 'Richmond Riverside Sector, TX',
    imageUrl: '/src/assets/images/sample_flood_aerial_1796111086230.jpg',
    imageSource: 'UAV / Drone Survey',
    lat: '29.5822',
    lng: '-95.7607',
    alt: '135',
  },
  {
    label: 'Earthquake Urban Collapse',
    disasterType: 'Earthquake',
    locationName: 'Metro Central Block 14, CA',
    imageUrl: '/src/assets/images/sample_earthquake_uav_1796111088881.jpg',
    imageSource: 'UAV / Drone Survey',
    lat: '34.0522',
    lng: '-118.2437',
    alt: '95',
  },
  {
    label: 'Cyclone Coastal Damage',
    disasterType: 'Cyclone',
    locationName: 'Port Haven Coastline, FL',
    imageUrl: '/src/assets/images/sample_cyclone_coast_1796111088291.jpg',
    imageSource: 'Aerial Photograph',
    lat: '27.2730',
    lng: '-80.2054',
    alt: '280',
  },
  {
    label: 'Landslide Mountain Road',
    disasterType: 'Landslide',
    locationName: 'Ridgecrest Mountain Pass, TW',
    imageUrl: '/src/assets/images/sample_landslide_slope_1796111088060.jpg',
    imageSource: 'UAV / Drone Survey',
    lat: '25.0912',
    lng: '121.5598',
    alt: '160',
  },
];

async function extractVideoKeyframe(file: File): Promise<{
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    const objUrl = URL.createObjectURL(file);
    video.src = objUrl;

    video.onloadeddata = () => {
      video.currentTime = Math.min(1.0, (video.duration || 2) * 0.25);
    };

    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Canvas unavailable for video frame sampling'));
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objUrl);
          if (!blob) {
            reject(new Error('Failed to sample frame from video'));
            return;
          }
          resolve({
            blob,
            previewUrl: URL.createObjectURL(blob),
            width: canvas.width,
            height: canvas.height,
          });
        },
        'image/jpeg',
        0.92
      );
    };

    video.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Could not decode uploaded video file.'));
    };
  });
}

export function UploadPage({ onAssessmentCreated }: UploadPageProps) {
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [primaryPreview, setPrimaryPreview] = useState<string>('');
  const [sampleImageUrl, setSampleImageUrl] = useState<string>('');
  const [comparisonFile, setComparisonFile] = useState<File | null>(null);
  const [comparisonPreview, setComparisonPreview] = useState<string>('');
  const [mediaType, setMediaType] = useState<'image' | 'video-frame'>('image');
  const [imageDims, setImageDims] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });

  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>('Flood');
  const [locationName, setLocationName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [capturedAt, setCapturedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [imageSource, setImageSource] = useState<ImageSourceType>('UAV / Drone Survey');

  // Optional Camera / GNSS & GCP metadata
  const [altitudeMeters, setAltitudeMeters] = useState('140');
  const [headingDegrees, setHeadingDegrees] = useState('0');
  const [pitchDegrees, setPitchDegrees] = useState('80');
  const [horizontalFovDegrees, setHorizontalFovDegrees] = useState('78');
  const [gcpLat, setGcpLat] = useState('');
  const [gcpLng, setGcpLng] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePrimaryFileChange = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setSampleImageUrl('');

    if (file.type.startsWith('video/')) {
      try {
        const frame = await extractVideoKeyframe(file);
        const frameFile = new File([frame.blob], `${file.name}_keyframe.jpg`, {
          type: 'image/jpeg',
        });
        setPrimaryFile(frameFile);
        setPrimaryPreview(frame.previewUrl);
        setMediaType('video-frame');
        setImageSource('Disaster Video Frame');
        setImageDims({ w: frame.width, h: frame.height });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Video sampling failed.');
      }
      return;
    }

    if (file.name.toLowerCase().endsWith('.geojson') || file.type === 'application/geo+json') {
      try {
        const text = await file.text();
        const gj = JSON.parse(text);
        const coords = gj?.features?.[0]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          setLongitude(String(coords[0]));
          setLatitude(String(coords[1]));
        }
        setError('Loaded GeoJSON coordinates into GNSS fields. Please attach imagery to run vision assessment.');
      } catch {
        setError('Could not parse GeoJSON file.');
      }
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImageDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;

    setPrimaryFile(file);
    setPrimaryPreview(url);
    setMediaType('image');
  };

  const handleComparisonFileChange = (file: File | null) => {
    if (!file) return;
    setComparisonFile(file);
    setComparisonPreview(URL.createObjectURL(file));
  };

  const loadSampleScenario = (s: (typeof SAMPLE_SCENARIOS)[number]) => {
    setPrimaryFile(null);
    setSampleImageUrl(s.imageUrl);
    setPrimaryPreview(s.imageUrl);
    setMediaType('image');
    setDisasterType(s.disasterType);
    setLocationName(s.locationName);
    setTitle(`${s.disasterType} Live AI Assessment — ${s.locationName}`);
    setImageSource(s.imageSource);
    setLatitude(s.lat);
    setLongitude(s.lng);
    setAltitudeMeters(s.alt);
    setImageDims({ w: 1408, h: 792 });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryFile && !sampleImageUrl) {
      setError('Please upload an image/video or choose a sample disaster scene.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const fd = new FormData();
      if (primaryFile) fd.append('image', primaryFile);
      else fd.append('sampleImageUrl', sampleImageUrl);

      if (comparisonFile) fd.append('comparisonImage', comparisonFile);

      fd.append('title', title || `${disasterType} Assessment — ${locationName || 'Survey Area'}`);
      fd.append('disasterType', disasterType);
      fd.append('locationName', locationName || 'Survey Sector');
      fd.append('capturedAt', new Date(capturedAt).toISOString());
      fd.append('imageSource', imageSource);
      fd.append('mediaType', mediaType);
      fd.append('latitude', latitude);
      fd.append('longitude', longitude);
      fd.append('altitudeMeters', altitudeMeters);
      fd.append('headingDegrees', headingDegrees);
      fd.append('pitchDegrees', pitchDegrees);
      fd.append('horizontalFovDegrees', horizontalFovDegrees);
      fd.append('imageWidth', String(imageDims.w));
      fd.append('imageHeight', String(imageDims.h));

      if (gcpLat && gcpLng) {
        fd.append('gcpReferenceLat', gcpLat);
        fd.append('gcpReferenceLng', gcpLng);
        fd.append('gcpPixelX', '500');
        fd.append('gcpPixelY', '500');
      }

      const record = await analyzeDisasterUpload(fd);
      onAssessmentCreated(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assessment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Disaster Data Upload & Ingestion
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload satellite, drone/UAV, aerial photography, or disaster video frames with GNSS and
          camera orientation metadata.
        </p>
      </div>

      {/* Quick Sample Scenarios */}
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-slate-800">
            Quick-Load Sample Disaster Imagery (for Live Gemini AI Testing)
          </span>
          <span className="text-[11px] text-slate-500">
            Click any scenario to populate imagery and GNSS telemetry
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SAMPLE_SCENARIOS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => loadSampleScenario(s)}
              className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                sampleImageUrl === s.imageUrl
                  ? 'border-teal-600 bg-teal-50/70'
                  : 'border-slate-200 hover:border-slate-300 bg-slate-50'
              }`}
            >
              <div className="font-semibold text-slate-900">{s.label}</div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">{s.locationName}</div>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: File Upload & Previews */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Primary Post-Disaster Imagery or Video
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-teal-600 rounded-lg p-6 cursor-pointer bg-slate-50 transition-colors">
              <UploadCloud className="w-8 h-8 text-teal-700 mb-2" />
              <span className="text-xs font-semibold text-slate-800">
                Click to select JPG, PNG, WEBP, MP4 video, or GeoJSON
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Video files automatically sample a keyframe for computer vision analysis
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.mp4,.geojson"
                onChange={(e) => handlePrimaryFileChange(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            {primaryPreview && (
              <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden bg-slate-950">
                <div className="px-3 py-1.5 bg-slate-900 text-[11px] text-slate-300 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    {mediaType === 'video-frame' ? (
                      <Film className="w-3.5 h-3.5 text-teal-400" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
                    )}
                    {primaryFile ? primaryFile.name : 'Sample Imagery Loaded'}
                  </span>
                  <span className="font-mono">
                    {imageDims.w}×{imageDims.h}px
                  </span>
                </div>
                <img
                  src={primaryPreview}
                  alt="Uploaded disaster preview"
                  className="w-full max-h-64 object-contain"
                />
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <label className="block text-sm font-semibold text-slate-900 mb-1">
              Optional Pre-Disaster Baseline Image (Change / Flood Comparison)
            </label>
            <p className="text-xs text-slate-500 mb-3">
              Attach a pre-event image of the same sector to compare inundation or structural changes.
            </p>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => handleComparisonFileChange(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-slate-50 hover:file:bg-slate-100"
            />
            {comparisonPreview && (
              <img
                src={comparisonPreview}
                alt="Pre-disaster comparison preview"
                className="mt-3 w-full max-h-40 object-contain rounded border border-slate-200 bg-slate-950"
              />
            )}
          </div>
        </div>

        {/* Right: Metadata & Start Assessment */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Incident & Sensor Metadata
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assessment Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Downtown River Embankment Flood Check"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Disaster Type
              </label>
              <select
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Flood">Flood</option>
                <option value="Earthquake">Earthquake</option>
                <option value="Cyclone">Cyclone</option>
                <option value="Landslide">Landslide</option>
                <option value="Other Natural Disaster">Other Natural Disaster</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Image Source
              </label>
              <select
                value={imageSource}
                onChange={(e) => setImageSource(e.target.value as ImageSourceType)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="UAV / Drone Survey">UAV / Drone Survey</option>
                <option value="Satellite Imagery">Satellite Imagery</option>
                <option value="Aerial Photograph">Aerial Photograph</option>
                <option value="Disaster Video Frame">Disaster Video Frame</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location Name
              </label>
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="City / Sector / Region"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Capture Date & Time
              </label>
              <input
                type="datetime-local"
                value={capturedAt}
                onChange={(e) => setCapturedAt(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sensor GNSS Latitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="29.5822"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sensor GNSS Longitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="-95.7607"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <div className="text-xs font-semibold text-slate-800 mb-2">
              Camera Intrinsics & Optional Ground Control Point (GCP)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Altitude (m)</label>
                <input
                  type="number"
                  value={altitudeMeters}
                  onChange={(e) => setAltitudeMeters(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Heading (°)</label>
                <input
                  type="number"
                  value={headingDegrees}
                  onChange={(e) => setHeadingDegrees(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Pitch (90°=Nadir)</label>
                <input
                  type="number"
                  value={pitchDegrees}
                  onChange={(e) => setPitchDegrees(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">HFOV (°)</label>
                <input
                  type="number"
                  value={horizontalFovDegrees}
                  onChange={(e) => setHorizontalFovDegrees(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  GCP Validation Lat (Optional)
                </label>
                <input
                  type="number"
                  step="any"
                  value={gcpLat}
                  onChange={(e) => setGcpLat(e.target.value)}
                  placeholder="For <=10m accuracy check"
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  GCP Validation Lng (Optional)
                </label>
                <input
                  type="number"
                  step="any"
                  value={gcpLng}
                  onChange={(e) => setGcpLng(e.target.value)}
                  placeholder="For <=10m accuracy check"
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            <Play className="w-4 h-4 fill-current" />
            {submitting ? 'Running Vision & 6-Agent Pipeline...' : 'START ASSESSMENT'}
          </button>
        </div>
      </form>
    </div>
  );
}
