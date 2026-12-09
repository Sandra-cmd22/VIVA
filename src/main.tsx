import { SolarProvider } from "@solar-icons/react";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SolarProvider size={20} color="currentColor" strokeWidth={1.8}>
      <App />
    </SolarProvider>
  </React.StrictMode>,
);
