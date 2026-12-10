import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // GitHub Pages serve o jogo em /operacao-boteco/; localmente continua em /
  base: command === 'build' ? '/operacao-boteco/' : '/',
  plugins: [react()],
  server: {
    port: 5185,
    strictPort: false,
  },
  preview: {
    port: 4185,
  },
}));
