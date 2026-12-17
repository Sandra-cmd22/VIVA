import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const env = {
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? "0.0.0.0",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me",
  appPublicUrl: (process.env.APP_PUBLIC_URL ?? "http://localhost:8443").replace(/\/$/, ""),
  uploadDir: process.env.VERCEL
    ? path.join("/tmp", "viva-uploads")
    : path.resolve(process.env.UPLOAD_DIR ?? path.join(__dirname, "../uploads")),
  databaseUrl: process.env.DATABASE_URL,
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY?.trim() || "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY?.trim() || "",
  vapidSubject: process.env.VAPID_SUBJECT?.trim() || "mailto:contato@viva.local",
  supabaseUrl: (process.env.SUPABASE_URL ?? "").replace(/\/$/, ""),
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? "",
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY?.trim() ?? "",
  supabaseJwksUrl: process.env.SUPABASE_JWKS_URL?.trim() ?? "",
};

export function supabaseConfigured() {
  return Boolean(env.supabaseUrl && env.supabaseJwksUrl);
}

export function pushPublicKey(): string | null {
  return env.vapidPublicKey || null;
}

export function googleOAuthConfigured() {
  return Boolean(env.googleClientId && env.googleClientSecret);
}