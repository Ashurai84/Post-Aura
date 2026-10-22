import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

export default defineConfig(({ command }) => {
  return {
    root: path.resolve(__dirname, '.'),
    plugins: [react(), tailwindcss()],
    esbuild: {
      drop: command === 'build' ? ['console', 'debugger'] : [],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('/@firebase/firestore')) return 'vendor-firestore';
            if (id.includes('/@firebase/auth') || id.includes('/firebase/')) return 'vendor-firebase-auth';
            if (id.includes('/@firebase/')) return 'vendor-firebase-core';
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router-dom/')) return 'vendor-react';
            if (id.includes('/motion/') || id.includes('/react-markdown/') || id.includes('/micromark') || id.includes('/unified/')) return 'vendor-editor';
            if (id.includes('/lucide-react/')) return 'vendor-icons';
          },
        },
      },
    },
    // Do not inject GEMINI_API_KEY or other secrets here — they would ship in the browser bundle.
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      fs: {
        allow: [repoRoot],
      },
    },
  };
});
