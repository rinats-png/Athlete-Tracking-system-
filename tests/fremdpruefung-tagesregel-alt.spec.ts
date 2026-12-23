import { execFileSync } from 'node:child_process'
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { AUSGELIEFERT, vorhanden } from './altKern'
import { stubSession } from './helpers'
import { Geraet, KernServer, Speicher, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Fremdprüfung Tagesregel (`cloud/p0-a2-einbau` 36aaefb6): zwei Geräte mit der neuen App und eines mit der AUSGELIEFERTEN (ihr eigener
 * Quelltext) tragen an zwei Tagen ein, ändern, leeren und löschen, in zufälliger Reihenfolge. Nachgebauter Server mit Auslöser: keine Abnahme.
 *
 * Eigenes Buch: Jeder Wert ist einmalig. Er ist erledigt, wenn ihn jemand vor sich hatte und ersetzte, leerte oder in einer Frage abwählte.
 * V = ein nicht erledigter Wert, den das Konto je hatte, ist auf keiner neuen App zu sehen. Z = ein erledigter steht am Ende ohne je eine Frage wieder da.
 * U = die neuen Apps zeigen Verschiedenes oder fragen ohne Ende. A = die alte App zeigt am Ende anderes als die neuen.
 * `KYDON_SAAT`, `KYDON_LAEUFE`, `KYDON_ABLAUF=1`; `KYDON_WECHSEL=1`: Das alte Gerät bekommt nach der zwölften Handlung die neue App, oft mit Ungesendetem.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
test.beforeEach(() => test.setTimeout(170_000))

interface Alt {
  syncOnce: (store: unknown, onPull: (a: StoredAthlete[]) => void, onSeries: (rows: unknown[]) => number) => Promise<{ ok: boolean; conflicts: string[] }>
  mergeSeries: (a: StoredAthlete, rows: unknown[]) => { athlete: StoredAthlete; changed: number }
  emptyData: () => { athletes: StoredAthlete[]; activeAthleteId: string }
  parseStoredData: (raw: unknown) => { data: { athletes: StoredAthlete[]; activeAthleteId: string } | null }
}
const ROOT = path.resolve(import.meta.dirname, '..')
let code = ''
test.beforeAll(async () => {
  test.setTimeout(170_000)
  if (!vorhanden(AUSGELIEFERT)) return
  const dir = mkdtempSync(path.join(tmpdir(), 'alt-lesen-'))
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['archive', AUSGELIEFERT, 'src'], { cwd: ROOT, maxBuffer: 1 << 30 }) })
  symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'))
  writeFileSync(path.join(dir, 'eingang.ts'), `export { syncOnce } from './src/lib/supabase/sync'
export { mergeSeries } from './src/lib/supabase/series'
export { emptyData, parseStoredData } from './src/lib/store/schema'`)
  const out = await build({
    root: dir, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@': path.join(dir, 'src') } },
    define: { 'import.meta.env.VITE_SUPABASE_URL': '"https://kydon-pruefung-platzhalter.supabase.co"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"platzhalter"', 'process.env.NODE_ENV': '"production"' },
    build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(dir, 'eingang.ts'), formats: ['iife'], name: 'KERN' }, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
  const first = (Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] }
  code = first.output.find((o) => o.type === 'chunk')!.code!.replaceAll('globalThis.localStorage', 'localStorage')
})

