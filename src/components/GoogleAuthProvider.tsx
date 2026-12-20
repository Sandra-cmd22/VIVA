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

/** Client ID do botão Google = mesmo configurado no backend (fonte única). */
export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
  const [clientId, setClientId] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBase()}/auth/google/config`)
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
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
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