const TOKEN_KEY = "viva_token";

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
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = false, headers, ...rest } = options;
  const h = new Headers(headers);
  if (!h.has("Content-Type") && !(rest.body instanceof FormData)) {
    h.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getToken();
    if (token) h.set("Authorization", `Bearer ${token}`);
  }
  let res: Response;
  try {
    res = await fetch(`${getApiBase()}${path}`, { ...rest, headers: h });
  } catch {
    throw new ApiError(
      "Não foi possível conectar à API. Verifique se o backend está rodando (pnpm dev:api ou pnpm dev:all).",
      0,
    );
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new ApiError(data.error ?? "Erro na requisição", res.status);
  }
  return data as T;
}