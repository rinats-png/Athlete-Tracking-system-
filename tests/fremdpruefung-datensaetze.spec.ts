import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer } from './syncKern'
import { TRAINER, USER, filledStore } from './syncServer'

/**
 * Fremdprüfung der Datensätze, die als Ganzes verglichen werden (Messergebnis, Einheit, Mahlzeit, Entscheidung, Termin),
 * an `cloud/p0-a5-koerperwerte` 6b205898. Eigene Buchführung wie in `fremdpruefung-koerperwerte`, dazu Löschen und
 * Zurückholen. Nachgestellter Server, erfundene Daten.
 *   KYDON_SAAT=1 KYDON_LAEUFE=100 KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-datensaetze.spec.ts --project=phone
 * `KYDON_LAGE=team`: das dritte Gerät ist die Trainerin.
 */
type A = StoredAthlete
type E = Record<string, unknown>
const DAY = '2026-12-05', AT = `${DAY}T08:00:00.000Z`
const voll = filledStore().athletes[0] as unknown as Record<string, E[]>
const ART: Record<string, { liste: string; feld: string; satz: E }> = {
  Messergebnis: { liste: 'results', feld: 'notes', satz: voll.results[0] },
  Einheit: { liste: 'workouts', feld: 'note', satz: voll.workouts[0] },
  Mahlzeit: { liste: 'meals', feld: 'note', satz: { id: 'm1', day: DAY, slot: 'snack', items: [], createdAt: AT, updatedAt: AT } },
  Entscheidung: { liste: 'decisions', feld: 'observation', satz: { id: 'e1', decidedOn: DAY, trigger: 'other', area: 'other', decision: 'Pause', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: AT, updatedAt: AT, reviewedAt: null } },
  Termin: { liste: 'assessments', feld: 'notes', satz: { id: 't1', title: null, batterySlug: null, performedOn: DAY, status: 'completed', plannedTestSlugs: [], readiness: null, createdAt: AT, updatedAt: AT } },
}
const listeVon = (a: A, liste: string) => ((a as unknown as Record<string, E[]>)[liste] ?? [])
const zeile = (g: Geraet, k: string) => listeVon(g.athlete('athlete-1')!, ART[k].liste).find((r) => r.id === ART[k].satz.id)
/** Wert setzen; `null` löscht, ein Wert auf Gelöschtem holt den Datensatz zurück. */
const setze = (g: Geraet, k: string, w: unknown, extra: E = {}) => g.edit('athlete-1', (a: A) => {
  const { liste, feld, satz } = ART[k], da = listeVon(a, liste)
  const neu = w === null ? da.filter((r) => r.id !== satz.id) : da.some((r) => r.id === satz.id) ? da.map((r) => (r.id === satz.id ? { ...r, ...extra, [feld]: w } : r)) : [...da, { ...satz, ...extra, [feld]: w }]
  return { [liste]: neu } as unknown as Partial<A>
})
const liest = (g: Geraet, k: string) => { const z = zeile(g, k); return z ? (z[ART[k].feld] ?? '') : null }
const start = () => { const s = filledStore(); s.athletes[0] = { ...s.athletes[0], ...Object.fromEntries(Object.values(ART).map((x) => [x.liste, [{ ...x.satz, [x.feld]: 'eins' }]])) } as A; return s }

interface Fassung { ids: Set<number>; kennt: Set<number>; wert: unknown }
const kennt = (a: Fassung, b: Fassung) => [...b.ids].every((i) => a.kennt.has(i))
const saat = Number(process.env.KYDON_SAAT ?? 1), laeufe = Number(process.env.KYDON_LAEUFE ?? 20), LAGE = process.env.KYDON_LAGE ?? ''

