import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/palette-generator/', // Match your actual repo name
  plugins: [react()],
  build: {
    outDir: 'docs'
  }
})

