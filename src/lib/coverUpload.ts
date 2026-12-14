const MAX_EDGE = 1920;
const JPEG_QUALITY = 0.92;
const COMPRESS_ABOVE_BYTES = 650_000;
const COMPRESS_TIMEOUT_MS = 20_000;

function canCompressInBrowser(file: File) {
  const type = file.type.toLowerCase();
  if (type === "image/jpeg" || type === "image/jpg" || type === "image/png" || type === "image/webp") {
    return true;
  }
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

/**
 * Reduz foto grande antes do upload para encurtar o “Enviando…” sem perder qualidade de capa.
 */
export async function prepareCoverForUpload(file: File | null | undefined): Promise<File | null | undefined> {
  if (!file) return file;
  if (file.name.includes("-capa.") && file.size <= COMPRESS_ABOVE_BYTES) return file;
  if (file.size <= COMPRESS_ABOVE_BYTES) return file;
  if (!canCompressInBrowser(file)) return file;

  try {
    const bitmap = await Promise.race([
      createImageBitmap(file),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("compress-timeout")), COMPRESS_TIMEOUT_MS);
      }),
    ]);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", JPEG_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;

    const base = file.name.replace(/\.[^.]+$/, "") || "capa";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}