test(`DZ Zufall: drei Geräte, gleiche Werte, Löschen und Zurückholen (${laeufe} Läufe ab ${saat})`, async () => {
  test.setTimeout(0)
  const rot: string[] = []
  let eingaben = 0, fragen = 0, unnoetig = 0, gleichzeitig = 0, zurueckgestellt = 0, loeschWeg = 0
  for (let n = saat; n < saat + laeufe; n++) {
    let z = (n * 2654435761) >>> 0
    const w = (m: number) => { z = (Math.imul(z ^ (z >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return (z >>> 8) % m }
    const weg: string[] = [], sag = (x: string) => weg.push(x), melde = (was: string) => rot.push(`${n} ${was} | ${weg.join(', ')}`)
    try {
      const server = new KernServer(); server.consentOf(USER, true)
      const G = [await Geraet.neu(server, start())]; await G[0].sync()
      if (LAGE === 'team') server.pools = { [USER]: USER, [TRAINER]: USER }
      while (G.length < 3) { const g = await Geraet.neu(server, null, LAGE === 'team' && G.length === 2 ? TRAINER : USER); await g.sync(); G.push(g) }
      const namen = Object.keys(ART), F = [...new Set([namen[w(5)], namen[w(5)]])]
      let lfd = 1, halt = false
      const anfang = (): Fassung => ({ ids: new Set([0]), kennt: new Set([0]), wert: 'eins' })
      const hier = F.map(() => G.map(anfang)), dort = F.map(anfang), gesehen = F.map(() => G.map(anfang))
      const frage = (g: Geraet, k: string) => g.conflicts.find((c) => c.area === ART[k].liste && c.id === ART[k].satz.id)
      const nach = async (i: number) => {
        const r = await G[i].sync()
        if (!r.ok && r.reason) { melde(`Lauf auf ${i}: ${r.reason}`); halt = true; return }
        for (const [k, f] of F.entries()) {
          const L = hier[k][i], S = dort[k], offen = frage(G[i], f), ist = liest(G[i], f)
          // Steht eine Frage offen, behält jede Seite ihre Fassung, auch wo die Buchführung keine Frage bräuchte.
          if (offen) { if (kennt(S, L) || kennt(L, S) || L.wert === S.wert) unnoetig++; else gleichzeitig++ }
          else if (kennt(S, L)) hier[k][i] = S
          else if (kennt(L, S)) dort[k] = L
          else if (L.wert === S.wert) hier[k][i] = dort[k] = { ids: new Set([...L.ids, ...S.ids]), kennt: new Set([...L.kennt, ...S.kennt]), wert: L.wert }
          else {
            gleichzeitig++
            {
              // Hier geändert und unbemerkt zurückgestellt, dort gelöscht: Der Löschende kannte genau diesen Inhalt. Kein Verlust.
              if (S.wert === null && ist === null) { zurueckgestellt++; hier[k][i] = dort[k] = { ids: S.ids, kennt: new Set([...L.kennt, ...S.kennt]), wert: null } }
              // Eine Löschung unterliegt ohne Frage, der Eintrag bleibt stehen: vorsichtige Seite, gezählt, kein Verlust.
              else if ((S.wert === null || L.wert === null) && ist !== null && ist === (L.wert ?? S.wert)) { loeschWeg++; hier[k][i] = dort[k] = { ids: L.wert === null ? S.ids : L.ids, kennt: new Set([...L.kennt, ...S.kennt]), wert: ist } }
              else { melde(`OHNE FRAGE ${f}: hier ${L.wert}, dort ${S.wert}, jetzt ${ist}`); halt = true; return }
            }
          }
          gesehen[k][i] = dort[k]
          if (!offen && ist !== hier[k][i].wert) { melde(`WERT ${f} auf ${i}: ${ist}, soll ${hier[k][i].wert}`); halt = true; return }
        }
      }
      const antworte = async (i: number, wahl: 'mine' | 'theirs') => {
        const c = G[i].conflicts[w(G[i].conflicts.length)], k = F.findIndex((f) => ART[f].liste === c.area)
        fragen++; sag(`Antwort ${F[k]} ${wahl} auf ${i}`)
        if (k < 0 || !(await G[i].decide(c, wahl))) { melde(`Antwort nicht angenommen ${c.area}`); halt = true; return }
        const id = lfd++, S = gesehen[k][i], L = hier[k][i]
        hier[k][i] = wahl === 'theirs' ? { ...S, kennt: new Set([...L.kennt, ...S.kennt]) } : { ids: new Set([id]), kennt: new Set([...L.kennt, ...S.kennt, id]), wert: L.wert }
        if (frage(G[i], F[k])) return
        await nach(i)
      }
      for (let s = 0; s < 22 && !halt; s++) {
        const i = w(3), g = G[i], was = w(10)
        if (was < 5) {
          const k = w(F.length), alt = hier[k][i].wert, neu = ['eins', 'zwei', null, 'eins'].filter((x) => x !== alt)[w(2)]
          if (frage(g, F[k])) continue
          setze(g, F[k], neu); eingaben++
          const id = lfd++
          hier[k][i] = { ids: new Set([id]), kennt: new Set([...hier[k][i].kennt, id]), wert: neu }; sag(`${F[k]}=${neu} auf ${i}`)
        } else if (was < 9 || g.conflicts.length === 0) { sag(`sync ${i}`); await nach(i) } else await antworte(i, w(2) ? 'mine' : 'theirs')
      }
      for (let r = 0; r < 6 && !halt; r++) for (let i = 0; i < 3 && !halt; i++) { sag(`Ende ${i}`); await nach(i); while (!halt && G[i].conflicts.length) await antworte(i, 'mine') }
      if (!halt) {
        const stand = JSON.stringify([server.documents])
        for (const g of G) await g.sync()
        if (JSON.stringify([server.documents]) !== stand) melde('KEINE RUHE')
        const wartet = G.map((g) => g.k.countPending(g.data)); if (wartet.some(Boolean)) melde(`WARTET ${wartet}`)
        for (const f of F) { const alle = G.map((g) => liest(g, f)); if (new Set(alle).size > 1) melde(`UNEINIG ${f}: ${alle}`) }
      }
    } catch (e) { melde(`ABBRUCH ${String((e as Error).message).split('\n')[0].slice(0, 160)}`) }
  }
  console.log(`DZ ${LAGE} ${laeufe} Läufe ab ${saat}: ${eingaben} Eingaben, ${gleichzeitig} gleichzeitig verschieden, ${zurueckgestellt} gelöscht gegen Zurückgestelltes, ${loeschWeg} Löschung unterlag, ${fragen} Antworten, ${unnoetig} überflüssige Fragen, rot ${rot.length}`)
  for (const r of rot.slice(0, 8)) console.log('ROT', r)
  expect(rot).toEqual([])
})

/** Was ohne Einwilligung am Datensatz zurückbleibt. */
const NAH: Record<string, E> = {
  Termin: { readiness: { sleepMinutes: 400, sleepQuality: 5, fatigue: 5, stress: 5, soreness: 5, motivation: 5, recordedAt: AT } },
  Entscheidung: { trigger: 'sleep_below_baseline' },
}
for (const [k, nah] of Object.entries(NAH)) for (const einwilligung of [false, true]) {
  test(`DR ${k} mit gesundheitsnaher Angabe (Einwilligung ${einwilligung}): geändert und zurück, daneben ohne Netz geändert: Es wird gefragt`, async () => {
    const server = new KernServer(); server.consentOf(USER, einwilligung)
    const a = await Geraet.neu(server, start()); setze(a, k, 'alt', nah); await a.sync()
    const c = await Geraet.neu(server); await c.sync(); expect(liest(c, k)).toBe('alt')
    setze(c, k, 'neu')
    setze(a, k, 'anders'); await a.sync(); setze(a, k, 'alt'); await a.sync()
    for (const g of [c, a, c]) await g.sync()
    expect([a, c].some((g) => g.conflicts.length > 0), `ohne Frage steht auf A jetzt ${String(liest(a, k))}`).toBe(true)
  })
  if (!einwilligung) test(`DV ${k}: Gesundheitsnahes nachgetragen, ohne Einwilligung: Oben ändert sich nichts`, async () => {
    const server = new KernServer(); server.consentOf(USER, false)
    const a = await Geraet.neu(server, start()); await a.sync(); setze(a, k, 'alt'); await a.sync()
    const oben = () => JSON.stringify([server.documents.map((d) => (d.document as unknown as A).assessments), (server as unknown as { rows?: unknown }).rows ?? (server as unknown as { series?: unknown }).series])
    const vorher = oben(); expect(vorher).toContain('alt')
    setze(a, k, 'alt', nah); await a.sync()
    expect(oben()).toBe(vorher)
  })
  if (!einwilligung) test(`DS ${k}: Gesundheitsnahes nachgetragen, danach etwas anderes geändert: Das Fehlen der Kennung verrät es nicht`, async () => {
    const spur = async (mit: boolean) => {
      const server = new KernServer(); server.consentOf(USER, false)
      const a = await Geraet.neu(server, start()); await a.sync(); setze(a, k, 'alt'); await a.sync()
      if (mit) setze(a, k, 'alt', nah)
      a.edit('athlete-1', () => ({ notes: 'anderes' })); await a.sync(); setze(a, k, 'neu'); await a.sync()
      const c = await Geraet.neu(server); await c.sync()
      expect(liest(c, k)).toBe('neu')
      return typeof zeile(c, k)!.eintrag
    }
    expect(await spur(true)).toBe(await spur(false))
  })
}
