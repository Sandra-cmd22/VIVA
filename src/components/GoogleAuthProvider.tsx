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

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
  const [clientId, setClientId] = useState(envId);
  const [ready, setReady] = useState(Boolean(envId));

  useEffect(() => {
    if (envId) return;
    let cancelled = false;
    void fetch(`${getApiBase()}/auth/google/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { clientId?: string | null } | null) => {
        if (cancelled || !data?.clientId) return;
        setClientId(String(data.clientId).trim());
      })
      .catch(() => {
        /* API offline — segue só com e-mail/senha */
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [envId]);

  const contextValue = useMemo(
    () => ({ clientId, ready: ready || Boolean(clientId) }),
    [clientId, ready],
  );

  const tree = (
    <GoogleAuthContext.Provider value={contextValue}>{children}</GoogleAuthContext.Provider>
  );

  if (!clientId) return tree;
  return <GoogleOAuthProvider clientId={clientId}>{tree}</GoogleOAuthProvider>;
}