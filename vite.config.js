import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  define: { __PLAYTEST__: 'false' },
  build: {
    outDir: 'dist-native', chunkSizeWarningLimit: 750,
    rollupOptions: {
      input: { home: resolve('index.html') },
      output: { manualChunks(id) { if (id.includes('node_modules/three/')) return 'three'; } }
    }
  }
});
