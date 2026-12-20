const TOKEN_KEY = "viva_token";

/** Padrão `/api` — na Vercel os rewrites do projeto encaminham para o serviço `backend`. */
export function getApiBase() {
  const base = import.meta.env.VITE_API_URL as string | undefined;
  return (base ?? "/api").replace(/\/$/, "");
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean; timeoutMs?: number; noStore?: boolean } = {},
): Promise<T> {
  const { auth = false, headers, timeoutMs, noStore, ...rest } = options;
  const h = new Headers(headers);
  const hasBody = rest.body !== undefined && rest.body !== null && rest.body !== "";
  if (hasBody && !h.has("Content-Type") && !(rest.body instanceof FormData)) {
    h.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getToken();
    if (token) h.set("Authorization", `Bearer ${token}`);
  }
  const controller = timeoutMs ? new AbortController() : null;
  const timer =
    controller &&
    window.setTimeout(() => {
      controller.abort();
    }, timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${getApiBase()}${path}`, {
      ...rest,
      headers: h,
      signal: controller?.signal ?? rest.signal,
      cache: noStore ? "no-store" : rest.cache,
    });
  } catch {
    if (controller?.signal.aborted) {
      throw new ApiError(
        "O envio demorou demais. Confira sua internet, se o backend está ativo (pnpm dev:all) e tente de novo.",
        0,
      );
    }
    throw new ApiError(
      "Não foi possível conectar à API. Verifique se o backend está rodando (pnpm dev:api ou pnpm dev:all).",
      0,
    );
  } finally {
    if (timer) window.clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const raw = await res.text();
  let data: { error?: string; message?: string } = {};
  if (raw) {
    try {
      data = JSON.parse(raw) as { error?: string; message?: string };
    } catch {
      data = { message: raw.slice(0, 240) };
    }
  }
  const apiMessage = data.error ?? data.message;
  const contentType = res.headers.get("content-type") ?? "";
  const looksLikeHtml =
    /^\s*<!doctype html/i.test(raw) ||
    /^\s*<html/i.test(raw) ||
    (contentType.includes("text/html") && !contentType.includes("json"));

  if (!res.ok) {
    if (res.status === 502 || res.status === 503) {
      const prodHint =
        typeof window !== "undefined" &&
        !/localhost|127\.0\.0\.1/.test(window.location.hostname);
      throw new ApiError(
        prodHint
          ? (apiMessage ??
              "Serviço indisponível. O backend pode estar sem DATABASE_URL ou o banco pode estar offline.")
          : "API indisponível. Na raiz do projeto rode pnpm dev:api ou pnpm dev:all (backend na porta 3000).",
        res.status,
      );
    }
    const fallback =
      res.status === 400
        ? "Requisição inválida. Atualize a página e tente de novo."
        : res.status === 404
          ? "Rota da API não encontrada. Verifique o deploy do backend na Vercel."
          : res.status === 401
            ? "Não autorizado. Confira login ou token."
            : `Erro na requisição (HTTP ${res.status}).`;
    throw new ApiError(apiMessage ?? fallback, res.status);
  }

  if (looksLikeHtml) {
    throw new ApiError(
      "A rota /api não está ligada ao backend na Vercel (resposta HTML). Confira o serviço backend e o redeploy.",
      res.status,
    );
  }

  try {
    return (raw ? JSON.parse(raw) : {}) as T;
  } catch {
    throw new ApiError("Resposta inválida da API (não é JSON).", res.status);
  }
}