import type { Detection, DetectionCategory } from '../types/disaster.ts';

export const CATEGORY_COLOR_MAP: Record<DetectionCategory, string> = {
  People: '#DC2626', // Crimson
  Vehicles: '#D97706', // Amber
  Buildings: '#0284C7', // Sky Blue
  Roads: '#0D9488', // Teal
  'Water-affected regions': '#2563EB', // Deep Blue
  'Damaged structures': '#EA580C', // Orange
  'Inaccessible areas': '#991B1B', // Dark Red
};

export async function renderAnnotatedImageBlob(
  imageUrl: string,
  detections: Detection[],
  visibleCategories?: Set<DetectionCategory>
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1280;
      canvas.height = img.naturalHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const filtered = visibleCategories
        ? detections.filter((d) => visibleCategories.has(d.category))
        : detections;

      const strokeBase = Math.max(2, Math.round(canvas.width / 420));
      const fontSize = Math.max(12, Math.round(canvas.width / 75));
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;

      for (const det of filtered) {
        const [ymin, xmin, ymax, xmax] = det.bbox;
        const x = (xmin / 1000) * canvas.width;
        const y = (ymin / 1000) * canvas.height;
        const w = ((xmax - xmin) / 1000) * canvas.width;
        const h = ((ymax - ymin) / 1000) * canvas.height;
        const color = CATEGORY_COLOR_MAP[det.category] || '#0D9488';

        // Translucent fill
        ctx.fillStyle = `${color}22`;
        ctx.fillRect(x, y, w, h);

        // Crisp bounding box
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeBase;
        ctx.strokeRect(x, y, w, h);

        // Label header
        const text = `${det.category} ${(det.confidence * 100).toFixed(0)}%`;
        const metrics = ctx.measureText(text);
        const padX = 6;
        const boxH = fontSize + 8;
        const labelY = y - boxH > 0 ? y - boxH : y;

        ctx.fillStyle = color;
        ctx.fillRect(x, labelY, metrics.width + padX * 2, boxH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(text, x + padX, labelY + fontSize + 1);
      }

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode annotated PNG'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Could not load image for annotation export'));
    img.src = imageUrl;
  });
}

export async function downloadAnnotatedImage(
  imageUrl: string,
  detections: Detection[],
  filename: string,
  visibleCategories?: Set<DetectionCategory>
): Promise<void> {
  const blob = await renderAnnotatedImageBlob(imageUrl, detections, visibleCategories);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
