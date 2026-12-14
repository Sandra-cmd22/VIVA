/** Banner principal da Home (carrossel). */
export const EVENT_HOME_BANNER_ASPECT = 16 / 7;
/** Proporção exportada e das prévias (banner + arquivo salvo). */
export const EVENT_COVER_ASPECT = EVENT_HOME_BANNER_ASPECT;
export const EVENT_COVER_EXPORT_WIDTH = 1920;
export const EVENT_COVER_EXPORT_HEIGHT = 840;
export const EVENT_COVER_JPEG_QUALITY = 0.92;
export const COVER_CROP_ZOOM_MIN = 1;
export const COVER_CROP_ZOOM_MAX = 2.5;

export type CoverCropTransform = {
  zoom: number;
  /** Canto superior esquerdo da imagem, em px da moldura de exportação (1920×840). */
  offsetX: number;
  offsetY: number;
};

/** @deprecated use CoverCropTransform */
export type CoverCropFocus = CoverCropTransform;

export const DEFAULT_COVER_CROP: CoverCropTransform = { zoom: 1, offsetX: 0, offsetY: 0 };

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function cropMetrics(
  iw: number,
  ih: number,
  zoom: number,
  cropW = EVENT_COVER_EXPORT_WIDTH,
  cropH = EVENT_COVER_EXPORT_HEIGHT,
) {
  const z = clamp(zoom, COVER_CROP_ZOOM_MIN, COVER_CROP_ZOOM_MAX);
  const baseScale = Math.max(cropW / iw, cropH / ih);
  const scale = baseScale * z;
  const displayW = iw * scale;
  const displayH = ih * scale;
  const minX = Math.min(0, cropW - displayW);
  const maxX = 0;
  const minY = Math.min(0, cropH - displayH);
  const maxY = 0;
  return { scale, displayW, displayH, minX, maxX, minY, maxY, cropW, cropH, zoom: z };
}

export function centerCoverCrop(
  iw: number,
  ih: number,
  zoom = COVER_CROP_ZOOM_MIN,
): CoverCropTransform {
  const m = cropMetrics(iw, ih, zoom);
  return clampCoverCrop(
    {
      zoom: m.zoom,
      offsetX: (m.cropW - m.displayW) / 2,
      offsetY: (m.cropH - m.displayH) / 2,
    },
    iw,
    ih,
  );
}

export function clampCoverCrop(
  transform: CoverCropTransform,
  iw: number,
  ih: number,
): CoverCropTransform {
  const m = cropMetrics(iw, ih, transform.zoom);
  return {
    zoom: m.zoom,
    offsetX: clamp(transform.offsetX, m.minX, m.maxX),
    offsetY: clamp(transform.offsetY, m.minY, m.maxY),
  };
}

export function panCoverCrop(
  transform: CoverCropTransform,
  iw: number,
  ih: number,
  deltaCropX: number,
  deltaCropY: number,
): CoverCropTransform {
  return clampCoverCrop(
    {
      zoom: transform.zoom,
      offsetX: transform.offsetX + deltaCropX,
      offsetY: transform.offsetY + deltaCropY,
    },
    iw,
    ih,
  );
}

export function zoomCoverCrop(
  transform: CoverCropTransform,
  iw: number,
  ih: number,
  nextZoom: number,
): CoverCropTransform {
  const m0 = cropMetrics(iw, ih, transform.zoom);
  const focalX = (-transform.offsetX + m0.cropW / 2) / m0.scale;
  const focalY = (-transform.offsetY + m0.cropH / 2) / m0.scale;
  const m1 = cropMetrics(iw, ih, nextZoom);
  return clampCoverCrop(
    {
      zoom: m1.zoom,
      offsetX: m1.cropW / 2 - focalX * m1.scale,
      offsetY: m1.cropH / 2 - focalY * m1.scale,
    },
    iw,
    ih,
  );
}

export function coverCropSourceRect(iw: number, ih: number, transform: CoverCropTransform) {
  const t = clampCoverCrop(transform, iw, ih);
  const m = cropMetrics(iw, ih, t.zoom);
  const sw = m.cropW / m.scale;
  const sh = m.cropH / m.scale;
  const sx = clamp(-t.offsetX / m.scale, 0, Math.max(0, iw - sw));
  const sy = clamp(-t.offsetY / m.scale, 0, Math.max(0, ih - sh));
  return { sx, sy, sw, sh };
}

/** Posição de foco para `object-position` (cartões 16:9 usam o mesmo centro). */
export function coverCropObjectPosition(iw: number, ih: number, transform: CoverCropTransform) {
  const { sx, sy, sw, sh } = coverCropSourceRect(iw, ih, transform);
  const x = ((sx + sw / 2) / iw) * 100;
  const y = ((sy + sh / 2) / ih) * 100;
  return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
}

export function frameToExportScale(frameW: number, frameH: number) {
  return {
    x: frameW / EVENT_COVER_EXPORT_WIDTH,
    y: frameH / EVENT_COVER_EXPORT_HEIGHT,
  };
}

export function coverCropPreviewTransform(
  frameW: number,
  frameH: number,
  iw: number,
  ih: number,
  transform: CoverCropTransform,
) {
  const m = cropMetrics(iw, ih, transform.zoom, EVENT_COVER_EXPORT_WIDTH, EVENT_COVER_EXPORT_HEIGHT);
  const { x: sx, y: sy } = frameToExportScale(frameW, frameH);
  return {
    width: m.displayW * sx,
    height: m.displayH * sy,
    left: transform.offsetX * sx,
    top: transform.offsetY * sy,
  };
}

export async function renderEventCoverFile(
  source: CanvasImageSource & { width?: number; height?: number },
  iw: number,
  ih: number,
  transform: CoverCropTransform,
  fileName: string,
): Promise<File> {
  const { sx, sy, sw, sh } = coverCropSourceRect(iw, ih, transform);
  const canvas = document.createElement("canvas");
  canvas.width = EVENT_COVER_EXPORT_WIDTH;
  canvas.height = EVENT_COVER_EXPORT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível preparar a imagem.");
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", EVENT_COVER_JPEG_QUALITY),
  );
  if (!blob) throw new Error("Não foi possível gerar a capa.");
  const base = fileName.replace(/\.[^.]+$/, "") || "capa";
  return new File([blob], `${base}-capa.jpg`, { type: "image/jpeg" });
}