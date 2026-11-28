import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    // The trip engine is shared with the backend and lives outside this folder.
    alias: { "@shared": path.resolve(here, "../shared") },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    fs: { allow: [path.resolve(here, "..")] },
    // The browser only ever talks to this address; API calls are passed on.
    proxy: { "/api": "http://127.0.0.1:5001" },
  },
});
