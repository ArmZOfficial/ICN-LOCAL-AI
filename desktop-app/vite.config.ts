import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ตอนพัฒนาในเบราว์เซอร์: /api ถูกส่งต่อไปที่ mock server (npm run mock)
// หรือชี้ไป Open WebUI จริงด้วย OPENWEBUI_URL=http://icn-ai.local:8080 npm run dev
const target = process.env.OPENWEBUI_URL ?? 'http://localhost:8787';

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target, changeOrigin: true }, '/health': { target, changeOrigin: true } },
  },
  build: { target: 'es2022' },
});
