import { expect, test } from '@playwright/test'
import { attempted, disputed, enter, idsShowing, listsHash, listsOfRow, rowPayload, shownFields, union, type DayLists } from '../src/domain/syncDay'

/**
 * Fremdprüfung der reinen Tagesregel (`cloud/p0-a2` 72afc76f), eigenes Buch, mehrere Felder zugleich. Nur in jenem Stand
 * lauffähig. KYDON_LAEUFE und KYDON_SAAT wie gewohnt.
 */
const FELDER = ['weightKg', 'steps', 's:e1', 'g:e1'] as const
const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 20_000)
const SAAT = Number(process.env.KYDON_SAAT ?? 1)
function zufall(seed: number) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const LIKE = { id: 'd1', day: '2026-12-01', createdAt: 'x', updatedAt: 'x', sessions: [] }

test('Vereinigen: Reihenfolge, Wiederholung und Klammern sind gleichgültig; nach allem gilt genau, was niemand ersetzt hat', () => {
  const rot: string[] = []
  for (let lauf = 0; lauf < LAEUFE && rot.length < 5; lauf++) {
    const r = zufall(SAAT + lauf)
    const n = 2 + Math.floor(r() * 3)
    const g: DayLists[] = Array.from({ length: n }, () => ({}))
    /** Buch: Kennung → Feld, Wert, was der Mensch vor sich hatte; `gereist`: je zu senden versucht. */
    const buch = new Map<string, { f: string; v: unknown; ersetzt: string[] }>()
    const gereist = new Set<string>()
    const spur: string[] = []
    for (let i = 0; i < 14; i++) {
      const a = Math.floor(r() * n)
      if (r() < 0.55) {
        const f = FELDER[Math.floor(r() * FELDER.length)]
        const zahl = r() < 0.3 ? null : Math.floor(r() * 3) + 1
        const v = zahl === null ? null : f === 's:e1' ? { id: 'e1', rpe: zahl } : zahl
        const seen = idsShowing(g[a][f], shownFields(g[a]).get(f))
        const id = `k${String(i).padStart(2, '0')}`
        g[a] = enter(g[a], f, v, seen, id)
        if (g[a][f]?.live.some((e) => e.id === id)) buch.set(id, { f, v, ersetzt: seen })
        else {
          // Nie Gesendetes wieder geleert: als wäre nie etwas gewesen, samt allem, was es ersetzt hatte.
          const weg = (s: string): void => { if (gereist.has(s)) rot.push(`Saat ${SAAT + lauf}: Leeren von ${s} vergessen`); const e = buch.get(s); buch.delete(s); e?.ersetzt.forEach(weg) }
          seen.forEach(weg)
        }
        spur.push(`${a} ${f}=${JSON.stringify(v)} löst ${seen}`)
      } else {
        // Senden und lesen, als ginge die Zeile durch JSON.
        const b = Math.floor(r() * n)
        for (const f of Object.values(g[a])) for (const e of f.live) gereist.add(e.id)
        g[a] = attempted(g[a])
        g[b] = union(g[b], listsOfRow(JSON.parse(JSON.stringify(rowPayload(g[a], LIKE))), 'konto-001', 1))
        spur.push(`${a}→${b}`)
      }
    }
    for (const x of g) for (const f of Object.values(x)) for (const e of f.live) gereist.add(e.id)
    const f = g.map(attempted)
    const alle = f.reduce(union, {})
    const h = listsHash(alle)
    const anders = [f.reduceRight((x, y) => union(y, x), {} as DayLists), union(alle, alle), union(f[0], f.slice(1).reduce(union, {})), [...f, ...f].reverse().reduce(union, {})]
    if (anders.some((x) => listsHash(x) !== h)) rot.push(`Saat ${SAAT + lauf}: Reihenfolge zählt: ${spur.join('; ')}`)
    const ersetzt = new Set([...buch.values()].flatMap((e) => e.ersetzt))
    const soll = [...buch].filter(([id]) => !ersetzt.has(id)).map(([id]) => id).sort()
    const ist = Object.values(alle).flatMap((x) => x.live.map((e) => e.id)).sort()
    if (JSON.stringify(soll) !== JSON.stringify(ist)) rot.push(`Saat ${SAAT + lauf}: gilt ${ist}, müsste ${soll}: ${spur.join('; ')}`)
    const strittig = [...FELDER].filter((k) => new Set(soll.map((id) => buch.get(id)!).filter((e) => e.f === k).map((e) => JSON.stringify(e.v))).size > 1).sort()
    if (JSON.stringify(strittig) !== JSON.stringify(disputed(alle))) rot.push(`Saat ${SAAT + lauf}: Frage ${disputed(alle)}, müsste ${strittig}`)
  }
  expect(rot).toEqual([])
})
