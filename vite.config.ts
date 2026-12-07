import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Schach-Coach',
        short_name: 'Schach-Coach',
        description: 'Schach trainieren: Puzzles, Lektionen, Eröffnungen und Partie-Analyse.',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        background_color: '#14161b',
        theme_color: '#14161b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,json}'],
        globIgnores: ['data/puzzles/**'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: 'index.html',
        clientsClaim: true,
        // Puzzle-Pakete werden erst bei Bedarf geladen und danach gecacht
        runtimeCaching: [
          { urlPattern: ({ url }) => url.pathname.startsWith('/data/'), handler: 'CacheFirst', options: { cacheName: 'daten', expiration: { maxEntries: 200 } } },
        ],
      },
    }),
  ],
  build: { target: 'es2022' },
  test: { include: ['tests/**/*.test.ts', 'legacy/tests/**/*.test.ts'], environment: 'node' },
});
