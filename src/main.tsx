import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./style.css";
import "./vscode-theme.css";
import "./ai/assistant.css";
import "./learning.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(new URL("sw.js", document.baseURI), { scope: "./" })
      .catch(() => {
        /* Application remains usable online when offline cache is unavailable. */
      });
  });
}
