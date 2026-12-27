import { readFileSync } from 'node:fs'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

/** The opening library goes straight into the page, so it draws while the app is still loading. */
const opening = {
  name: 'opening',
  transformIndexHtml: (html: string) => html.replace('<!-- opening -->', () => readFileSync('src/opening.html', 'utf8').replace('%LIBRARY%', () => readFileSync('src/assets/library.svg', 'utf8'))),
}

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __PREVIEW__: JSON.stringify(mode === 'single'), __SAMPLE__: JSON.stringify(mode === 'try') },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022' },
  plugins: [
    svelte(),
    opening,
    mode === 'single'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'script-defer',
          workbox: {
            // Without these two, a new version waits until every open copy of the app is closed, which on a phone can be never.
            skipWaiting: true, clientsClaim: true,
            navigateFallbackDenylist: [/^\/api\//, /^\/privacy/], // sign-in must reach the server, and the privacy page is its own page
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
