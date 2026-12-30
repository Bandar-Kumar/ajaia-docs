import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // In development, API calls go to FastAPI; in production both share one origin.
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});
