import { Prisma } from "@prisma/client";

export function messageFromPrismaError(err: unknown): string | null {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return "Não foi possível conectar ao banco de dados. Confira DATABASE_URL no servidor.";
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P1001":
        return "Banco de dados indisponível no momento. Tente de novo em instantes.";
      case "P1000":
        return "Autenticação no banco de dados falhou. Verifique DATABASE_URL.";
      case "P2002":
        return "E-mail já cadastrado";
      case "P2021":
      case "P2022":
        return "Banco desatualizado. Rode prisma migrate deploy no ambiente de produção.";
      default:
        return null;
    }
  }
  return null;
}