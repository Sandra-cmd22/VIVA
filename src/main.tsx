import { SolarProvider } from "@solar-icons/react";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { GoogleAuthProvider } from "./components/GoogleAuthProvider";
import "./index.css";

const FIGMA_HTML_SERVED_AT = "__FIGMA_HTML_SERVED_AT__";

if (import.meta.env.DEV) {
  (window as unknown as Record<string, number>)[FIGMA_HTML_SERVED_AT] = Date.now();
  void import("virtual:figma-missed-update-check");
}

/** Service worker antigo do PWA em dev quebra o carregamento do Vite (html-proxy). */
if (import.meta.env.DEV && "serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      void reg.unregister();
    }
  });
  if ("caches" in window) {
    void caches.keys().then((keys) => {
      for (const key of keys) {
        void caches.delete(key);
      }
    });
  }
}

if (import.meta.env.PROD) {
  if ("caches" in window) {
    void caches.keys().then((keys) => {
      for (const key of keys) {
        if (key.includes("viva-api")) void caches.delete(key);
      }
    });
  }
  void import("virtual:pwa-register").then(({ registerSW }) => {
    registerSW({ immediate: true });
  });
}

function Root() {
  return (
    <GoogleAuthProvider>
      <SolarProvider size={20} color="currentColor" strokeWidth={1.8}>
        <App />
      </SolarProvider>
    </GoogleAuthProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
