import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import {
  COVER_CROP_ZOOM_MAX,
  COVER_CROP_ZOOM_MIN,
  DEFAULT_COVER_CROP,
  type CoverCropTransform,
  centerCoverCrop,
  coverCropPreviewTransform,
  coverCropSourceRect,
  frameToExportScale,
  panCoverCrop,
  renderEventCoverFile,
  zoomCoverCrop,
} from "../lib/eventCoverCrop";

type Props = {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onConfirm: (file: File, previewUrl: string) => void;
};

const KEYBOARD_STEP_PX = 5;

export function CoverCropModal({ open, file, onClose, onConfirm }: Props) {
  const titleId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [transform, setTransform] = useState<CoverCropTransform>(DEFAULT_COVER_CROP);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ px: number; py: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      setFrameSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, sourceUrl]);

  useEffect(() => {
    if (!open || !file) {
      setSourceUrl(null);
      setNatural(null);
      setTransform(DEFAULT_COVER_CROP);
      setLoadError(null);
      return;
    }
    setLoadError(null);
    setTransform(DEFAULT_COVER_CROP);
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [open, file]);

  const applyPanScreen = useCallback(
    (dxScreen: number, dyScreen: number) => {
      if (!natural || frameSize.w < 1) return;
      const { x: scaleX, y: scaleY } = frameToExportScale(frameSize.w, frameSize.h);
      const deltaCropX = dxScreen / scaleX;
      const deltaCropY = dyScreen / scaleY;
      setTransform((prev) => panCoverCrop(prev, natural.w, natural.h, deltaCropX, deltaCropY));
    },
    [natural, frameSize.w, frameSize.h],
  );

  const onImageLoad = () => {
    const img = imgRef.current;
    if (!img?.naturalWidth) {
      setLoadError("Não foi possível abrir esta imagem. Tente JPG ou PNG.");
      return;
    }
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    setNatural({ w, h });
    setTransform(centerCoverCrop(w, h, COVER_CROP_ZOOM_MIN));
  };

  const center = () => {
    if (!natural) return;
    setTransform(centerCoverCrop(natural.w, natural.h, transform.zoom));
  };

  const resetAll = () => {
    if (!natural) return;
    setTransform(centerCoverCrop(natural.w, natural.h, COVER_CROP_ZOOM_MIN));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!natural) return;
    setDragging(true);
    dragRef.current = { px: e.clientX, py: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    stageRef.current?.focus();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!natural || !dragRef.current) return;
    const dxScreen = e.clientX - dragRef.current.px;
    const dyScreen = e.clientY - dragRef.current.py;
    dragRef.current = { px: e.clientX, py: e.clientY };
    applyPanScreen(dxScreen, dyScreen);
  };

  const endDrag = (e: React.PointerEvent) => {
    dragRef.current = null;
    setDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* já liberado */
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!natural) return;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -KEYBOARD_STEP_PX;
    if (e.key === "ArrowRight") dx = KEYBOARD_STEP_PX;
    if (e.key === "ArrowUp") dy = -KEYBOARD_STEP_PX;
    if (e.key === "ArrowDown") dy = KEYBOARD_STEP_PX;
    if (dx === 0 && dy === 0) return;
    e.preventDefault();
    applyPanScreen(dx, dy);
  };

  const confirm = useCallback(async () => {
    const img = imgRef.current;
    if (!file || !img || !natural) return;
    setBusy(true);
    try {
      const cropped = await renderEventCoverFile(img, natural.w, natural.h, transform, file.name);
      const previewUrl = URL.createObjectURL(cropped);
      onConfirm(cropped, previewUrl);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Falha ao recortar a imagem.");
    } finally {
      setBusy(false);
    }
  }, [file, transform, natural, onConfirm]);

  if (!open || !file) return null;

  const imageStyle =
    natural && frameSize.w > 0
      ? (() => {
          const t = coverCropPreviewTransform(
            frameSize.w,
            frameSize.h,
            natural.w,
            natural.h,
            transform,
          );
          return {
            width: t.width,
            height: t.height,
            transform: `translate(${t.left}px, ${t.top}px)`,
          };
        })()
      : undefined;

  return (
    <div
      className="auth-overlay cover-crop-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-modal cover-crop-modal">
        <button type="button" className="auth-close" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
        <h2 id={titleId}>Ajustar capa do evento</h2>
        <p className="cover-crop-lead">
          Arraste ou use as setas do teclado. O arquivo salvo é o recorte real em{" "}
          <strong>1920×840 (16:7)</strong> — o mesmo pixel aparece no banner e nos cartões.
        </p>

        <div
          ref={stageRef}
          className={`cover-crop-stage${dragging ? " cover-crop-stage--dragging" : ""}`}
          tabIndex={0}
          role="application"
          aria-label="Área de recorte da capa"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        >
          {sourceUrl && (
            <img
              ref={imgRef}
              src={sourceUrl}
              alt=""
              className="cover-crop-image"
              style={imageStyle}
              onLoad={onImageLoad}
              draggable={false}
            />
          )}
          <div className="cover-crop-thirds" aria-hidden />
          <div className="cover-crop-frame" aria-hidden />
        </div>

        <div className="cover-crop-tools">
          <label className="cover-crop-zoom">
            <span>Zoom</span>
            <input
              type="range"
              min={COVER_CROP_ZOOM_MIN}
              max={COVER_CROP_ZOOM_MAX}
              step={0.01}
              value={transform.zoom}
              disabled={!natural}
              onChange={(e) => {
                if (!natural) return;
                const next = Number(e.target.value);
                setTransform((prev) => zoomCoverCrop(prev, natural.w, natural.h, next));
              }}
            />
          </label>
          <div className="cover-crop-fine-actions">
            <button type="button" className="outline-button" disabled={!natural} onClick={center}>
              Centralizar
            </button>
            <button type="button" className="outline-button" disabled={!natural} onClick={resetAll}>
              Redefinir
            </button>
          </div>
        </div>
        <p className="cover-crop-hint">
          Setas do teclado movem 5 px. Clique na área de recorte antes de usar as setas.
        </p>

        {natural && (
          <div className="cover-crop-previews">
            <CoverCropPreviewCard
              label="Banner da Home"
              source={imgRef}
              natural={natural}
              transform={transform}
              title={file.name}
            />
            <CoverCropPreviewCard
              label="Cartões (mesma capa)"
              source={imgRef}
              natural={natural}
              transform={transform}
              title={file.name}
            />
          </div>
        )}

        {loadError && <p className="auth-error cover-crop-error">{loadError}</p>}

        <div className="cover-crop-actions">
          <button type="button" className="outline-button" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={busy || !natural}
            onClick={() => void confirm()}
          >
            {busy ? "Salvando…" : "Usar esta capa"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CoverCropPreviewCard({
  label,
  source,
  natural,
  transform,
  title,
}: {
  label: string;
  source: React.RefObject<HTMLImageElement | null>;
  natural: { w: number; h: number };
  transform: CoverCropTransform;
  title: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const paint = useCallback(() => {
    const img = source.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !img.complete) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width));
    const ch = Math.max(1, Math.round(rect.height));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const { sx, sy, sw, sh } = coverCropSourceRect(natural.w, natural.h, transform);
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  }, [source, natural, transform]);

  useLayoutEffect(() => {
    paint();
  }, [paint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => paint());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [paint]);

  return (
    <figure className="cover-crop-preview cover-crop-preview--banner">
      <figcaption>{label}</figcaption>
      <canvas
        ref={canvasRef}
        className="cover-crop-preview-canvas"
        aria-label={`Prévia: ${label} — ${title}`}
      />
    </figure>
  );
}