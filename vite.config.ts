/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Freecount',
        short_name: 'Freecount',
        description: 'Shared expenses for two',
        lang: 'en',
        start_url: '/',
        display: 'standalone',
        background_color: '#fafaf9',
        theme_color: '#5d6b3a',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Long-press the app icon (Android) to jump straight to these screens.
        shortcuts: [
          {
            name: 'Add expense',
            short_name: 'Add',
            url: '/add',
            icons: [{ src: 'shortcut-add.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Balance',
            short_name: 'Balance',
            url: '/balance',
            icons: [{ src: 'shortcut-balance.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Ledger',
            short_name: 'Ledger',
            url: '/ledger',
            icons: [{ src: 'shortcut-ledger.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