/** Ein Gerät mit der ausgelieferten Fassung. `vor` läuft vor jeder Anfrage: So geschieht dazwischen etwas anderswo. */
class AltesGeraet {
  vor: ((method: string, url: string) => Promise<void> | void) | null = null
  private readonly speicher = new Speicher()
  private readonly k: Alt
  private data: { athletes: StoredAthlete[]; activeAthleteId: string }
  constructor(private readonly server: KernServer, private readonly user = USER, private readonly wer = 'athlete-1') {
    this.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, user)))
    this.speicher.setItem('kydon.device', `alt-${Math.random()}`)
    const fenster = Object.assign(new EventTarget(), { localStorage: this.speicher, location: { pathname: '/', origin: 'http://x', href: 'http://x/', hash: '' } })
    const fetch = async (input: string | { url: string }, init?: RequestInit) => {
      await this.vor?.((init?.method ?? 'GET').toUpperCase(), typeof input === 'string' ? input : input.url)
      return server.request(user, input, init)
    }
    this.k = new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'fetch', 'document', `${code}\n;return KERN`)(fenster, this.speicher, new Speicher(), { onLine: true, language: 'de' }, fetch, { visibilityState: 'visible', addEventListener: () => {} }) as Alt
    this.data = this.k.emptyData()
  }
  get ich() {
    return this.data.athletes.find((a) => a.id === this.wer)!
  }
  get personen() {
    return this.data.athletes.map((a) => a.id)
  }
  edit(fn: (a: StoredAthlete) => Partial<StoredAthlete>) {
    this.put(this.data.athletes.map((a) => (a.id === this.wer ? { ...a, ...fn(a) } : a)))
  }
  private put(athletes: StoredAthlete[]) {
    const read = this.k.parseStoredData(JSON.parse(JSON.stringify({ ...this.data, athletes }))).data
    if (!read) throw new Error('Bestand der älteren Fassung nicht lesbar')
    this.data = read
  }
  /** Wie `mergeAthletes` und `mergeSeriesRows` dort. */
  sync() {
    return this.k.syncOnce(
      this.data,
      (incoming) => {
        const leer = (a: StoredAthlete) => a.results.length === 0 && a.workouts.length === 0 && a.name === ''
        this.put([...this.data.athletes.filter((a) => !leer(a)), ...incoming])
        if (!this.data.athletes.some((a) => a.id === this.data.activeAthleteId)) this.data.activeAthleteId = this.data.athletes[0].id
      },
      (rows) => {
        let n = 0
        this.put(this.data.athletes.map((a) => { const r = this.k.mergeSeries(a, rows); n += r.changed; return r.athlete }))
        return n
      },
    )
  }
  /** Dasselbe Gerät mit der neuen Fassung. */
  async aktualisiert(): Promise<Geraet> {
    this.speicher.setItem('kydon.data.v1', JSON.stringify(this.data))
    const g = await Geraet.neu(this.server, null, this.user, { user: this.user, speicher: this.speicher, ablage: new Map(), fenster: {} } as unknown as Geraet)
    g.k.openTabFor(this.user)
    g.k.claimStore(this.user)
    return g
  }
}



const zufall = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const TAGE = ['2026-12-05', '2026-12-06']
const FELDER = ['weightKg', 'steps'] as const
type Feld = (typeof FELDER)[number]
type Tag = StoredAthlete['diary'][number]
const leer = (id: string, day: string): Tag => ({ id, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: `${day}T08:00:00.000Z`, updatedAt: `${day}T08:00:00.000Z` }) as Tag
interface Aussage { v: number; feld: Feld; day: string; weg: string | null; oben: boolean; gefragt: boolean }

