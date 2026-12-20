#!/usr/bin/env node
/**
 * R13.22-T · Gegenprobe des Teilwiederholungsschutzes der App an den Entwicklungsdaten:
 * MyDeadlift (131 Videos, MediaPipe und RTMPose, je 1 Wiederholung) und Ermüdungs-Kniebeugen
 * (Entwicklung + Kalibrierung, Marker). Je Einheit wird mit dem Weg der App ohne und mit Schutz gezählt
 * (`partialShare` null / 0,5, dieselbe Zählung wie `CameraCounter`); verglichen wird «richtig erkannt»
 * (`korrekt`) getrennt von der Gesamtzahl. Testgruppen sind nicht erreichbar (`entwicklungsvideos`, `mSaetze`).
 *
 *   flock /home/user/kydon-daten/_rechenlauf.lock nice -n 19 node tools/motion-validation/varianten/teilwdh-gegenprobe.mjs [--repo]
 *
 * Rohwerte nur unter $KYDON_DATEN/_ergebnisse/r13-22t/; ins Repository nur aggregierte Kennzahlen (--repo).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ladeKern } from './bruecke.mjs'
import { DATEN } from './daten.mjs'
import { wilson } from './statistik.mjs'
import { ermuedung, myDeadlift, satzErgebnis } from './zyklen.mjs'

const k = await ladeKern('synthetik.ts')
const repo = process.argv.includes('--repo')

const regeln = (e) => (e.datensatz === 'mydeadlift' ? ['deadlift'] : ['front_squat', 'back_squat', 'deadlift'])
const quellen = [
  ['MyDeadlift MediaPipe', () => myDeadlift('mp')],
  ['MyDeadlift RTMPose (Schwelle)', () => myDeadlift('rt')],
  ['MyDeadlift RTMPose (roh)', () => myDeadlift('rtroh')],
  ['Ermüdung Entwicklung', () => ermuedung('entwicklung')],
  ['Ermüdung Kalibrierung', () => ermuedung('kalibrierung')],
]

const out = []
for (const [name, gen] of quellen) {
  const z = { name, einheiten: 0, saetze: { ohne: 0, mit: 0 }, korrekt: { ohne: 0, mit: 0 }, erkannt: { ohne: 0, mit: 0 }, wahr: 0, fp: { ohne: 0, mit: 0 }, verloren: 0, gewonnen: 0, geaendert: 0, verworfen: 0, beispiele: [] }
  for (const e of gen()) {
    const b = e.bilder.map((x) => ({ t: x.t, punkte: x.punkte }))
    for (const regel of regeln(e)) {
      const eigen = e.datensatz === 'mydeadlift' || regel === 'front_squat'
      const einheit = eigen ? e : { ...e, wahr: 0, intervalle: null }
      const o = k.zaehle(b, regel, e.aspect, { partialShare: null })
      const m = k.zaehle(b, regel, e.aspect, { partialShare: 0.5 })
      const so = satzErgebnis(k, einheit, o.ereignisse)
      const sm = satzErgebnis(k, einheit, m.ereignisse)
      if (!eigen) {
        // Fremde Regel (Negativfall): nur Zählungen vergleichen.
        z.fp.ohne += o.ereignisse.length
        z.fp.mit += m.ereignisse.length
        continue
      }
      z.einheiten++
      z.wahr += so.wahr
      for (const [w, s, l] of [['ohne', so, o], ['mit', sm, m]]) {
        z.erkannt[w] += l.ereignisse.length
        z.korrekt[w] += s.korrekt
        z.fp[w] += s.fp
        if (s.exakt) z.saetze[w]++
      }
      z.verworfen += m.verworfen.filter((c) => c.assessment.reason === 'partialRep').length
      if (sm.korrekt < so.korrekt) z.verloren += so.korrekt - sm.korrekt
      if (sm.korrekt > so.korrekt) z.gewonnen += sm.korrekt - so.korrekt
      if (o.ereignisse.length !== m.ereignisse.length) {
        z.geaendert++
        if (z.beispiele.length < 5) z.beispiele.push({ id: `${e.id}`.slice(0, 12), person: e.person, regel, wahr: so.wahr, ohne: o.ereignisse.length, mit: m.ereignisse.length, korrektOhne: so.korrekt, korrektMit: sm.korrekt })
      }
    }
  }
  out.push(z)
  console.log(`${name}: ${z.einheiten} Einheiten · exakte Sätze ${z.saetze.ohne} → ${z.saetze.mit} · korrekt ${z.korrekt.ohne} → ${z.korrekt.mit} von ${z.wahr} · verloren ${z.verloren} · gewonnen ${z.gewonnen} · Zählung geändert in ${z.geaendert} · als Teilwdh. verworfen ${z.verworfen} · Negativzählungen (fremde Regeln) ${z.fp.ohne} → ${z.fp.mit}`)
}
const bericht = {
  schema: 'kydon.r13-22t.gegenprobe.v1',
  art: 'teilwiederholungsschutz-gegenprobe',
  schwelle: 0.5,
  hinweis: 'Weg der App (stepCounter/finishCounter) je Einheit ohne und mit Teilwiederholungsschutz. Ermüdung: Regel front_squat (eigen); back_squat/deadlift (fremd) nur als Zählungen. `fp` = falsch positive der eigenen Regel plus alle Zählungen fremder Regeln (Negativfälle); ohne/mit gleich heißt: keine Zählung ändert sich. Testgruppen gesperrt.',
  erstellt: new Date().toISOString(),
  quellen: out.map((z) => ({ ...z, exakt: { ohne: wilson(z.saetze.ohne, z.einheiten), mit: wilson(z.saetze.mit, z.einheiten) } })),
}
const ordner = path.join(DATEN, '_ergebnisse/r13-22t')
mkdirSync(ordner, { recursive: true })
writeFileSync(path.join(ordner, 'gegenprobe.json'), JSON.stringify(bericht, null, 1))
if (repo) writeFileSync(new URL('../../../docs/r13/r13-22t-gegenprobe.json', import.meta.url), JSON.stringify(bericht, null, 1) + '\n')
