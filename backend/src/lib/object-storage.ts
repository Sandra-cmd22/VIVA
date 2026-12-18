import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env.js";

let client: SupabaseClient | null = null;

export function objectStorageConfigured(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseSecretKey && env.supabaseStorageBucket);
}

function getClient(): SupabaseClient {
  if (!objectStorageConfigured()) {
    throw new Error(
      "Storage não configurado. Defina SUPABASE_URL, SUPABASE_SECRET_KEY e SUPABASE_STORAGE_BUCKET.",
    );
  }
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export function assertUploadsAllowed(): void {
  if (process.env.VERCEL && !objectStorageConfigured()) {
    throw new Error(
      "Em produção (Vercel) os uploads exigem Supabase Storage. Configure SUPABASE_STORAGE_BUCKET e chaves no painel.",
    );
  }
}

export async function uploadPublicObject(
  folder: "covers" | "avatars" | "banners",
  filename: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  assertUploadsAllowed();
  const storage = getClient();
  const bucket = env.supabaseStorageBucket;
  const objectPath = `${folder}/${filename}`;

  const { error } = await storage.storage.from(bucket).upload(objectPath, body, {
    contentType,
    upsert: false,
    cacheControl: "public, max-age=31536000, immutable",
  });
  if (error) {
    throw new Error(error.message || "Falha ao enviar arquivo para o storage.");
  }

  const { data } = storage.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}

export async function deleteStoredMedia(stored: string | null | undefined): Promise<void> {
  if (!stored || !objectStorageConfigured()) return;

  let objectPath: string | null = null;
  if (/^https?:\/\//i.test(stored)) {
    const marker = `/storage/v1/object/public/${env.supabaseStorageBucket}/`;
    const idx = stored.indexOf(marker);
    if (idx === -1) return;
    objectPath = decodeURIComponent(stored.slice(idx + marker.length));
  }

  if (!objectPath) return;

  const storage = getClient();
  const { error } = await storage.storage.from(env.supabaseStorageBucket).remove([objectPath]);
  if (error) {
    /* objeto já removido ou path inválido */
  }
}