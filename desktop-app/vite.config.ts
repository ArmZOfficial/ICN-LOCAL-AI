import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ตอนพัฒนาในเบราว์เซอร์: /api ถูกส่งต่อไปที่ mock server (npm run mock)
// หรือชี้ไป Open WebUI จริงด้วย OPENWEBUI_URL=http://icn-ai.local:8080 npm run dev
const target = process.env.OPENWEBUI_URL ?? 'http://localhost:8787';

/** ตัวถอดรหัสภาพสแกนของ pdf.js (JBIG2 / JPEG 2000) — เสิร์ฟที่ /pdfjs-wasm/ ทั้งตอน dev และในแอป */
function pdfjsWasm(): Plugin {
  const dir = fileURLToPath(new URL('./node_modules/pdfjs-dist/wasm/', import.meta.url));
  const files = () => readdirSync(dir).filter((f) => /\.(wasm|js)$/.test(f));
  return {
    name: 'pdfjs-wasm',
    configureServer(server) {
      server.middlewares.use('/pdfjs-wasm/', (req, res, next) => {
        const name = (req.url ?? '').split('?')[0].replace(/^\//, '');
        if (!files().includes(name)) return next();
        res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        res.end(readFileSync(dir + name));
      });
    },
    generateBundle() {
      for (const f of files()) this.emitFile({ type: 'asset', fileName: `pdfjs-wasm/${f}`, source: readFileSync(dir + f) });
    },
  };
}

export default defineConfig({
  plugins: [react(), pdfjsWasm()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target, changeOrigin: true }, '/health': { target, changeOrigin: true } },
  },
  build: { target: 'es2022' },
});
