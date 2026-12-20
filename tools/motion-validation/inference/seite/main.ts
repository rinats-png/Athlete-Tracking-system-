/**
 * Benchmark-Laufzeit (R13.5), Seite im Browser. NUR FÜR ENTWICKLUNG: liegt
 * außerhalb von `src/` und wird nur vom eigenen Vite-Aufruf der Pipeline
 * (`tools/motion-validation/inference/vite.config.mjs`) ausgeliefert. Der
 * Produktionsbau kennt sie nicht (Prüffall
 * tests/motionValidation/produktionsbau.spec.ts sucht die Kennung
 * KYDON_BENCHMARK_LAUFZEIT im Bau).
 *
 * Gesteuert von Playwright (`laufzeit.mjs`) über `window.__kydonBenchmark`.
 * Die Seite bekommt eine undurchsichtige Video-Adresse (`/__video/<token>`)
 * und die Benchmark-Konfiguration — nie Dateinamen, Labels oder Kategorien.
 *
 * Je Bild genau einmal: dekodieren (echter Zeitstempel), erkennen, App-Punkte
 * bilden, zählen, Merkmale, Qualität (alles über `appAdapter.ts`).
 */
import { helligkeit, ladeErkennung, neueAuswertung, neuerRatenbegrenzer, ALGO_VERSION, AUFSTELLHILFE, type Erkennung, type Landmark, type LumaStats } from './appAdapter'
import type { Auftrag, BildRoh, Ergebnis, Wiederholung } from './typen'

export const KENNUNG = 'KYDON_BENCHMARK_LAUFZEIT'

type FrameMeta = { mediaTime: number; presentedFrames: number }
type V = HTMLVideoElement & {
  requestVideoFrameCallback(cb: (now: number, meta: FrameMeta) => void): number
  cancelVideoFrameCallback(id: number): void
}

const warte = (el: EventTarget, ok: string, ms: number) =>
  new Promise<void>((resolve, reject) => {
    const fertig = () => {
      clearTimeout(t)
      el.removeEventListener(ok, gut)
      el.removeEventListener('error', schlecht)
    }
    const gut = () => {
      fertig()
      resolve()
    }
    const schlecht = () => {
      fertig()
      reject(new Error(`Video: ${ok} fehlgeschlagen`))
    }
    const t = setTimeout(() => {
      fertig()
      reject(new Error(`Video: ${ok} nach ${ms} ms nicht eingetreten`))
    }, ms)
    el.addEventListener(ok, gut)
    el.addEventListener('error', schlecht)
  })

