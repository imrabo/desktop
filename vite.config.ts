import path from "node:path"

import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    port: 3000,
    strictPort: true,

    // Tauri creates Rust build artifacts here.
    // Vite should not watch them.
    watch: {
      ignored: [
        "**/src-tauri/**",
      ],
    },
  },

  build: {
    outDir: "dist",
    emptyOutDir: true,
  },

  clearScreen: false,
})
