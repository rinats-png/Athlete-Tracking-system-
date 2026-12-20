/**
 * ADAPTER ZUR APP (R13.5) — die EINZIGE Datei der Benchmark-Laufzeit, die
 * produktiven KYDON-Code importiert. Alles andere der Laufzeit spricht nur
 * mit dieser Datei. Ändert sich der produktive Weg (R12.19a bringt den einen
 * Vorverarbeitungsweg mit Skelettmodul im Livepfad), wird NUR diese Datei
 * umgestellt.
 *
 * Abgebildet ist (Stand R12.19f, nach R12.19a) genau der Weg des
 * Kamerazählers `src/features/workout/CameraCounter.tsx`, Bühne «zählen»:
 *
 *   loadPoseDetector({ model, delegate })            src/lib/pose.ts
 *   je Kamerabild (Zeitstempel ms, streng steigend):
 *     res = detector.detectPose(quelle, ms)          (EINE Erkennung je Bild)
 *     raw = res?.image ?? null                       (mit z, für Rohdaten)
 *     stepSession(session, { t: ms/1000, aspect, image: raw, world }, { count })
 *                                                    src/domain/motionSession.ts — Vorverarbeitung
 *                                                    (Skelettmodul, `motionPipeline`), dann der Zähler
 *     lm  = Punkte des Standardverfahrens (2D)       für Ansicht, Biomechanik, Aufnahmequalität
 *     stepPerspective(persp, regel, ms/1000, lm, aspect)   src/domain/perspective.ts — Haken «Ansicht»
 *     bio = pushBiomechFrame(bio, ms/1000, lm, null, aspect); collectNewReps(bio, counter.reps.reps)
 *     alle SAMPLE_MS: assessCapture({ luma, lm, world, aspect })   src/lib/camera/quality.ts
 *   Satzende: finishSession → mainCounter → counterSummary
 *
 * Bis R12.19f zählte der Adapter mit `appLandmarks` ohne Skelettmodul,
 * die App seit R12.19a mit Vorverarbeitung — die Benchmark-Laufzeit rechnete
 * also nicht mehr wie die App (Prüffall tests/motionValidation/gleichheit.spec.ts
 * war rot). Die Vorverarbeitung hängt nicht an der Regel: sie läuft je Bild
 * einmal, jede Regel zählt dieselben vorverarbeiteten Punkte
 * (`countPrepared`, wie der Prüfstand `tests/motion/zaehler.ts`).
 *
 * Nicht abgebildet (bewusst, Benchmark-Konfiguration statt Bedienung):
 * - Die Aufstellhilfe sperrt das Zählen nicht: gezählt wird ab dem ersten
 *   Bild wie nach «Ohne Haken zählen». Ihre Haken (Körper, Ansicht, Licht,
 *   ruhig) werden je Bild mitgeschrieben, damit sichtbar ist, ob und wann
 *   die App das Zählen freigegeben hätte.
 * - Urteile über Kriterien (Vorschau) entstehen nicht; nur Messwerte.
 * - Die Regel kommt aus der Benchmark-Konfiguration (wie die App sie für eine
 *   Bibliotheksübung wählt, `cameraRuleFor`), nie aus Dateinamen oder Labels.
 *
 * Konstanten der Aufstellhilfe stehen in CameraCounter.tsx nicht exportiert;
 * hier gespiegelt, ein Quellprüffall hält sie gleich.
 */
import { bestAngle, cameraRuleFor, cameraVelocityLoss, counterSummary, missingPoints, type CounterSummary, type Landmark } from '@/domain/repCounter'
import { countPrepared, finishSession, mainCounter, startSession, type MotionSession } from '@/domain/motionSession'
import { startPipeline, stepPipeline, STANDARD_METHOD, type PipelineState } from '@/domain/motionPipeline'
import { startPerspective, stepPerspective, type PerspectiveState } from '@/domain/perspective'
import { collectNewReps, pushBiomechFrame, startBiomech, type BiomechState, type RepFeatures } from '@/domain/biomech'
import { assessCapture, lumaStats, personBox, QUALITY_LIMITS, type LumaStats } from '@/lib/camera/quality'
import { createRateGate, type RateGate } from '@/lib/camera/adaptive'
import { loadPoseDetector, type PoseDelegate, type PoseModel, type PoseResult } from '@/lib/pose'
import { CAMERA_EXERCISE_BY_ID } from '@/data/cameraExercises'
import { fromCounterSummary, MOTION_ALGO_VERSION, poseModelId, type MotionSetSummaryV1 } from '@/domain/motionRecord'

export type { Landmark, CounterSummary, RepFeatures, PoseResult, LumaStats, MotionSetSummaryV1 }

/** Gespiegelt aus CameraCounter.tsx (Quellprüffall hält sie gleich). */
export const AUFSTELLHILFE = {
  READY_MS: 1500,
  MIN_BRIGHTNESS: QUALITY_LIMITS.minBrightness,
  MAX_JITTER: 0.02,
  SAMPLE_MS: 250,
} as const

