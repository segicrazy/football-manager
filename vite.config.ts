import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Відносні шляхи: та сама збірка працює і локально, і на GitHub Pages у підтеці репозиторію.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Футбольний менеджер',
        short_name: 'Фут-менеджер',
        description: 'Ліги, турніри, рейтинги — офлайн.',
        lang: 'uk',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0b1120',
        theme_color: '#0b1120',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Емблеми (png/svg/webp), які з'являться в public/, теж кешуються для офлайну.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
      },
    }),
  ],
});
