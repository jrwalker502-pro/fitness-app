import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Open Food Facts blocks generic-browser User-Agents on its legacy search
// endpoint (verified 2026-07-14: browser UA → 503, identified app UA → 200),
// and browsers can't override their UA. So the dev server proxies /api/off/*
// to OFF with a proper app UA. In production this same path is served by a
// Supabase Edge Function / native HTTP (Capacitor) — see PLAN.md.
const offProxy = {
  '/api/off': {
    target: 'https://world.openfoodfacts.org',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/off/, ''),
    headers: { 'User-Agent': 'JamesFitness/1.0 (jrwalker502@gmail.com)' },
  },
} as const

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: offProxy },
  preview: { proxy: offProxy },
})
