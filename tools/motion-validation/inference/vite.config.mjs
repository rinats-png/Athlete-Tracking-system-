/**
 * Eigener Vite-Aufruf der Benchmark-Laufzeit (R13.5) — NUR Entwicklung.
 *
 * Wurzel ist `inference/seite/`, nicht das Repository: Der Produktionsbau
 * (`vite.config.ts`, Eingang index.html der App) sieht diese Seite nie.
 * Modelle und WebAssembly kommen aus demselben `public/` wie in der App
 * (`/models/…`, `/mediapipe/…`), der Code über denselben Alias `@` → src.
 *
 * Videos liefert eine Zwischenschicht unter `/__video/<token>` aus (mit
 * Range-Anfragen, damit der Browser suchen kann). Die Zuordnung Token → Datei
 * hält der Aufrufer (`laufzeit.mjs`); die Seite sieht nie einen Dateinamen.
 */
import path from 'node:path'
import { copyFileSync, createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = path.resolve(hier, '../../..')

/** WebAssembly der Erkennung nach public/mediapipe, wie `copyMediapipe` im App-Bau. */
export function kopiereMediapipe() {
  const from = path.join(wurzel, 'node_modules/@mediapipe/tasks-vision/wasm')
  const to = path.join(wurzel, 'public/mediapipe')
  mkdirSync(to, { recursive: true })
  for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(path.join(from, f), path.join(to, f))
}

function videoQuelle(videos) {
  return {
    name: 'kydon-benchmark-videos',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/__video\/([A-Za-z0-9_-]+)/.exec(req.url ?? '')
        if (!m) return next()
        const datei = videos.get(m[1])
        if (!datei || !existsSync(datei)) {
          res.statusCode = 404
          return res.end()
        }
        const gr = statSync(datei).size
        const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '')
        res.setHeader('Accept-Ranges', 'bytes')
        res.setHeader('Content-Type', 'video/mp4')
        res.setHeader('Cache-Control', 'no-store')
        if (range) {
          const start = range[1] ? Number(range[1]) : 0
          const ende = range[2] ? Math.min(Number(range[2]), gr - 1) : gr - 1
          res.statusCode = 206
          res.setHeader('Content-Range', `bytes ${start}-${ende}/${gr}`)
          res.setHeader('Content-Length', String(ende - start + 1))
          createReadStream(datei, { start, end: ende }).pipe(res)
        } else {
          res.setHeader('Content-Length', String(gr))
          createReadStream(datei).pipe(res)
        }
      })
    },
  }
}

/**
 * Modelldateien, die NICHT in public/ liegen und nie ausgeliefert werden (R13.20-H, Modellvergleich):
 * `pose_landmarker_heavy.task` aus `<KYDON_DATEN>/_modelle/mediapipe/`. Die App kennt nur lite und
 * full; heavy gibt es ausschließlich auf dieser Prüfseite.
 */
export function zusatzModell(name) {
  if (!/^pose_landmarker_heavy\.task$/.test(name)) return null
  return path.join(process.env.KYDON_DATEN ?? '/home/user/kydon-daten', '_modelle', 'mediapipe', name)
}

export function zusatzModelle() {
  return {
    name: 'kydon-benchmark-zusatzmodelle',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/models\/([A-Za-z0-9_.-]+)$/.exec(req.url ?? '')
        const datei = m ? zusatzModell(m[1]) : null
        if (!datei || existsSync(path.join(wurzel, 'public/models', m[1]))) return next()
        if (!existsSync(datei)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', 'application/octet-stream')
        res.setHeader('Content-Length', String(statSync(datei).size))
        res.setHeader('Cache-Control', 'no-store')
        createReadStream(datei).pipe(res)
      })
    },
  }
}

/** Konfiguration; `videos` = Map Token → absoluter Pfad. */
export function benchmarkKonfig(videos, port) {
  return {
    configFile: false,
    root: path.join(hier, 'seite'),
    publicDir: path.join(wurzel, 'public'),
    cacheDir: path.join(wurzel, 'node_modules/.vite-benchmark'),
    logLevel: 'error',
    define: { __APP_VERSION__: JSON.stringify('benchmark') },
    resolve: { alias: { '@': path.join(wurzel, 'src') } },
    server: { host: '127.0.0.1', port, strictPort: true, hmr: false, fs: { allow: [wurzel] } },
    optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
    plugins: [videoQuelle(videos), zusatzModelle()],
  }
}
