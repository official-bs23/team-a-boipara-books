/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The screens call /api on their own origin; in development and preview Vite forwards it to the API. */
const proxy = { '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000' } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}'],
      reporter: ['text-summary', 'lcov'],
      thresholds: { lines: 65, branches: 65, functions: 65, statements: 65 },
    },
  },
});
