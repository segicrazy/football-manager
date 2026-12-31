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
        name: 'Football Manager',
        short_name: 'Football Manager',
        description: 'Ліги, турніри, рейтинги — офлайн.',
        lang: 'uk',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#00141e',
        theme_color: '#00141e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
        // Логотипи й прапори докачує src/state/images.ts у кеш з такою ж назвою.
        globIgnores: ['logos/**', 'flags/**'],
        runtimeCaching: [
          {
            urlPattern: /\/(logos|flags)\/[\w-]+\.webp$/,
            handler: 'CacheFirst',
            options: { cacheName: 'team-images' },
          },
        ],
      },
    }),
  ],
});
