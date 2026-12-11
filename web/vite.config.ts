import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Public address of the demo, used for the absolute URLs of the link preview (Open Graph
// needs them). Override it at build time with PUBLIC_URL=https://... (no trailing slash).
const publicUrl = (process.env.PUBLIC_URL ?? "https://demo.andersein.com").replace(/\/+$/, "");

// In development the API runs apart (plant-console on :8000); in production FastAPI
// serves this build itself, so the app always talks to /api on its own origin.
export default defineConfig({
  plugins: [
    react(),
    {
      name: "url-publica",
      transformIndexHtml: (html: string) => html.replaceAll("%PUBLIC_URL%", publicUrl),
    },
  ],
  server: {
    proxy: {
      "/api": { target: process.env.API_URL ?? "http://localhost:8000", ws: true },
    },
  },
});
