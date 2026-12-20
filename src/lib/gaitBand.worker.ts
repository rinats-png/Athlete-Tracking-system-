import { errorBandForVideo, errorBandFrontal } from '@/domain/gaitSynthetic'
import type { BandJob, BandMessage } from './gaitBandJob'

/**
 * Worker für das Fehlerband der Laufanalyse (R12.19e, `gaitBandJob.ts`).
 * Rechnet genau die Funktionen aus `src/domain` mit denselben Saaten; meldet
 * den Fortschritt je Durchlauf. Kein DOM, kein Speicher, kein Netz.
 */
const scope = self as unknown as { onmessage: ((e: MessageEvent<BandJob>) => void) | null; postMessage: (m: BandMessage) => void }

scope.onmessage = (e) => {
  const job = e.data
  const onProgress = (share: number) => scope.postMessage({ type: 'progress', share })
  const run = job.kind === 'side' ? errorBandForVideo(job.frameRate, job.noiseRel, { ...job.opts, onProgress }) : errorBandFrontal(job.frameRate, job.noiseRel, { ...job.opts, onProgress })
  run.then(
    (band) => scope.postMessage({ type: 'done', band }),
    (err: unknown) => scope.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) }),
  )
}
