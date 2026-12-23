import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER } from './syncServer'

/**
 * Fremdprüfung zu P0-A1 (`cloud/p0-leerwert`). Zwei Geräte tragen denselben Tag ein, bevor sie voneinander wissen. Durchgespielt werden
 * ALLE Abfolgen bis `KYDON_TIEFE` aus Abgleich, Abgleich des anderen genau zwischen Lesen und Schreiben, verlorener Antwort (erstes oder
 * zweites Schreiben), geschlossener App, Ändern, Leeren und Antworten. Echte Rechenregeln, nachgebauter Server: keine Abnahme.
 *
 * Eigenes Buch: Ein Wert ist erledigt, wenn ihn jemand vor sich hatte und ersetzte, leerte oder in einer Frage abwählte. Jeder andere
 * muss danach irgendwo zu sehen sein: auf einem Gerät oder in einer offenen Frage.
 *
 * Aufruf im Arbeitsordner des geprüften Commits: `KYDON_TIEFE=3 KYDON_AUS=<Datei> npx playwright test …`; die Datei nennt jede rote Abfolge.
 */
const TIEFE = Number(process.env.KYDON_TIEFE ?? 2)
const TEILE = 8
const ENDE = process.env.KYDON_ENDE ?? 'sofort'
const WAHL = (process.env.KYDON_WAHL ?? 'mine') as 'mine' | 'theirs' | 'gemischt'
const DAY = '2026-12-05'
const NOW = `${DAY}T08:00:00.000Z`
type Inhalt = { weightKg?: number | null; steps?: number | null }
const tag = (id: string, x: Inhalt) => ({ id, day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...x })

/** `gemeinsam`: Der Tag stand vorher mit 70 kg schon auf beiden Geräten, unter einer Kennung. */
const STARTS: Record<string, [Inhalt, Inhalt, 'gemeinsam'?]> = {
  'Gewicht und Gewicht': [{ weightKg: 71 }, { weightKg: 72 }],
  'Gewicht und Schritte': [{ weightKg: 71 }, { steps: 5000 }],
  'Gewicht, dort beides': [{ weightKg: 71 }, { weightKg: 72, steps: 5000 }],
  'gemeinsamer Tag, Gewicht und Gewicht': [{ weightKg: 71 }, { weightKg: 72 }, 'gemeinsam'],
}
const SCHRITTE = [0, 1].flatMap((i) => ['gleicht ab', 'zugleich', 'verloren1', 'verloren2', 'zugleich+verloren', 'zu', 'ändert', 'setzt zurück', 'leert', 'hier', 'dort'].map((s) => `${i} ${s}`))

