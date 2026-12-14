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

export async function verifyGoogleCredential(credential: string): Promise<GoogleProfile> {
  assertGoogleOAuth();
  const client = new OAuth2Client(env.googleClientId, env.googleClientSecret);
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: env.googleClientId,
  });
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