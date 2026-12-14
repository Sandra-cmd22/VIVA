import { GoogleLogin } from "@react-oauth/google";
import { useEffect, useRef, useState } from "react";

type Props = {
  onCredential: (credential: string) => void | Promise<void>;
  onError?: () => void;
  disabled?: boolean;
};

export function GoogleSignInButton({ onCredential, onError, disabled }: Props) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const sync = () => setWidth(Math.min(400, Math.max(240, el.offsetWidth)));
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!clientId?.trim()) return null;

  return (
    <div className="auth-google" ref={wrapRef} aria-disabled={disabled}>
      <GoogleLogin
        text="continue_with"
        shape="rectangular"
        theme="outline"
        size="large"
        width={width}
        onSuccess={(response) => {
          if (disabled) return;
          if (response.credential) void onCredential(response.credential);
        }}
        onError={() => onError?.()}
      />
    </div>
  );
}