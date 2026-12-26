import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __PREVIEW__: JSON.stringify(mode === 'single') },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022' },
  plugins: [
    svelte(),
    mode === 'single'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'script-defer',
          workbox: {
            navigateFallbackDenylist: [/^\/api\//], // sign-in must reach the server
            importScripts: ['push-sw.js'],
            globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
            globIgnores: ['pdf/**', 'push-sw.js'], // 1.8 MB most people never need; kept after first use
            runtimeCaching: [{ urlPattern: /\/pdf\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'pdf' } }],
          },
          manifest: {
            name: 'ecosuckslmao', short_name: 'ecosuckslmao', description: 'Grades, targets and timetable for BITS Goa.',
            id: './', start_url: './', scope: './', display: 'standalone',
            background_color: '#ffffff', theme_color: '#ffffff',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
}))
