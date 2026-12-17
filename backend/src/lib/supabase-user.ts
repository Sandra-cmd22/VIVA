import type { User } from "@prisma/client";
import { prisma } from "../db.js";
import {
  displayNameFromSupabaseClaims,
  type SupabaseJwtClaims,
} from "./supabase-auth.js";

/** Associa JWT do Supabase a um usuário local (por e-mail). */
export async function findOrCreateUserFromSupabaseClaims(
  claims: SupabaseJwtClaims,
): Promise<User> {
  const emailRaw = claims.email;
  if (!emailRaw || typeof emailRaw !== "string") {
    throw new Error("Token Supabase sem e-mail");
  }
  const email = emailRaw.toLowerCase();
  const name = displayNameFromSupabaseClaims(claims);

  let user = await prisma.user.findUnique({
    where: { email },
    include: { professionalProfile: true },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash: null,
        role: "user",
      },
      include: { professionalProfile: true },
    });
    return user;
  }

  if (user.name.trim().length < 2 && name.length >= 2) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { name },
      include: { professionalProfile: true },
    });
  }

  return user;
}