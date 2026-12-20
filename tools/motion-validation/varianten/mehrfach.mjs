/**
 * R13.20-K · Varianten durch den Mehrfach-Prüfsatz von R13.20-V schicken
 * (Mehrfachsätze, Negative, veränderte reale Daten; Entwicklung und
 * Kalibrierung, Testgruppen gesperrt) und die Berichte zusammenfassen.
 *
 * Jede Variante ist ein Verfahren für `k-variante.mjs` (Umgebung
 * KYDON_K_VERFAHREN). Der Lauf ist `npm run motion:mehrfach` von V,
 * unverändert; die Rohwerte liegen unter _ergebnisse/r13-20v/<name>/.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AUSGABE, ERGEBNIS } from './daten.mjs'

const WURZEL = path.resolve(new URL('../../..', import.meta.url).pathname)

/** Varianten für den Mehrfach-Prüfsatz. `k-fest` muss die App exakt nachbilden (geprüft: 2297/2297 Fälle gleich). */
export const MEHRFACH_VERFAHREN = {
  'k-fest': {},
  'k-seite-stabil': { seite: 'stabil' },
  'k-seite-gewichtet': { seite: 'gewichtet' },
  'k-seite-plausibel': { seite: 'fest', punkte: 'plausibel' },
  'k-schutz-romrel04': { schutz: { romRel: 0.4 } },
  'k-schutz-romrel06': { schutz: { romRel: 0.6 } },
  'k-schutz-sprung90': { schutz: { sprungMax: 90 } },
  'k-grenze-komb': { grenze: { art: 'kombination', hk: 0.2, tr: 50 } },
  'k-schutz-romrel05': { schutz: { romRel: 0.5 } },
  'k-vorschlag': { grenze: { art: 'kombination', hk: 0.2, tr: 50 }, schutz: { romRel: 0.5 } },
}

export function laufe(namen, { log = console.log, neu = false } = {}) {
  for (const n of namen) {
    const ziel = path.join(ERGEBNIS, 'r13-20v', n, 'bericht.json')
    if (!neu && existsSync(ziel)) continue
    log(`Mehrfach-Prüfsatz: ${n}`)
    const r = spawnSync(process.execPath, ['tools/motion-validation/mehrfach/index.mjs', '--variante', 'tools/motion-validation/varianten/k-variante.mjs', '--name', n], { cwd: WURZEL, env: { ...process.env, KYDON_K_NAME: n, KYDON_K_VERFAHREN: JSON.stringify(MEHRFACH_VERFAHREN[n]) }, stdio: ['ignore', 'ignore', 'inherit'] })
    if (r.status !== 0) throw new Error(`Mehrfach-Lauf ${n} fehlgeschlagen`)
  }
}

const p = (x) => x?.anteil ?? x?.wert ?? null

/** Kurzfassung eines Berichts (Kennzahlen je Herkunft, Entwicklung/Kalibrierung getrennt). */
export function kurzfassung(n) {
  const f = path.join(ERGEBNIS, 'r13-20v', n, 'bericht.json')
  if (!existsSync(f)) return null
  const b = JSON.parse(readFileSync(f, 'utf8'))
  const out = { name: n, verfahren: MEHRFACH_VERFAHREN[n] ?? null, msJeBild: b.rechenaufwand?.msJeBild ?? null, hashAbweichungen: b.pruefsatz?.hashAbweichungen ?? null }
  for (const h of ['real', 'real_veraendert', 'synthetisch']) {
    const pos = b.positiv?.[h]
    const neg = b.negativ?.[h]
    out[h] = {
      exakt: p(pos?.gesamt?.exakt),
      exaktKi: pos?.gesamt?.exakt?.wilson ?? null,
      f1: pos?.gesamt?.f1 ?? null,
      trefferquote: pos?.gesamt?.trefferquote ?? null,
      praezision: pos?.gesamt?.praezision ?? null,
      saetze: pos?.gesamt?.saetze ?? null,
      jeGruppe: Object.fromEntries(Object.entries(pos?.je?.gruppe ?? {}).map(([g, x]) => [g, { exakt: p(x.exakt), f1: x.f1, saetze: x.saetze }])),
      negativFehlzaehlrate: neg?.gesamt?.fehlzaehlrate ?? null,
      negativKi: neg?.gesamt?.wilson ?? null,
      negativFaelle: neg?.gesamt?.faelle ?? null,
    }
  }
  return out
}

export function zusammenfassen({ repo = false } = {}) {
  const alle = Object.keys(MEHRFACH_VERFAHREN).map(kurzfassung).filter(Boolean)
  writeFileSync(path.join(AUSGABE, 'mehrfach-zusammenfassung.json'), JSON.stringify(alle, null, 1))
  const eintraege = []
  for (const k of alle)
    for (const h of ['real', 'real_veraendert', 'synthetisch'])
      eintraege.push({ verfahren: k.name, uebung: `Mehrfach-Prüfsatz ${h}`, saetze_exakt: k[h].exakt, f1: k[h].f1, exakt_entwicklung: k[h].jeGruppe.entwicklung?.exakt ?? null, exakt_kalibrierung: k[h].jeGruppe.kalibrierung?.exakt ?? null, fehlzaehlrate_negativ: k[h].negativFehlzaehlrate, ms_bild: k.msJeBild, n: k[h].saetze })
  const bericht = { art: 'verfahrensvergleich', titel: 'R13.20-K-Varianten im Mehrfach-Prüfsatz (R13.20-V), Entwicklung + Kalibrierung', quelle: 'real+synthetisch', metriken: ['saetze_exakt', 'f1', 'exakt_entwicklung', 'exakt_kalibrierung', 'fehlzaehlrate_negativ', 'ms_bild'], eintraege }
  writeFileSync(path.join(ERGEBNIS, 'berichte', 'r13-20k-mehrfach.json'), JSON.stringify(bericht, null, 1))
  if (repo) writeFileSync(path.join(WURZEL, 'docs/r13', 'r13-20k-mehrfach.json'), JSON.stringify(bericht, null, 1) + '\n')
  return alle
}