async function lauf(seed: number): Promise<{ meldungen: string[]; ablauf: string[] }> {
  const r = zufall(seed)
  const server = new KernServer()
  const ablauf: string[] = []
  const buch: Aussage[] = []
  const alt = new AltesGeraet(server)
  alt.edit(() => ({ name: 'Ich' }) as never)
  await alt.sync()
  const neu: Geraet[] = []
  for (let i = 0; i < 2; i++) { const g = await Geraet.neu(server); await g.sync(); neu.push(g) }
  let n = 100
  const wechsel = process.env.KYDON_WECHSEL === '1'
  const neueApp = (i: number) => i < neu.length
  let uhr = Date.now()
  const tagebuch = (i: number): Tag[] => (!neueApp(i) ? alt.ich.diary : (neu[i].athlete('athlete-1')?.diary ?? []))
  const zeigt = (i: number, day: string, feld: Feld) => [...new Set(tagebuch(i).filter((e) => e.day === day).map((e) => e[feld]).filter((v): v is number => v != null))]
  const erledigt = (day: string, feld: Feld, werte: (number | null | undefined)[], wer: string) => { for (const a of buch) if (a.day === day && a.feld === feld && werte.includes(a.v) && !a.weg) a.weg = wer }
  const merke = () => {
    const text = server.series.filter((x) => x.kind === 'diary').map((x) => ({ day: x.day, s: JSON.stringify(x.payload) }))
    for (const a of buch) if (!a.oben && text.some((t) => t.day === a.day && new RegExp(`[:\\s]${a.v}\\b`).test(t.s))) a.oben = true
  }
  const gleicheAb = async (i: number) => {
    // Was die alte App beim Holen selbst überschreibt, bevor es je gesendet war, verliert sie heute auch schon.
    await (!neueApp(i) ? alt.sync() : neu[i].sync())
    merke()
  }
  const antworte = async (i: number, wahl: 'mine' | 'theirs') => {
    const c = neu[i].conflicts.find((x) => x.area === 'diary')
    if (!c) return false
    const theirs = c.theirs as unknown as Tag | null
    for (const feld of FELDER) {
      if (!c.fields.includes(feld)) continue
      const hier = zeigt(i, c.day!, feld)
      const dort = theirs?.[feld] ?? null
      for (const a of buch) if (a.day === c.day && a.feld === feld && (hier.includes(a.v) || a.v === dort)) a.gefragt = true
      erledigt(c.day!, feld, wahl === 'mine' ? [dort] : hier.filter((v) => v !== dort), `Antwort ${i}`)
    }
    ablauf.push(`${i} antwortet ${wahl} auf ${c.day} ${c.fields} (hier ${FELDER.map((f) => zeigt(i, c.day!, f))}, dort ${FELDER.map((f) => theirs?.[f] ?? '-')})`)
    await neu[i].decide(c, wahl)
    await neu[i].sync()
    return true
  }
  for (let k = 0; k < 24; k++) {
    if (wechsel && k === 12) { neu.push(await alt.aktualisiert()); ablauf.push('2 bekommt die neue App') }
    const i = Math.floor(r() * 3)
    const day = TAGE[Math.floor(r() * 2)]
    const feld = FELDER[Math.floor(r() * 2)]
    const x = r()
    uhr = Math.max(uhr + 2, Date.now())
    await new Promise((w) => setTimeout(w, 3))
    if (x < 0.4) { await gleicheAb(i); ablauf.push(`${i} gleicht ab -> ${TAGE.map((d) => FELDER.map((f) => zeigt(i, d, f).join('+') || '-').join('/')).join(' | ')}`); continue }
    if (x < 0.5) { if (neueApp(i)) await antworte(i, r() < 0.5 ? 'mine' : 'theirs'); continue }
    const at = new Date().toISOString()
    const da = tagebuch(i).find((e) => e.day === day)
    let next: Tag[]
    const rest = tagebuch(i).filter((e) => e !== da)
    if (x < 0.82) {
      const v = ++n
      erledigt(day, feld, da ? [da[feld]] : [], `ersetzt ${i}`)
      buch.push({ v, feld, day, weg: null, oben: false, gefragt: false })
      next = [...rest, { ...(da ?? leer(`d${k}`, day)), [feld]: v, updatedAt: at }]
      ablauf.push(`${i} trägt ${feld} ${v} ein (${day}), war ${da?.[feld] ?? '-'}`)
    } else if (x < 0.92) {
      if (!da || da[feld] == null) continue
      const e = { ...da, [feld]: null, updatedAt: at }
      erledigt(day, feld, [da[feld]], `${FELDER.every((f) => e[f] == null) ? 'gelöscht' : 'geleert'} ${i}`)
      next = FELDER.every((f) => e[f] == null) ? rest : [...rest, e]
      ablauf.push(`${i} leert ${feld} ${da[feld]} (${day})`)
    } else {
      if (!da) continue
      for (const f of FELDER) erledigt(day, f, [da[f]], `gelöscht ${i}`)
      next = rest
      ablauf.push(`${i} löscht ${day} (${FELDER.map((f) => da[f] ?? '-')})`)
    }
    if (!neueApp(i)) alt.edit(() => ({ diary: next }))
    else neu[i].edit('athlete-1', () => ({ diary: next }))
  }
  for (let k = 0; k < 8; k++) for (const i of [2, 0, 1]) { await gleicheAb(i); if (neueApp(i)) await antworte(i, 'mine') }
  for (let k = 0; k < 2; k++) for (const i of [0, 1, 2]) await gleicheAb(i)
  const meldungen: string[] = []
  const bild = (i: number) => TAGE.map((d) => FELDER.map((f) => zeigt(i, d, f).join('+') || '-').join('/')).join(' | ')
  if (neu.some((g) => g.conflicts.length > 0)) meldungen.push(`U: noch Fragen ${neu.map((g) => g.conflicts.map((c) => `${c.day} ${c.fields}`))}`)
  if (neu.some((_, i) => bild(i) !== bild(0))) meldungen.push(`U: verschieden ${neu.map((_, i) => bild(i)).join(' gegen ')}`)
  for (const a of buch) {
    const da = neu.some((_, i) => zeigt(i, a.day, a.feld).includes(a.v))
    if (!a.weg && a.oben && !da) meldungen.push(`V: ${a.feld} ${a.v} (${a.day}) still weg`)
    // Eine Löschung der ausgelieferten App erreicht das Konto nie (`planSeriesPush` sucht sie nur in eben gelesenen Zeilen): ihr alter Mangel.
    // Ebenso überschreibt sie beim Holen eigenes Ungesendetes, wenn die Zeile dort jünger ist (109): Der Wert, den sie ersetzt hatte, steht dann wieder da.
    if (a.weg && !(a.weg.endsWith(' 2') && !wechsel) && da && !a.gefragt) meldungen.push(`Z: ${a.feld} ${a.v} (${a.day}), ${a.weg}, steht wieder da`)
  }
  if (!wechsel && bild(2) !== bild(0)) meldungen.push(`A: alte App ${bild(2)}, neue ${bild(0)}`)
  const leereTage = wechsel ? 0 : alt.ich.diary.filter((e) => FELDER.every((f) => e[f] == null)).length
  if (leereTage) meldungen.push(`L: alte App führt ${leereTage} leere Tage`)
  return { meldungen, ablauf }
}

