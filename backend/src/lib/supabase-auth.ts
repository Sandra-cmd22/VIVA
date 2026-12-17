import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { env, supabaseConfigured } from "../env.js";

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (!env.supabaseJwksUrl) throw new Error("SUPABASE_JWKS_URL não configurada");
  jwks ??= createRemoteJWKSet(new URL(env.supabaseJwksUrl));
  return jwks;
}

export type SupabaseJwtClaims = JWTPayload & {
  email?: string;
  phone?: string;
  role?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
};

export function supabaseAuthEnabled() {
  return supabaseConfigured();
}

/** Valida access token JWT emitido pelo Supabase Auth (ES256 + JWKS). */
export async function verifySupabaseAccessToken(token: string): Promise<SupabaseJwtClaims> {
  if (!supabaseConfigured() || !env.supabaseUrl) {
    throw new Error("Supabase não configurado no backend");
  }
  const issuer = `${env.supabaseUrl.replace(/\/$/, "")}/auth/v1`;
  const { payload } = await jwtVerify(token, getJwks(), {
    issuer,
    audience: "authenticated",
  });
  return payload as SupabaseJwtClaims;
}

export function displayNameFromSupabaseClaims(claims: SupabaseJwtClaims): string {
  const meta = claims.user_metadata;
  const fromMeta =
    (typeof meta?.full_name === "string" && meta.full_name) ||
    (typeof meta?.name === "string" && meta.name) ||
    (typeof meta?.display_name === "string" && meta.display_name);
  if (fromMeta && fromMeta.trim().length >= 2) return fromMeta.trim();
  const email = typeof claims.email === "string" ? claims.email : "";
  if (email) return email.split("@")[0] ?? "Usuário";
  return "Usuário";
}