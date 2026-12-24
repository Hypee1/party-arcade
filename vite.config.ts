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
        description: 'Giochi da fare in compagnia e quiz da fare da soli, anche senza rete.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#201c24',
        theme_color: '#201c24',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