/** Eine neue App löscht den Tag; die ausgelieferte daneben und ihre Aktualisierung. */
test('TA die neue App löscht einen Tag: Er verschwindet auch in der ausgelieferten App, und nach ihrer Aktualisierung fragt niemand', async () => {
  const server = new KernServer()
  const alt = new AltesGeraet(server); alt.edit(() => ({ name: 'Ich' }) as never); await alt.sync()
  const a = await Geraet.neu(server); await a.sync()
  a.edit('athlete-1', () => ({ diary: [{ ...leer('d1', TAGE[0]), weightKg: 71 }] }))
  await a.sync(); await a.sync(); await alt.sync()
  expect(alt.ich.diary.map((e) => e.weightKg), 'Ausgangslage').toEqual([71])
  await new Promise((r) => setTimeout(r, 5))
  a.edit('athlete-1', () => ({ diary: [] }))
  await a.sync(); await a.sync(); await alt.sync(); await alt.sync()
  const dort = alt.ich.diary.map((e) => e.weightKg)
  const neu = await alt.aktualisiert()
  await neu.sync(); await a.sync()
  expect([dort.filter((v) => v != null), neu.conflicts.length, a.conflicts.length]).toEqual([[], 0, 0])
})

for (const lage of ['ruhig', 'Gewicht ungesendet geändert'])
  test(`TD der Inhaber widerruft und räumt, danach bekommt das Gerät der Trainerin die neue App (${lage}): Sein Schlaf kommt nicht still zurück ins Konto`, async () => {
    const server = new KernServer()
    server.pools = { [USER]: USER, [TRAINER]: USER }
    server.consentOf(USER, true); server.consentOf(TRAINER, true)
    const inhaber = await Geraet.neu(server, storeOf(person('u-anna', 'Anna', { diary: [{ ...leer('d1', TAGE[0]), weightKg: 80, sleepHours: 7.25 }] })))
    await inhaber.sync()
    // Als hätte eine alte Fassung das Dokument geschrieben: Neuere fasst sie nicht an.
    for (const d of server.documents) d.schema_version = 42
    const alt = new AltesGeraet(server, TRAINER, 'u-anna')
    await alt.sync(); await alt.sync()
    expect(alt.ich.diary[0].sleepHours, 'Ausgangslage').toBe(7.25)
    if (lage !== 'ruhig') alt.edit((a) => ({ diary: a.diary.map((x) => ({ ...x, weightKg: 81, updatedAt: new Date().toISOString() })) }))
    server.consentOf(USER, false)
    for (let i = 0; i < 2; i++) await inhaber.sync()
    expect(JSON.stringify(server.series), 'Ausgangslage: geräumt').not.toContain('7.25')
    const neu = await alt.aktualisiert()
    await neu.sync(); await neu.sync(); await inhaber.sync()
    expect(JSON.stringify(server.series)).not.toContain('7.25')
  })

const START = Number(process.env.KYDON_SAAT ?? 1)
const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 40)
test.describe.configure({ mode: 'parallel' })
for (let teil = 0; teil < 3; teil++)
  test(`gemischt mit der ausgelieferten App, Läufe ab ${START}, je ${LAEUFE} (${teil + 1}/3)`, async () => {
    test.setTimeout(3_600_000)
    const zahl: Record<string, number> = {}
    const rot: string[] = []
    for (let k = 0; k < LAEUFE; k++) {
      const { meldungen, ablauf } = await lauf(START + teil * LAEUFE + k)
      for (const art of new Set(meldungen.map((m) => m[0]))) zahl[art] = (zahl[art] ?? 0) + 1
      if (meldungen.length) console.log(`SAAT ${START + teil * LAEUFE + k}: ${meldungen.join(' ;; ')}`)
      if (process.env.KYDON_ABLAUF === '1') console.log(ablauf.join('\n'))
      if (meldungen.some((m) => /^[VZU]/.test(m))) rot.push(`${START + teil * LAEUFE + k}: ${meldungen[0]}`)
    }
    console.log(`GEMISCHT Teil ${teil + 1}: ${LAEUFE} Läufe, ${JSON.stringify(zahl)}`)
    expect(rot).toEqual([])
  })
