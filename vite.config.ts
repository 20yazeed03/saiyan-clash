import { defineConfig } from 'vite';

// Relative base so the built game works from the Android WebView (file:// or https://localhost).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    target: 'es2020',
    sourcemap: false,
  },
  server: {
    host: '0.0.0.0',
    port: 3003,
  },
});