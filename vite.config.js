import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const outDir = process.env.VITE_OUT_DIR || 'docs'

export default defineConfig({
  base: '/palette-generator/', // Must match your GitHub repo name exactly
  build: {
    outDir: 'docs'
  }
})

