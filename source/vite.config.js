import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Explicitly clear PostCSS plugins so Vite does not inherit parent workspace Tailwind config
  css: { postcss: { plugins: [] } },
  server: { host: '0.0.0.0', port: 5188 },
  preview: { host: '0.0.0.0', port: 5189 },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