class Spiel {
  g!: [Geraet, Geraet]
  server = new KernServer()
  n = 80
  erst = 71
  gewicht: { v: number; weg: boolean }[] = []
  schritte: { v: number; weg: boolean }[] = []
  static async neu([x0, x1, gemeinsam]: [Inhalt, Inhalt, 'gemeinsam'?]) {
    const s = new Spiel()
    s.server.consentOf(USER, true)
    const a = await Geraet.neu(s.server, storeOf(person('athlete-1', 'Ada', gemeinsam ? { diary: [tag('d-s', { weightKg: 70 })] as never } : {}))); await a.sync()
    const b = await Geraet.neu(s.server); await b.sync()
    s.g = [a, b]
    if (gemeinsam) { s.erst = 70; s.gewicht.push({ v: 70, weg: true }) }
    ;[x0, x1].forEach((x, i) => {
      s.g[i].edit('athlete-1', (p) => ({ diary: [...p.diary.filter((e) => e.day !== DAY), tag(gemeinsam ? 'd-s' : `d-${i}`, x)] }) as never)
      if (x.weightKg) s.gewicht.push({ v: x.weightKg, weg: false })
      if (x.steps) s.schritte.push({ v: x.steps, weg: false })
    })
    return s
  }
  eintrag = (g: Geraet) => g.athlete('athlete-1')!.diary.find((e) => e.day === DAY)
  kg = (g: Geraet) => this.eintrag(g)?.weightKg ?? null
  st = (g: Geraet) => this.eintrag(g)?.steps ?? null
  frage = (g: Geraet) => g.conflicts.find((c) => c.area === 'diary')
  private erledigt(v: number | null | undefined) { for (const e of [...this.gewicht, ...this.schritte]) if (e.v === v) e.weg = true }
  /** Gibt `false` zurück, wenn der Schritt hier nichts bedeutet. */
  async tue(s: string): Promise<boolean> {
    const i = Number(s[0]) as 0 | 1; const was = s.slice(2); const g = this.g[i]
    if (was === 'ändert' || was === 'leert' || was === 'setzt zurück') {
      const alt = this.eintrag(g)
      if (was === 'leert' && this.kg(g) === null) return false
      // «zurück» heisst: wieder der Wert, der einmal galt. Für den Abgleich sieht das aus, als hätte niemand etwas getan.
      const v = was === 'leert' ? null : was === 'ändert' ? ++this.n : this.erst
      if (was === 'setzt zurück' && this.kg(g) === v) return false
      this.erledigt(this.kg(g))
      if (v !== null) this.gewicht = [...this.gewicht.filter((e) => e.v !== v), { v, weg: false }]
      // Wie in der App: ein leerer Tag verschwindet.
      const neu = { ...(alt ?? tag(`n-${this.n}`, {})), weightKg: v }
      g.edit('athlete-1', (p) => ({ diary: [...p.diary.filter((e) => e !== p.diary.find((x) => x.day === DAY)), ...(v === null && neu.steps == null ? [] : [neu])] }) as never)
      return true
    }
    if (was === 'hier' || was === 'dort') {
      const c = this.frage(g); if (!c) return false
      const t = c.theirs as Inhalt | null
      if (was === 'hier') { if (!t || c.fields.includes('weightKg') || c.mineGone) this.erledigt(t?.weightKg); if (c.mineGone || c.fields.includes('steps')) this.erledigt(t?.steps) }
      else { if (!t || c.fields.includes('weightKg')) this.erledigt(this.kg(g)); if (!t || c.fields.includes('steps')) this.erledigt(this.st(g)) }
      await g.decide(c, was === 'hier' ? 'mine' : 'theirs')
      return true
    }
    let nr = 0; let traf = was === 'gleicht ab'
    const stoer = was === 'verloren2' ? 2 : was.includes('verloren') || was === 'zu' ? 1 : 0
    if (was.startsWith('zugleich')) { let einmal = true; g.vor = async (_m, url) => { if (!url.includes('push_series') || !einmal) return; einmal = false; traf = true; await this.g[1 - i].sync() } }
    g.plan = (_n, _m, url) => { if (!url.includes('push_series') || ++nr !== stoer) return undefined; traf = true; return was === 'zu' ? 'stopAfter' : 'lost' }
    if (was === 'zu') {
      let fertig = false
      void g.sync().then(() => (fertig = true))
      for (let k = 0; k < 400 && !fertig && !traf; k++) await new Promise((r) => setTimeout(r, 2))
      if (traf) { await new Promise((r) => setTimeout(r, 8)); g.seite.zu = true; this.g[i] = await g.neuGeladen() }
    } else await g.sync()
    g.vor = null; g.plan = null
    return traf
  }
  async urteil(): Promise<string | null> {
    for (let r = 0; r < 3; r++) for (const g of this.g) await g.sync()
    const lage = () => `Geräte ${this.g.map((g) => `${this.kg(g)}/${this.st(g)}${this.frage(g) ? ` Frage[${this.frage(g)!.fields}] dort ${JSON.stringify([(this.frage(g)!.theirs as Inhalt | null)?.weightKg, (this.frage(g)!.theirs as Inhalt | null)?.steps])}` : ''}`).join(' | ')}`
    for (const [name, buch, von] of [['Gewicht', this.gewicht, 'weightKg'], ['Schritte', this.schritte, 'steps']] as const) {
      const zuSehen = new Set(this.g.flatMap((g) => [this.eintrag(g)?.[von], (this.frage(g)?.theirs as Inhalt | null | undefined)?.[von]]).filter((v) => v != null))
      const fehlt = buch.filter((e) => !e.weg && !zuSehen.has(e.v))
      if (fehlt.length) return `${name} ${fehlt.map((e) => e.v)} still weg. ${lage()}`
      const zurueck = this.g.map((g) => this.eintrag(g)?.[von]).filter((v) => v != null && buch.find((e) => e.v === v)?.weg)
      if (zurueck.length && this.g.every((g) => !this.frage(g)) && buch.some((e) => !e.weg)) return `${name} ${zurueck} steht wieder da. ${lage()}`
    }
    for (const g of this.g) { const c = this.frage(g); if (c && c.theirs && !c.mineGone && c.fields.length > 0 && c.fields.every((f) => (this.eintrag(g) as never)?.[f] === (c.theirs as never)[f])) return `Frage ohne Unterschied. ${lage()}` }
    // Danach beantwortet jemand alles; beide müssen dasselbe zeigen.
    // Die App gleicht nach jeder Antwort sofort ab (`SyncPanel.resolve`). ENDE: `sofort`; `verloren`: dieser Abgleich bekommt beim ersten Mal keine
    // Antwort; `offline`: beide antworten einmal ohne Netz, erst danach wie die App; `nie`: wie vor dem Einbau, niemand gleicht nach der Antwort ab.
    for (let r = 0; r < 6; r++) for (const [i, g] of this.g.entries()) {
      await g.sync()
      const c = this.frage(g); if (!c) continue
      await g.decide(c, WAHL === 'gemischt' ? (i ? 'theirs' : 'mine') : WAHL)
      if (ENDE === 'nie' || (ENDE === 'offline' && r === 0)) continue
      if (ENDE === 'verloren' && r === 0) { let einmal = true; g.plan = (_n, _m, url) => (url.includes('push_series') && einmal ? ((einmal = false), 'lost') : undefined) }
      await g.sync(); g.plan = null
    }
    for (const g of this.g) await g.sync()
    if (this.g.some((g) => this.frage(g))) return `nach sechs Runden Antworten noch eine Frage. ${lage()}`
    if (this.kg(this.g[0]) !== this.kg(this.g[1]) || this.st(this.g[0]) !== this.st(this.g[1])) return `«abgeglichen», aber verschieden. ${lage()}`
    return null
  }
}

