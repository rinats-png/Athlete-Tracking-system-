import { errorBandForVideo, errorBandFrontal, type FrontalErrorBand, type VideoConditions } from '@/domain/gaitSynthetic'
import type { GaitErrorBand } from '@/domain/gait'

/**
 * Fehlerband der Laufanalyse in einem eigenen Faden (R12.19e, V1 in
 * docs/r12/performance.md §12.5).
 *
 * Das Band rechnet 2 + 24 Durchläufe am künstlichen Läufer. Im Hauptfaden
 * hielt jedes Stück die Oberfläche bis zu 0,7–0,9 s fest (4× gedrosselt). Hier
 * rechnet ein Modul-Worker (`gaitBand.worker.ts`, dieselbe Herkunft wie die
 * App, also unter `worker-src 'self'`) dieselben Funktionen aus `src/domain`
 * mit denselben Saaten — das Ergebnis ist dasselbe, Zahl für Zahl.
 *
 * Je Rechnung ein Worker, danach `terminate()`: nichts bleibt zwischen zwei
 * Analysen liegen. «Abbrechen» beendet den Worker sofort. Lässt sich kein
 * Worker anlegen oder laden (alter Browser, gesperrt), rechnet der Hauptfaden
 * wie bisher, in Häppchen.
 */
export type BandJob =
  | { kind: 'side'; frameRate: number; noiseRel: number; opts: { runs: number; kinematics: boolean; conditions: VideoConditions } }
  | { kind: 'front'; frameRate: number; noiseRel: number; opts: { runs: number; conditions: VideoConditions } }

export type BandResult<J extends BandJob> = J extends { kind: 'side' } ? GaitErrorBand : FrontalErrorBand

/** Nachrichten des Workers. */
export type BandMessage = { type: 'progress'; share: number } | { type: 'done'; band: GaitErrorBand | FrontalErrorBand } | { type: 'error'; message: string }

const aborted = () => new DOMException('aborted', 'AbortError')
const breathe = () => new Promise<void>((r) => setTimeout(r, 0))

/** Dieselbe Rechnung im Hauptfaden (Rückfall und Vergleich). */
export async function bandOnMainThread(job: BandJob, onProgress: (share: number) => void, signal?: AbortSignal): Promise<GaitErrorBand | FrontalErrorBand> {
  const progress = async (share: number) => {
    if (signal?.aborted) throw aborted()
    onProgress(share)
    await breathe()
  }
  return job.kind === 'side' ? errorBandForVideo(job.frameRate, job.noiseRel, { ...job.opts, onProgress: progress }) : errorBandFrontal(job.frameRate, job.noiseRel, { ...job.opts, onProgress: progress })
}

/** Rechnet das Band im Worker; ohne Worker im Hauptfaden. */
export function computeBand<J extends BandJob>(job: J, onProgress: (share: number) => void, signal?: AbortSignal): Promise<BandResult<J>> {
  if (signal?.aborted) return Promise.reject(aborted())
  let worker: Worker
  try {
    if (typeof Worker === 'undefined') throw new Error('kein Worker')
    worker = new Worker(new URL('./gaitBand.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return bandOnMainThread(job, onProgress, signal) as Promise<BandResult<J>>
  }
  return new Promise<BandResult<J>>((resolve, reject) => {
    let started = false
    const stop = () => {
      worker.onmessage = null
      worker.onerror = null
      worker.terminate()
      signal?.removeEventListener('abort', onAbort)
    }
    const onAbort = () => {
      stop()
      reject(aborted())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    worker.onmessage = (e: MessageEvent<BandMessage>) => {
      const m = e.data
      started = true
      if (m.type === 'progress') onProgress(m.share)
      else if (m.type === 'done') {
        stop()
        resolve(m.band as BandResult<J>)
      } else {
        stop()
        reject(new Error(m.message))
      }
    }
    // Worker ließ sich nicht laden (gesperrt, nicht erreichbar): wie bisher im Hauptfaden.
    worker.onerror = (ev) => {
      ev.preventDefault?.()
      stop()
      if (started) reject(new Error('Fehlerband: Worker abgebrochen'))
      else (bandOnMainThread(job, onProgress, signal) as Promise<BandResult<J>>).then(resolve, reject)
    }
    worker.postMessage(job)
  })
}
