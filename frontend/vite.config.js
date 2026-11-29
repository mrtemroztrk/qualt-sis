import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During `npm run dev` the React app runs on http://localhost:5173 and
// forwards every /api request to the Django backend on port 8000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.QUALT_BACKEND || 'http://localhost:8000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
