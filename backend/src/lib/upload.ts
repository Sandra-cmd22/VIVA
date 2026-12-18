import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { MultipartFile } from "@fastify/multipart";
import { env } from "../env.js";
import { deleteStoredMedia, objectStorageConfigured, uploadPublicObject } from "./object-storage.js";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const MAX_COVER_BYTES = 8 * 1024 * 1024;
const MAX_BANNER_BYTES = 3 * 1024 * 1024;
const MAX_AVATAR_BYTES = 20 * 1024 * 1024;

function mimeFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif")) return "image/heif";
  if (/\.jpe?g$/.test(lower)) return "image/jpeg";
  return null;
}

type UploadMimeHints = { mimetype?: string; filename?: string };

function resolveMimeHints(hints: UploadMimeHints): string | null {
  const raw = (hints.mimetype || "").toLowerCase().split(";")[0].trim();
  if (raw === "image/jpg") return "image/jpeg";
  if (ALLOWED_MIMES.has(raw)) return raw;
  if (raw === "application/octet-stream" || raw === "") {
    return hints.filename ? mimeFromFilename(hints.filename) : null;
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
  if (objectStorageConfigured() && process.env.VERCEL) return;
  await fs.mkdir(env.uploadDir, { recursive: true });
}

export async function deleteUploadFile(stored: string | null | undefined) {
  if (!stored) return;
  if (/^https?:\/\//i.test(stored)) {
    await deleteStoredMedia(stored);
    return;
  }
  const safe = path.basename(stored);
  if (safe !== stored) return;
  try {
    await fs.unlink(path.join(env.uploadDir, safe));
  } catch {
    /* arquivo já removido */
  }
}

async function persistImage(
  folder: "covers" | "avatars" | "banners",
  buf: Buffer,
  hints: UploadMimeHints,
  maxBytes: number,
  maxLabelMb: number,
) {
  const mime = resolveMimeHints(hints);
  if (!mime) {
    throw new Error("Tipo de arquivo não permitido. Use PNG, JPG ou WEBP.");
  }
  if (buf.length > maxBytes) {
    throw new Error(`Arquivo excede ${maxLabelMb} MB.`);
  }
  const filename = `${randomUUID()}${extForMime(mime)}`;

  if (objectStorageConfigured()) {
    return uploadPublicObject(folder, filename, buf, mime);
  }

  if (process.env.VERCEL) {
    throw new Error(
      "Upload em produção exige Supabase Storage (SUPABASE_STORAGE_BUCKET).",
    );
  }

  await ensureUploadDir();
  await fs.writeFile(path.join(env.uploadDir, filename), buf);
  return filename;
}

async function saveImageFile(
  folder: "covers" | "avatars" | "banners",
  file: MultipartFile | undefined,
  maxBytes: number,
  maxLabelMb: number,
) {
  if (!file) return null;
  const buf = await file.toBuffer();
  return persistImage(folder, buf, { mimetype: file.mimetype, filename: file.filename }, maxBytes, maxLabelMb);
}

export async function saveCoverBuffer(buf: Buffer, hints: UploadMimeHints) {
  return persistImage("covers", buf, hints, MAX_COVER_BYTES, 8);
}

export async function saveCoverFile(file: MultipartFile | undefined) {
  return saveImageFile("covers", file, MAX_COVER_BYTES, 8);
}

export async function saveHomeBannerFile(file: MultipartFile | undefined) {
  return saveImageFile("banners", file, MAX_BANNER_BYTES, 3);
}

export async function saveHomeBannerBuffer(buf: Buffer, hints: UploadMimeHints) {
  return persistImage("banners", buf, hints, MAX_BANNER_BYTES, 3);
}

export async function saveAvatarFile(file: MultipartFile | undefined) {
  return saveImageFile("avatars", file, MAX_AVATAR_BYTES, 20);
}