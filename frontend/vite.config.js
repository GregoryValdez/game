import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Port is pinned to 5173 so it always matches Flask's FRONTEND_ORIGIN (CORS).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
})
