import { GoogleOAuthProvider } from "@react-oauth/google";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getApiBase } from "../api/client";

const CONFIG_TIMEOUT_MS = 8_000;

type GoogleAuthState = {
  clientId: string;
  ready: boolean;
};

const GoogleAuthContext = createContext<GoogleAuthState>({
  clientId: "",
  ready: false,
});

export function useGoogleAuth() {
  return useContext(GoogleAuthContext);
}

/** Client ID do botão Google = backend (API) com fallback VITE_ no build. */
export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
  const [clientId, setClientId] = useState(envId);
  const [ready, setReady] = useState(Boolean(envId));

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CONFIG_TIMEOUT_MS);

    void fetch(`${getApiBase()}/auth/google/config`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { enabled?: boolean; clientId?: string | null } | null) => {
        if (cancelled) return;
        const fromApi = data?.clientId?.trim() ?? "";
        setClientId(fromApi || envId);
      })
      .catch(() => {
        if (!cancelled) setClientId(envId);
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [envId]);

  const contextValue = useMemo(() => ({ clientId, ready }), [clientId, ready]);

  const tree = (
    <GoogleAuthContext.Provider value={contextValue}>{children}</GoogleAuthContext.Provider>
  );

  if (!clientId) return tree;
  return (
    <GoogleOAuthProvider key={clientId} clientId={clientId}>
      {tree}
    </GoogleOAuthProvider>
  );
}