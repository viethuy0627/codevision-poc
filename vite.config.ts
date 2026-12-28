import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@codemirror") || id.includes("/codemirror/"))
              return "editor";
            if (id.includes("@lezer")) return "syntax";
            if (id.includes("react")) return "react";
          }
        },
      },
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