function abfolgen(): string[][] {
  // Nur genannte Abfolgen, eine je Zeile: So lässt sich ein roter Fund am Stand davor nachspielen.
  if (process.env.KYDON_NUR) return readFileSync(process.env.KYDON_NUR, 'utf8').split('\n').filter(Boolean).map((z) => z.split('; '))
  let alle: string[][] = [[]]
  const out: string[][] = [[]]
  for (let t = 0; t < TIEFE; t++) { alle = alle.flatMap((a) => SCHRITTE.map((s) => [...a, s])); out.push(...alle) }
  // Vor dem ersten Abgleich gibt es keine Frage und nichts Neues beim Ändern.
  return out.filter((a) => !a.length || !/ändert|zurück|leert|hier|dort/.test(a[0]))
}

test.describe.configure({ mode: 'parallel' })
for (const [name, start] of Object.entries(STARTS)) for (let teil = 0; teil < TEILE; teil++)
  test(`${name}: alle Abfolgen bis ${TIEFE} (${teil + 1}/${TEILE})`, async () => {
    test.setTimeout(3_600_000)
    const rot: string[] = []; let n = 0
    const leer = new Set<string>()
    for (const [k, a] of abfolgen().entries()) {
      if (k % TEILE !== teil) continue
      // Bedeutete der Anfang schon nichts, muss er nicht noch einmal gespielt werden.
      if (a.some((_, j) => leer.has(a.slice(0, j + 1).join()))) continue
      const s = await Spiel.neu(start)
      let gilt = true
      for (const [j, x] of a.entries()) if (!(await s.tue(x))) { gilt = false; leer.add(a.slice(0, j + 1).join()); break }
      if (!gilt) continue
      n++
      const u = await s.urteil()
      if (u) rot.push(`${a.join('; ')} => ${u}`)
    }
    console.log(`ZUGLEICH ${name} ${teil + 1}: ${n} Abfolgen, ${rot.length} rot`)
    if (process.env.KYDON_AUS) writeFileSync(`${process.env.KYDON_AUS}-${Object.keys(STARTS).indexOf(name)}-${teil}.json`, JSON.stringify({ n, rot }))
    expect(rot.slice(0, 5)).toEqual([])
  })
