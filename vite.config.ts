import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, isPreview }) => ({
  // O build e o preview usam /operacao-boteco/. O servidor de desenvolvimento usa /.
  base: command === 'build' || isPreview ? '/operacao-boteco/' : '/',
  plugins: [react()],
  server: {
    port: 5185,
    strictPort: false,
  },
  preview: {
    port: 4185,
  },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
}));
