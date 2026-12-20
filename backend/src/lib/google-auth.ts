import { OAuth2Client } from "google-auth-library";
import { env, googleOAuthConfigured } from "../env.js";

export type GoogleProfile = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
};

export function assertGoogleOAuth() {
  if (!googleOAuthConfigured()) {
    throw new Error("Login com Google não está configurado no servidor");
  }
}

export function googleVerificationErrorMessage(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/audience|Wrong recipient|aud/i.test(text)) {
    return "O Client ID do Google no servidor não é o mesmo do botão. Use o mesmo GOOGLE_CLIENT_ID na Vercel (app VITE_* e backend).";
  }
  if (/expired/i.test(text)) {
    return "Sessão do Google expirou. Tente entrar de novo.";
  }
  return "Não foi possível validar o login com Google. Confira GOOGLE_CLIENT_SECRET no backend.";
}

export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile> {
  assertGoogleOAuth();
  const client = new OAuth2Client(env.googleClientId, env.googleClientSecret);
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.googleClientId,
    });
  } catch (err) {
    throw new Error(googleVerificationErrorMessage(err));
  }
  const payload = ticket.getPayload();
  if (!payload?.email) {
    throw new Error("Token Google inválido");
  }
  if (!payload.email_verified) {
    throw new Error("E-mail Google não verificado");
  }
  return {
    sub: payload.sub ?? payload.email,
    email: payload.email.toLowerCase(),
    emailVerified: true,
    name: payload.name?.trim() || payload.email.split("@")[0] || "Usuário",
    picture: payload.picture,
  };
}