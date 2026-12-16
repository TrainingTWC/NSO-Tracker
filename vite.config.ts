import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves under /NSO-Tracker/. The custom domain serves at the root: build with VITE_BASE=/
  base: process.env.VITE_BASE ?? '/NSO-Tracker/',
  plugins: [tailwindcss(), react()],
})
