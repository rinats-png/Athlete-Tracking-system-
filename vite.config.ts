import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { reuseGlIds } from './scripts/mediapipeGl'
import { referenzpaket } from './scripts/referenzpaket'
import { zodOhneJsonSchema } from './scripts/zodOhneJsonSchema'
import { vorab } from './scripts/vorab'
import { nachladen } from './scripts/nachladen'

/**
 * Die Laufzeit der Kameraerkennung (MediaPipe, WebAssembly) liegt im Paket
 * und wird beim Start von Entwicklung und Bau nach public/mediapipe kopiert
 * (nicht im Repo, siehe .gitignore). So kommt sie von der eigenen Herkunft —
 * kein Laden von fremden Servern, auch nicht beim ersten Mal. Nur die
 * SIMD-Fassung: jeder Browser mit Wake Lock und Kamera im Web kann SIMD.
 * Das Ladeskript bekommt dabei eine Korrektur gegen wachsenden Speicher
 * (scripts/mediapipeGl.ts).
 */
function copyMediapipe() {
  return {
    name: 'kydon-copy-mediapipe',
    buildStart() {
      const from = path.resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/wasm')
      const to = path.resolve(__dirname, 'public/mediapipe')
      if (!existsSync(from)) return
      mkdirSync(to, { recursive: true })
      writeFileSync(path.join(to, 'vision_wasm_internal.js'), reuseGlIds(readFileSync(path.join(from, 'vision_wasm_internal.js'), 'utf8')))
      copyFileSync(path.join(from, 'vision_wasm_internal.wasm'), path.join(to, 'vision_wasm_internal.wasm'))
    },
  }
}

/**
 * Die App-Version landet als Konstante im Bundle. Exportdateien tragen sie
 * mit, damit eine Datei später einer App-Version zugeordnet werden kann.
 */
const appVersion = process.env.npm_package_version ?? '0.0.0'

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: {
    rollupOptions: {
      output: {
        // ECharts ist der mit Abstand grösste Brocken und ändert sich selten —
        // eigener Chunk, damit App-Updates ihn nicht invalidieren.
        manualChunks: {
        },
      },
    },
  },
  plugins: [
    copyMediapipe(),
    referenzpaket(),
    zodOhneJsonSchema(),
    react(),
    tailwindcss(),
    vorab(),
    nachladen(),
    VitePWA({
      // `prompt`: die neue Fassung wartet und wird beim nächsten
      // Bildschirmwechsel übernommen, nie mitten in einer Eingabe
      // (src/lib/pwaUpdate.ts, R11.6).
      registerType: 'prompt',
      // Die mitgelieferte Registrierung fragt nach dem Start nie wieder nach einer
      // neuen Fassung und lädt fremde Fenster mitten in einer Eingabe neu. Wir
      // registrieren selbst, siehe src/lib/pwaUpdate.ts.
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Kydon — Performance Diagnostics',
        short_name: 'Kydon',
        description:
          'Leistungsdiagnostik für Athleten und Trainer. Measure. Benchmark. Develop.',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        // Seitengrund der hellen Fassung; die Symbole tragen das Signet 17B darauf.
        background_color: '#F4F5EF',
        theme_color: '#F4F5EF',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Eigene Datei mit 20 % Sicherheitsrand: Android beschneidet
          // maskable Icons, ein randloses Motiv würde dabei angeschnitten.
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Testdurchführung muss auch im Funkloch der Halle funktionieren.
        // webp gehörte anfangs nicht dazu — die Körperansicht fehlte offline.
        globPatterns: ['third-party-notices.txt', '**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'],
        // Die Testbilder (rund 9 MB) gehören nicht in den Vorab-Zwischenspeicher:
        // sie sind Beiwerk, die Vorschrift steht auch ohne sie. Sie werden beim
        // ersten Ansehen gespeichert und danach offline gezeigt.
        // Kameraerkennung (rund 19 MB) ebenso: erst beim ersten Öffnen laden,
        // danach offline. Wer die Kamera nie nutzt, lädt sie nie.
        // Die Ansagen (8 Sprachen × 2 Stimmen, rund 5 MB) ebenso: geladen wird
        // nur Sprache und Stimme, die jemand nutzt, beim ersten Start.
        // Freigestellte Übungsbilder (public/uebungen, R7) wie die Testbilder:
        // je Platz nur die passende Breite, beim ersten Ansehen gespeichert.
        // Fotomotive (public/motive, docs/design/BILDREGISTER.md) ebenso.
        globIgnores: ['testbilder/**', 'uebungen/**', 'motive/**', 'mediapipe/**', 'models/**', 'voice/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith('/mediapipe/') || url.pathname.startsWith('/models/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pose',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith('/voice/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'voice',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith('/testbilder/') || url.pathname.startsWith('/uebungen/') || url.pathname.startsWith('/motive/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'testbilder',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Empfang und Anzeige von Push-Nachrichten (public/push-sw.js).
        // Keine HTML-Seite an der Stelle einer Datei, gemerktes 404 umgehen (public/sw-vorrat.js).
        // Einmalige Ablösung der alten, selbst aktivierenden Fassung (public/sw-uebernahme.js).
        importScripts: ['sw-vorrat.js', 'push-sw.js', 'sw-uebernahme.js'],
      },
    }),
  ],
})
