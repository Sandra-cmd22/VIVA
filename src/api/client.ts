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
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    if (res.status === 502 || res.status === 503) {
      const prodHint =
        typeof window !== "undefined" &&
        !/localhost|127\.0\.0\.1/.test(window.location.hostname);
      throw new ApiError(
        prodHint
          ? (data.error ??
              "Serviço indisponível. O backend pode estar sem DATABASE_URL ou o banco pode estar offline.")
          : "API indisponível. Na raiz do projeto rode pnpm dev:api ou pnpm dev:all (backend na porta 3000).",
        res.status,
      );
    }
    const fallback =
      res.status === 400
        ? "Requisição inválida. Atualize a página e tente de novo."
        : "Erro na requisição";
    throw new ApiError(data.error ?? fallback, res.status);
  }
  return data as T;
}