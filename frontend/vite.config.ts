import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { visualizer } from "rollup-plugin-visualizer";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8081,
    hmr: {
      overlay: false,
    },
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    visualizer({ open: true, filename: "stats.html" }),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    // One copy of React, so the blog editor's hooks never run against a second instance.
    dedupe: ["react", "react-dom"],
  },
  // The blog editor (lazy-loaded in the admin) is pre-bundled up front. Without this, the first visit to it in dev
  // makes Vite re-optimise and reload mid-render, which shows as an "Invalid hook call" the first time only.
  optimizeDeps: {
    include: ["@tiptap/react", "@tiptap/starter-kit", "@tiptap/extension-image", "@tiptap/extension-placeholder"],
  },
}));
