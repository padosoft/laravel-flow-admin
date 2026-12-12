import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Demo page served by the workbench at /demo. It imports the package by name,
// so it exercises the built bundle (dist/) exactly as a host would.
export default defineConfig({
  root: 'demo',
  base: '/demo/',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
