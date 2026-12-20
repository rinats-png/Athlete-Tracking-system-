import type { DeviceCheckRun, StillRun } from './deviceCheck'
import type { EnergySession } from './energy'
import type { RawCapture } from './telemetry'
import { normalizeProtocol, type DeviceProtocol } from '@/domain/deviceProtocol'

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

// ---------------------------------------------------------------------------
// Ruhemessungen (Rauschen und Glättung, R12.17 für R12.4): eigener Schlüssel,
// höchstens MAX_STILLS; Rohdaten wie oben nur im Arbeitsspeicher.

export const STILL_KEY = 'kydon.pruefmodus.ruhe.v1'
export const MAX_STILLS = 20
const stillRaw = new Map<string, RawCapture>()

export function loadStills(): StillRun[] {
  try {
    const text = localStorage.getItem(STILL_KEY)
    if (!text) return []
    const parsed = JSON.parse(text) as { stills?: StillRun[] }
    return (Array.isArray(parsed.stills) ? parsed.stills : []).map((r) => ({ ...r, raw: stillRaw.get(r.id) ?? null }))
  } catch {
    return []
  }
}

export function addStill(run: StillRun): { stills: StillRun[]; ok: boolean } {
  if (run.raw) stillRaw.set(run.id, run.raw)
  const keep = [...loadStills().filter((r) => r.id !== run.id), run].slice(-MAX_STILLS).map(({ raw, ...rest }) => {
    void raw
    return rest
  })
  try {
    localStorage.setItem(STILL_KEY, JSON.stringify({ version: 1, stills: keep }))
    const ids = new Set(keep.map((r) => r.id))
    for (const id of [...stillRaw.keys()]) if (!ids.has(id)) stillRaw.delete(id)
    return { stills: loadStills(), ok: true }
  } catch {
    return { stills: [...loadStills(), run], ok: false }
  }
}

export function clearStills(): void {
  stillRaw.clear()
  try {
    localStorage.removeItem(STILL_KEY)
  } catch {
    // nichts zu tun
  }
}

// ---------------------------------------------------------------------------
// Freie Messungen «Akku und Wärme» (R12.16 Teil 2): eigener Schlüssel,
// höchstens MAX_ENERGY; nur Zahlen der Technik (Akku, CPU-Druck, Bildrate).

export const ENERGY_KEY = 'kydon.pruefmodus.energie.v1'
export const MAX_ENERGY = 20

export function loadEnergy(): EnergySession[] {
  try {
    const text = localStorage.getItem(ENERGY_KEY)
    if (!text) return []
    const parsed = JSON.parse(text) as { sessions?: EnergySession[] }
    return Array.isArray(parsed.sessions) ? parsed.sessions : []
  } catch {
    return []
  }
}

export function addEnergy(session: EnergySession): { sessions: EnergySession[]; ok: boolean } {
  const keep = [...loadEnergy().filter((r) => r.id !== session.id), session].slice(-MAX_ENERGY)
  try {
    localStorage.setItem(ENERGY_KEY, JSON.stringify({ version: 1, sessions: keep }))
    return { sessions: keep, ok: true }
  } catch {
    return { sessions: keep, ok: false }
  }
}

export function removeEnergy(id: string): EnergySession[] {
  const keep = loadEnergy().filter((r) => r.id !== id)
  try {
    if (keep.length) localStorage.setItem(ENERGY_KEY, JSON.stringify({ version: 1, sessions: keep }))
    else localStorage.removeItem(ENERGY_KEY)
  } catch {
    // nichts zu tun
  }
  return loadEnergy()
}

export function clearEnergy(): void {
  try {
    localStorage.removeItem(ENERGY_KEY)
  } catch {
    // nichts zu tun
  }
}

// ---------------------------------------------------------------------------
// Geführter Testablauf (R12.19d): EIN laufendes Protokoll, eigener Schlüssel
// wie die übrigen Prüfmodus-Daten (nicht im Datenbestand, kein Abgleich,
// keine Schemaänderung). Klein: je Schritt nur Abschriften, höchstens
// MAX_LINKS Durchgänge und MAX_CYCLES Zyklen (`domain/deviceProtocol`).

export const PROTOCOL_KEY = 'kydon.pruefmodus.ablauf.v1'

export function loadProtocol(): DeviceProtocol | null {
  try {
    const text = localStorage.getItem(PROTOCOL_KEY)
    return text ? normalizeProtocol(JSON.parse(text)) : null
  } catch {
    return null
  }
}

export function saveProtocol(p: DeviceProtocol): boolean {
  try {
    localStorage.setItem(PROTOCOL_KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}

export function clearProtocol(): void {
  try {
    localStorage.removeItem(PROTOCOL_KEY)
  } catch {
    // nichts zu tun
  }
}
