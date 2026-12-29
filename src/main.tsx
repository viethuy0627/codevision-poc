import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./ErrorBoundary";
import { siteUpdates } from "./site-updates";
import "./style.css";
import "./vscode-theme.css";
import "./ai/assistant.css";
import "./learning.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(new URL("sw.js", document.baseURI), { scope: "./" })
      .then((registration) => siteUpdates.observe(registration))
      .catch(() => {
        /* Application remains usable online when offline cache is unavailable. */
      });
  });
}
