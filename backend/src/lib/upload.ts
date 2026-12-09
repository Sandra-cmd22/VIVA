import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { MultipartFile } from "@fastify/multipart";
import { env } from "../env.js";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const MAX_BYTES = 8 * 1024 * 1024;

function mimeFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif")) return "image/heif";
  if (/\.jpe?g$/.test(lower)) return "image/jpeg";
  return null;
}

function resolveMime(file: MultipartFile): string | null {
  const raw = (file.mimetype || "").toLowerCase().split(";")[0].trim();
  if (raw === "image/jpg") return "image/jpeg";
  if (ALLOWED_MIMES.has(raw)) return raw;
  if (raw === "application/octet-stream" || raw === "") {
    return mimeFromFilename(file.filename);
  }
  return null;
}

function extForMime(mime: string): string {
  if (mime === "image/png") return ".png";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/heic" || mime === "image/heif") return ".heic";
  return ".jpg";
}

export async function ensureUploadDir() {
  await fs.mkdir(env.uploadDir, { recursive: true });
}

export async function saveCoverFile(file: MultipartFile | undefined) {
  if (!file) return null;
  const mime = resolveMime(file);
  if (!mime) {
    throw new Error("Tipo de arquivo não permitido. Use PNG, JPG ou WEBP.");
  }
  const buf = await file.toBuffer();
  if (buf.length > MAX_BYTES) {
    throw new Error("Arquivo excede 8 MB.");
  }
  const filename = `${randomUUID()}${extForMime(mime)}`;
  await ensureUploadDir();
  await fs.writeFile(path.join(env.uploadDir, filename), buf);
  return filename;
}