// Diagnose der Vorverarbeitung (nur Node, Gegenprobe): je Bild Rohpunkte, Ausgabe des Skelettmoduls (2D), Status und Verwerfungen.
import { readFileSync } from 'node:fs'
import { startPipeline, stepPipeline, STANDARD_METHOD } from '@/domain/motionPipeline'
const f = process.argv[2]
const d = JSON.parse(readFileSync(f, 'utf8'))
const alsLm = (r: number[][] | null) => (r ? r.map((p) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3] })) : null)
let pipe = startPipeline()
const out: any[] = []
for (const b of d.ergebnis.bilder) {
  if (b.ausgelassen) continue
  const raw = alsLm(b.raw)
  const step = stepPipeline(pipe, { t: b.ms / 1000, aspect: b.aspect, image: b.raw ? b.raw.map((p: number[]) => ({ x: p[0], y: p[1], z: p[2], visibility: p[3], presence: p[4] })) : null, world: null })
  pipe = step.state
  const pts: any = step.frame.points[STANDARD_METHOD]
  const tr: any = step.frame.tracked
  out.push({
    ms: b.ms,
    stale: step.frame.stale,
    raw: raw ? raw.map((p) => [p.x, p.y, p.visibility]) : null,
    pipe: pts ? pts.map((p: any) => (p && Number.isFinite(p.x) ? [p.x, p.y, p.visibility] : null)) : null,
    status: tr?.status ?? null,
    events: tr?.events?.map((e: any) => ({ kind: e.kind, whole: e.whole, groups: e.groups, reason: e.reason, points: e.points })) ?? null,
  })
}
process.stdout.write(JSON.stringify(out))
