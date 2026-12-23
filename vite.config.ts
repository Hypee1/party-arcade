import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Percorsi relativi: la stessa build gira su un sito, in una sottocartella e dentro l'APK.
  base: './',
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      // Niente ricarica automatica: decide main.tsx quando farla.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'], globIgnores: ['splash/**'], clientsClaim: true },
      manifest: {
        id: './',
        name: 'Party Arcade',
        short_name: 'Party Arcade',
        description: 'Party game e trivia senza limiti, anche offline.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#17120f',
        theme_color: '#17120f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
