import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development the frontend runs on :5173 and calls the FastAPI
// server on :8000 (proxied so the browser only sees one origin).
// In production FastAPI serves the built files itself — see backend/main.py.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
