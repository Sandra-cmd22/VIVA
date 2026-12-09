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
  });
}

export function login(email: string, password: string) {
  return apiRequest<AuthSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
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