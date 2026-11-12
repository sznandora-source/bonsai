import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Branch név generátor',
        short_name: 'Branch név',
        description: 'Git branch nevek létrehozása offline is.',
        lang: 'hu',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f5f3ef',
        theme_color: '#254c38',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
})