/** Kleiner Zufallsgenerator mit Startwert (ausgelassene Bilder reproduzierbar). */
function zufall(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

/** Analysegröße: wie die Kamera der App (Stufe 480 = in 640 × 480 eingepasst, 720 = 1280 × 720) oder Original. */
function analyseGroesse(w: number, h: number, stufe: Auftrag['erkennung']['aufloesung']): { w: number; h: number } | null {
  if (stufe === 'original') return null
  const box = stufe === 720 ? { w: 1280, h: 720 } : { w: 640, h: 480 }
  const f = Math.min(1, box.w / w, box.h / h)
  return { w: Math.round(w * f), h: Math.round(h * f) }
}

const runde = (x: number) => x

function rohPunkte(r: { x: number; y: number; z: number; visibility: number; presence?: number }[]): number[][] {
  return r.map((p) => (p.presence != null ? [runde(p.x), runde(p.y), runde(p.z), runde(p.visibility), runde(p.presence)] : [runde(p.x), runde(p.y), runde(p.z), runde(p.visibility)]))
}
const alsLandmarks = (r: number[][] | null): Landmark[] | null => (r ? r.map((p) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null)
const alsWelt = (r: number[][] | null) => (r ? r.map((p) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null)

let erkennung: Erkennung | null = null
let erkennungSchluessel = ''

async function sichereErkennung(a: Auftrag) {
  const key = `${a.erkennung.model}:${a.erkennung.delegate}`
  // Je Video eine frische Erkennung: der Videomodus verfolgt die Person über die Bilder,
  // und jedes Video beginnt bei Zeit 0 (wie ein neu geöffneter Kamerazähler).
  if (erkennung) erkennung.schliessen()
  erkennung = await ladeErkennung(a.erkennung.model, a.erkennung.delegate)
  erkennungSchluessel = key
  return erkennung
}

/** Auswertung einer gespeicherten Punktfolge (ohne Erkennung) — derselbe App-Weg. */
function werteAus(bilder: BildRoh[], regeln: string[], modell: string | null): Ergebnis['auswertung'] {
  const aw = neueAuswertung(regeln)
  let letzte = 0
  for (const b of bilder) {
    if (b.ausgelassen) continue
    aw.bild({ ms: b.ms, raw: alsLandmarks(b.raw), world: alsWelt(b.welt), aspect: b.aspect, luma: b.luma as LumaStats | null })
    letzte = b.ms / 1000
  }
  const e = aw.ende(letzte, modell)
  return { algo: ALGO_VERSION, ...e }
}

async function verarbeite(a: Auftrag): Promise<Ergebnis> {
  const t0 = performance.now()
  const video = document.getElementById('video') as V
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = a.videoUrl
  await warte(video, 'loadeddata', 30000)
  const W = video.videoWidth
  const H = video.videoHeight
  const dauer = Number.isFinite(video.duration) ? video.duration : null
  const groesse = analyseGroesse(W, H, a.erkennung.aufloesung)
  const canvas = document.getElementById('analyse') as HTMLCanvasElement
  const ctx = groesse ? canvas.getContext('2d', { willReadFrequently: false }) : null
  if (groesse) {
    canvas.width = groesse.w
    canvas.height = groesse.h
  }
  const klein = document.createElement('canvas')
  klein.width = 32
  klein.height = 24
  const kctx = klein.getContext('2d', { willReadFrequently: true })!
  const det = await sichereErkennung(a)
  const ladeMs = performance.now() - t0
  const gate = a.leistung.geraetMs != null ? neuerRatenbegrenzer() : null
  const rnd = zufall(a.leistung.seed ?? 1)
  const minAbstand = a.leistung.fps ? 1000 / a.leistung.fps : 0
  let letzteVerarbeitet = -Infinity
  const bilder: BildRoh[] = []
  const zeitabweichung: number[] = []
  let ohnePerson = 0
  let fehler: string | null = null
  let letzteMs = -Infinity

  // Ein dekodiertes Bild (Zeit in s laut Browser) einmal verarbeiten.
  const einBild = (mediaTime: number, ptsErwartet: number | null) => {
    const ms = mediaTime * 1000
    if (!(ms > letzteMs)) return // doppelt dargestelltes Bild: die Erkennung verlangt streng steigende Zeiten
    letzteMs = ms
    if (ptsErwartet != null) zeitabweichung.push(Math.abs(mediaTime - ptsErwartet))
    let auslassen = false
    if (minAbstand && ms - letzteVerarbeitet + 1e-6 < minAbstand - 1) auslassen = true
    if (!auslassen && a.leistung.auslassen && rnd() < a.leistung.auslassen) auslassen = true
    if (!auslassen && gate && !gate.offer(ms)) auslassen = true
    if (auslassen) {
      bilder.push({ ms, ausgelassen: true, raw: null, welt: null, aspect: W / H, luma: null, procMs: null })
      return
    }
    letzteVerarbeitet = ms
    const quelle: HTMLVideoElement | HTMLCanvasElement = groesse ? canvas : video
    if (groesse && ctx) ctx.drawImage(video, 0, 0, groesse.w, groesse.h)
    const p0 = performance.now()
    const res = det.erkenne(quelle, ms)
    const procMs = performance.now() - p0
    if (gate) gate.report(a.leistung.geraetMs as number)
    kctx.drawImage(video, 0, 0, 32, 24)
    const raw = res ? rohPunkte(res.image) : null
    const luma = helligkeit(kctx.getImageData(0, 0, 32, 24).data, 32, 24, alsLandmarks(raw))
    if (!res) ohnePerson++
    bilder.push({ ms, ausgelassen: false, raw, welt: res?.world ? rohPunkte(res.world) : null, aspect: res?.aspect ?? W / H, luma, procMs })
  }

  try {
    if (a.dekodierung === 'suchen' && a.pts?.length) {
      // Bildgenau: je Bild an die Mitte seines Darstellungsintervalls suchen; Zeitstempel = mediaTime des tatsächlich gezeigten Bildes.
      const pts = a.pts
      for (let i = 0; i < pts.length; i++) {
        const ende = i + 1 < pts.length ? pts[i + 1] : pts[i] + (pts.length > 1 ? (pts[i] - pts[i - 1]) : 1 / 30)
        const ziel = (pts[i] + ende) / 2
        let meta: FrameMeta | null = null
        const rv = new Promise<void>((resolve) => {
          const id = video.requestVideoFrameCallback((_n, m) => {
            meta = m
            resolve()
          })
          setTimeout(() => {
            video.cancelVideoFrameCallback(id)
            resolve()
          }, 2000)
        })
        const gesucht = warte(video, 'seeked', 15000)
        video.currentTime = ziel
        await gesucht
        await rv
        const m = meta as FrameMeta | null
        einBild(m ? m.mediaTime : pts[i], pts[i])
      }
    } else {
      // Abspielen mit Halt nach jedem Bild (wie videoFrames.eachFrame): mediaTime je Bild, ausgelassene über presentedFrames.
      await new Promise<void>((resolve, reject) => {
        let rate = 1
        let lastPresented = -1
        let fertig = false
        let wache: ReturnType<typeof setTimeout> | null = null
        const schluss = () => {
          if (fertig) return
          fertig = true
          if (wache) clearTimeout(wache)
          video.pause()
          resolve()
        }
        const scharf = () => {
          if (wache) clearTimeout(wache)
          wache = setTimeout(schluss, 5000)
        }
        const onFrame = (_n: number, m: FrameMeta) => {
          if (fertig) return
          video.pause()
          if (lastPresented >= 0 && m.presentedFrames > lastPresented + 1) {
            fallenGelassen += m.presentedFrames - lastPresented - 1
            if (rate > 0.125) video.playbackRate = rate /= 2
          }
          lastPresented = m.presentedFrames
          try {
            einBild(m.mediaTime, null)
          } catch (e) {
            fertig = true
            reject(e)
            return
          }
          if (video.ended || m.mediaTime >= video.duration - 1e-3) return schluss()
          video.requestVideoFrameCallback(onFrame)
          scharf()
          video.play().catch(schluss)
        }
        video.addEventListener('ended', schluss, { once: true })
        video.requestVideoFrameCallback(onFrame)
        scharf()
        video.play().catch(reject)
      })
    }
  } catch (e) {
    fehler = e instanceof Error ? e.message : String(e)
  }
  const rechenMs = performance.now() - t0
  const auswertung = werteAus(bilder, a.auswertung.regeln, det.info.model)
  video.removeAttribute('src')
  video.load()
  const proc = bilder.map((b) => b.procMs).filter((x): x is number => x != null)
  return {
    meta: { breite: W, hoehe: H, analyse: groesse, dauer, bilder: bilder.length, verarbeitet: proc.length, ohnePerson, zeitabweichungMax: zeitabweichung.length ? Math.max(...zeitabweichung) : null, fallenGelassen, dekodierung: a.dekodierung },
    erkennung: { ...det.info, schluessel: erkennungSchluessel },
    leistung: { ladeMs, gesamtMs: rechenMs, procMs: proc, speicherMb: speicher() },
    bilder,
    auswertung,
    fehler,
  }
}
let fallenGelassen = 0

function speicher(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
  return m ? Math.round((m.usedJSHeapSize / 1048576) * 10) / 10 : null
}

const api = {
  kennung: KENNUNG,
  aufstellhilfe: AUFSTELLHILFE,
  async verarbeite(a: Auftrag): Promise<Ergebnis> {
    fallenGelassen = 0
    return verarbeite(a)
  },
  wiederhole(w: Wiederholung): Ergebnis['auswertung'] {
    return werteAus(w.bilder, w.regeln, w.modell)
  },
}
;(window as unknown as { __kydonBenchmark: typeof api }).__kydonBenchmark = api
document.title = `${KENNUNG} bereit`
