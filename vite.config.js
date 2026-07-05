import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        format: 'iife',
        name: 'JeuEchecs',
        entryFileNames: 'assets/echecs.js',
      },
    },
  },
});
