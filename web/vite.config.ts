import path from "node:path"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*"],
      manifest: {
        name: "Wordly – Deutsch, klar erklärt",
        short_name: "Wordly",
        description: "Deutsches Wörterbuch: Bedeutungen, Beispiele, Formen und Synonyme. Auch offline.",
        lang: "de",
        theme_color: "#474ce0",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,woff2,png,svg}"],
        globIgnores: ["data/**"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/data\//],
        runtimeCaching: [
          { urlPattern: /\/data\/latest\.json$/, handler: "NetworkFirst", options: { cacheName: "wordly-latest" } },
          {
            // must match DATA_CACHE in src/lib/offline.ts: lookups and the full download share one cache
            urlPattern: /\/data\/[^/]+\/.+\.json$/, handler: "CacheFirst",
            // Pages serves index.html (200) for missing files: only cache real JSON
            options: { cacheName: "wordly-data", cacheableResponse: { statuses: [200], headers: { "content-type": "application/json" } } },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
})
