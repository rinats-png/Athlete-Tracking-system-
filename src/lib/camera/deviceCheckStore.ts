import type { DeviceCheckRun } from './deviceCheck'
import type { RawCapture } from './telemetry'

/**
 * Ablage der Prüfmodus-Durchgänge (R12.17) — NUR auf diesem Gerät.
 *
 * Kein Teil des Datenbestands (`kydon.data.v1`), deshalb weder im Abgleich
 * noch in Sicherungen: Prüfdaten sind Messdaten der Technik, keine
 * Trainingsdaten eines Athleten. Eigener Schlüssel, klein gehalten:
 * höchstens `MAX_RUNS` Durchgänge und `MAX_BYTES`, ältere fallen heraus, damit
 * der gemeinsame Speicher des Browsers nie dem Datenbestand den Platz nimmt.
 *
 * ROHDATEN (Körperpunkte je Bild, nur ausdrücklich eingeschaltet) liegen NUR
 * im Arbeitsspeicher dieser Seite (`rawById`): sie wären für den Speicher zu
 * groß (rund 0,5–1,5 MB je Minute) und sollen ohnehin nicht liegen bleiben.
 * Wer sie braucht, exportiert vor dem Schließen.
 */

export const DEVICE_CHECK_KEY = 'kydon.pruefmodus.v1'
export const MAX_RUNS = 100
export const MAX_BYTES = 1_000_000

const rawById = new Map<string, RawCapture>()

type Stored = { version: 1; runs: DeviceCheckRun[] }

export function loadRuns(): DeviceCheckRun[] {
  try {
    const text = localStorage.getItem(DEVICE_CHECK_KEY)
    if (!text) return []
    const parsed = JSON.parse(text) as Partial<Stored>
    const runs = Array.isArray(parsed.runs) ? parsed.runs : []
    return runs.map((r) => ({ ...r, raw: rawById.get(r.id) ?? null }))
  } catch {
    return []
  }
}

/** Speichern ohne Rohdaten; ältere Durchgänge fallen heraus, bis es passt. Liefert, was gespeichert ist. */
export function saveRuns(runs: readonly DeviceCheckRun[]): { saved: number; dropped: number; ok: boolean } {
  const plain = runs.map(({ raw, ...rest }) => {
    void raw
    return rest
  })
  let keep = plain.slice(-MAX_RUNS)
  let text = JSON.stringify({ version: 1, runs: keep } satisfies { version: 1; runs: Omit<DeviceCheckRun, 'raw'>[] })
  while (text.length > MAX_BYTES && keep.length > 1) {
    keep = keep.slice(1)
    text = JSON.stringify({ version: 1, runs: keep })
  }
  try {
    localStorage.setItem(DEVICE_CHECK_KEY, text)
    const ids = new Set(keep.map((r) => r.id))
    for (const id of [...rawById.keys()]) if (!ids.has(id)) rawById.delete(id)
    return { saved: keep.length, dropped: plain.length - keep.length, ok: true }
  } catch {
    return { saved: 0, dropped: plain.length, ok: false }
  }
}

export function addRun(run: DeviceCheckRun): { runs: DeviceCheckRun[]; ok: boolean } {
  if (run.raw) rawById.set(run.id, run.raw)
  const next = [...loadRuns().filter((r) => r.id !== run.id), run]
  const res = saveRuns(next)
  return { runs: loadRuns(), ok: res.ok }
}

export function removeRun(id: string): DeviceCheckRun[] {
  rawById.delete(id)
  saveRuns(loadRuns().filter((r) => r.id !== id))
  return loadRuns()
}

export function clearRuns(): void {
  rawById.clear()
  try {
    localStorage.removeItem(DEVICE_CHECK_KEY)
  } catch {
    // nichts zu tun
  }
}
