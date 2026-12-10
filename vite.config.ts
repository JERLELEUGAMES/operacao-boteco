import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages e vite preview servem o build em /operacao-boteco/; dev local fica em /
  base: command === 'build' || isPreview ? '/operacao-boteco/' : '/',
  plugins: [react()],
  server: {
    port: 5185,
    strictPort: false,
  },
  preview: {
    port: 4185,
  },
}));