export const ALGO_VERSION = MOTION_ALGO_VERSION

/** Erkennung wie im Kamerazähler: derselbe Lader, dieselben Optionen. */
export interface Erkennung {
  info: { model: PoseModel; delegate: PoseDelegate; loadMs: number; gpuError: string | null; usageLog?: string }
  /** Genau eine Erkennung des Bildes; null ohne Person. */
  erkenne(quelle: HTMLVideoElement | HTMLCanvasElement | ImageBitmap, ms: number): PoseResult | null
  schliessen(): void
}

export async function ladeErkennung(model: PoseModel, delegate: PoseDelegate | 'auto'): Promise<Erkennung> {
  const d = await loadPoseDetector({ model, delegate, mode: 'VIDEO' })
  return {
    info: d.info,
    erkenne: (q, ms) => d.detectPose(q, ms),
    schliessen: () => d.close(),
  }
}

/** Helligkeit eines verkleinerten Bildes (32 × 24) wie `sampleLuma` im Kamerazähler. */
export function helligkeit(data: ArrayLike<number>, w: number, h: number, lm: Landmark[] | null): LumaStats {
  return lumaStats(data, w, h, personBox(lm))
}

/** Regel, wie die App sie wählt: Bibliotheks-Id (`EX_…`) oder Katalog-Id einer Kamera-Regel. */
export function regelFuer(id: string) {
  return cameraRuleFor(id) ?? CAMERA_EXERCISE_BY_ID.get(id) ?? null
}

/** Ein Bild für die Auswertung: Zeit in ms (wie der Zähler sie bekommt), Rohpunkte, Welt, Seitenverhältnis, Helligkeit. */
export interface AppBild {
  ms: number
  raw: Landmark[] | null
  world: { x: number; y: number; z: number; visibility: number }[] | null
  aspect: number
  luma: LumaStats | null
}

/** Je Bild und Regel: was die App sieht und misst. */
export interface BildMessung {
  /** Punkte der Regel fehlen (missingPoints) — wie der Haken «Körper». */
  fehlend: string[]
  /** Winkel der produktiven Berechnung (bestAngle, besser sichtbare Seite). */
  hueft: number | null
  knie: number | null
  rumpf: number | null
  seite: 0 | 1 | null
  ansicht: string
  ansichtPasst: boolean
}

export interface RegelErgebnis {
  regel: string
  summary: CounterSummary
  merkmale: RepFeatures[]
  /** Bewegungsdaten des Satzes (`kydon.bewegung.v1`, wie beim Übernehmen ins Satz-Log); null ohne Wiederholung. */
  bewegung: MotionSetSummaryV1 | null
  bewegungFehler: string | null
  /** Zeitpunkte (s), zu denen die angezeigte Zahl stieg; letzte ggf. erst bei `finishCounter`. */
  ereignisse: number[]
  nachzaehlung: number
  /** Ab wann die Aufstellhilfe das Zählen freigegeben hätte (s), null = nie. */
  aufstellhilfeFrei: number | null
  bilder: BildMessung[]
  merkmalFehler: string | null
}

interface RegelLauf {
  regel: ReturnType<typeof regelFuer> & object
  session: MotionSession
  persp: PerspectiveState
  bio: BiomechState | null
  merkmale: RepFeatures[]
  ereignisse: number[]
  bilder: BildMessung[]
  readySince: number | null
  frei: number | null
  lastHip: { x: number; y: number } | null
  merkmalFehler: string | null
}

/**
 * Produktive Auswertung einer Punktfolge für eine oder mehrere Regeln — dieselben
 * Aufrufe, in derselben Reihenfolge, wie der Kamerazähler je Bild.
 */
