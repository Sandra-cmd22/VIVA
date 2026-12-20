import type { AuthSession } from "../types/user";
import { apiRequest } from "./client";

export type RegisterInput = {
  role: "user" | "professional";
  name: string;
  email: string;
  password: string;
  businessName?: string;
  category?: string;
};

export function register(input: RegisterInput) {
  return apiRequest<AuthSession>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
    timeoutMs: 30_000,
    noStore: true,
  });
}

export function login(email: string, password: string) {
  return apiRequest<AuthSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    timeoutMs: 30_000,
    noStore: true,
  });
}

export function loginWithGoogle(credential: string) {
  return apiRequest<AuthSession>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ credential }),
    timeoutMs: 30_000,
  });
}

export type SupabaseAuthConfig = {
  enabled: boolean;
  url: string | null;
  publishableKey: string | null;
};

export function fetchSupabaseConfig() {
  return apiRequest<SupabaseAuthConfig>("/auth/supabase/config");
}

/** Troca o access token do Supabase pelo JWT da API VIVA (compatível com o restante do app). */
export function loginWithSupabase(accessToken: string) {
  return apiRequest<AuthSession>("/auth/supabase", {
    method: "POST",
    body: JSON.stringify({ accessToken }),
  });
}

export function fetchMe() {
  return apiRequest<{ user: AuthSession["user"] }>("/auth/me", { auth: true });
}

export function patchMe(body: { name?: string; city?: string; preferences?: string[] }) {
  return apiRequest<{ user: AuthSession["user"] }>("/users/me", {
    method: "PATCH",
    auth: true,
    body: JSON.stringify(body),
  });
}

export function uploadAvatar(file: File) {
  const body = new FormData();
  body.append("avatar", file);
  return apiRequest<{ user: AuthSession["user"] }>("/users/me/avatar", {
    method: "POST",
    auth: true,
    body,
  });
}

export function deleteAvatar() {
  return apiRequest<{ user: AuthSession["user"] }>("/users/me/avatar", {
    method: "DELETE",
    auth: true,
  });
}