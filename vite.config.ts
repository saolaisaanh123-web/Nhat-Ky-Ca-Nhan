import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [react(), tailwind(), VitePWA({
    registerType: 'prompt',
    injectRegister: 'script',
    manifest: {
      name: 'The Archive · Nhật ký của riêng tôi',
      short_name: 'The Archive',
      lang: 'vi',
      start_url: './',
      scope: './',
      display: 'standalone',
      theme_color: '#fbdde4',
      background_color: '#fbdde4',
      icons: [
        { src: './archive-192.png', sizes: '192x192', type: 'image/png' },
        { src: './archive-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,woff,woff2,webp,png}'],
      globIgnores: ['**/heic-to-*.js'],
      navigateFallback: 'index.html',
      cleanupOutdatedCaches: true,
    },
  })],
})