export function neueAuswertung(regelIds: readonly string[]) {
  const laeufe: RegelLauf[] = regelIds.map((id) => {
    const regel = regelFuer(id)
    if (!regel) throw new Error(`Keine Regel für «${id}»`)
    return { regel, session: startSession(regel), persp: startPerspective(), bio: null, merkmale: [], ereignisse: [], bilder: [], readySince: null, frei: null, lastHip: null, merkmalFehler: null }
  })
  // Eine Vorverarbeitung für alle Regeln (sie hängt nicht an der Regel); Standardverfahren wie die App.
  let pipe: PipelineState = startPipeline()
  let lastSample = -Infinity
  const qualitaet: { t: number; warnungen: string[]; helligkeit: number | null }[] = []

  return {
    /** Ein Bild; liefert die App-Punkte (x, y, Sichtbarkeit), mit denen gezählt wurde. */
    bild(b: AppBild): Landmark[] | null {
      const t = b.ms / 1000
      const step = stepPipeline(pipe, { t, aspect: b.aspect, image: b.raw, world: b.world })
      pipe = step.state
      const lm = step.frame.points[STANDARD_METHOD]
      if (b.ms - lastSample >= AUFSTELLHILFE.SAMPLE_MS) {
        lastSample = b.ms
        const q = assessCapture({ luma: b.luma, lm, world: b.world, aspect: b.aspect })
        qualitaet.push({ t, warnungen: q.warnings, helligkeit: b.luma?.mean ?? null })
      }
      for (const L of laeufe) {
        // Haken der Aufstellhilfe (nur Beobachtung, sperrt nicht).
        const hip = lm?.[23] && lm?.[24] ? { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 } : null
        const still = hip != null && L.lastHip != null && Math.hypot(hip.x - L.lastHip.x, hip.y - L.lastHip.y) < AUFSTELLHILFE.MAX_JITTER
        L.lastHip = hip
        const fehlend = missingPoints(L.regel, lm)
        // Ansicht wie die Aufstellhilfe der App: Perspektivstufe zuverlässig oder schräg mit entfallenen Zusatzwerten.
        const view = stepPerspective(L.persp, L.regel, t, lm, b.aspect)
        L.persp = view.state
        const seen = view.view
        const passt = view.stage === 'zuverlaessig' || view.stage === 'eingeschraenkteZusatzwerte'
        const licht = (b.luma?.mean ?? 255) >= AUFSTELLHILFE.MIN_BRIGHTNESS
        if (L.frei == null) {
          if (fehlend.length === 0 && passt && licht && still) {
            L.readySince ??= b.ms
            if (b.ms - L.readySince >= AUFSTELLHILFE.READY_MS) L.frei = t
          } else L.readySince = null
        }
        // Zählen und Merkmale wie in der Bühne «zählen».
        const vor = mainCounter(L.session).reps.reps.length
        L.session = countPrepared(L.session, step.frame)
        const nach = mainCounter(L.session).reps.reps
        for (let j = vor; j < nach.length; j++) L.ereignisse.push(t)
        try {
          L.bio ??= startBiomech(L.regel, null)
          L.bio = pushBiomechFrame(L.bio, t, lm, null, b.aspect)
          const got = collectNewReps(L.bio, nach)
          L.bio = got.state
          if (got.features.length) L.merkmale.push(...got.features)
        } catch (e) {
          // Wie in der App: scheitern die Merkmale, zählt der Zähler weiter.
          L.bio = null
          L.merkmalFehler ??= e instanceof Error ? e.message : String(e)
        }
        const h = bestAngle('hip', lm, b.aspect)
        const k = bestAngle('knee', lm, b.aspect)
        const r = bestAngle('trunk', lm, b.aspect)
        L.bilder.push({ fehlend, hueft: h?.angle ?? null, knie: k?.angle ?? null, rumpf: r?.angle ?? null, seite: h?.side ?? null, ansicht: seen, ansichtPasst: passt })
      }
      return lm
    },
    /** Satzende: gepufferte Bilder zählen, Zusammenfassung wie beim Übernehmen. */
    ende(letzteT: number, modell: string | null): { regeln: RegelErgebnis[]; qualitaet: typeof qualitaet } {
      const regeln = laeufe.map((L) => {
        // Wie `finish()` im Kamerazähler: Glättungsfenster zählen, Merkmale der
        // Wiederholungen aus dem Fenster nachziehen, Bewegungsdaten bilden.
        const vor = mainCounter(L.session).reps.reps.length
        const done = mainCounter(finishSession(L.session))
        const reps = done.reps.reps
        for (let j = vor; j < reps.length; j++) L.ereignisse.push(letzteT)
        let feats = L.merkmale
        try {
          if (L.bio) feats = [...feats, ...collectNewReps(L.bio, reps).features]
        } catch (e) {
          L.merkmalFehler ??= e instanceof Error ? e.message : String(e)
        }
        const summary = counterSummary(done)
        let bewegung: MotionSetSummaryV1 | null = null
        let bewegungFehler: string | null = null
        try {
          // Zeitpunkt und Kennung fest: das Ergebnis soll reproduzierbar sein (die App setzt hier Uhrzeit und Zufalls-Id).
          if (reps.length > 0) bewegung = fromCounterSummary(summary, { id: 'benchmark', at: '1970-01-01T00:00:00.000Z', model: poseModelId(modell), loss: cameraVelocityLoss(done), adjust: 0, setup: false, features: feats.length ? feats : null })
        } catch (e) {
          bewegungFehler = e instanceof Error ? e.message : String(e)
        }
        return { regel: L.regel.id, summary, merkmale: feats, bewegung, bewegungFehler, ereignisse: L.ereignisse, nachzaehlung: reps.length - vor, aufstellhilfeFrei: L.frei, bilder: L.bilder, merkmalFehler: L.merkmalFehler }
      })
      return { regeln, qualitaet }
    },
  }
}

/** Ratenbegrenzer der App (adaptive Leistung) für simulierte Leistungsstufen. */
export function neuerRatenbegrenzer(): RateGate {
  return createRateGate()
}
