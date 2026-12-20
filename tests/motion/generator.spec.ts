import { expect, test } from '@playwright/test'
import { aufbauen, aufnahme, bildzeiten, poseBei, type Aufnahme } from './aufnahme'
import { gelenke, KOERPERBAUTEN, mediapipe33, MP, wahreWinkel, type Gelenke, type Koerperbau, type WahreWinkel } from './koerper'
import { dist, zufall } from './mathe'
import { UEBUNG_BY_ID, UEBUNGEN, type Kontext } from './uebungen'

/**
 * Prüffälle für den Generator selbst (R12.3): Er muss plausible Bewegungen
 * erzeugen, bevor seine Aufnahmen etwas über den Zähler aussagen.
 *
 * Geprüft wird gegen die BAUWERTE des Generators (seine Annahmen, siehe
 * docs/r12/validierung.md), nicht gegen Normen: konstante Segmentlängen,
 * Gelenkwinkel in Ausgangsstellung und Umkehrpunkt, Boden, Kamera, Bildzeit,
 * Wahrheit, zweite Person, Gleichheit bei gleichem Keim.
 */

const ctx = (k: Koerperbau, seite: 0 | 1 = 1): Kontext => ({ k, seite, dauer: { hin: 1, zurueck: 1 } })

/** Segmente, deren Länge in jeder Haltung gleich bleiben muss. */
function segmente(g: Gelenke, k: Koerperbau): { name: string; ist: number; soll: number }[] {
  const out: { name: string; ist: number; soll: number }[] = []
  for (const i of [0, 1] as const) {
    out.push({ name: `oberarm${i}`, ist: dist(g.schultern[i], g.ellbogen[i]), soll: k.oberarm })
    out.push({ name: `unterarm${i}`, ist: dist(g.ellbogen[i], g.handgelenke[i]), soll: k.unterarm })
    out.push({ name: `oberschenkel${i}`, ist: dist(g.hueften[i], g.knie[i]), soll: k.oberschenkel })
    out.push({ name: `unterschenkel${i}`, ist: dist(g.knie[i], g.knoechel[i]), soll: k.unterschenkel })
  }
  out.push({ name: 'schulterbreite', ist: dist(g.schultern[0], g.schultern[1]), soll: k.schulterBreite })
  out.push({ name: 'hueftbreite', ist: dist(g.hueften[0], g.hueften[1]), soll: k.hueftBreite })
  return out
}

test.describe('Bewegungsgenerator: Körpermodell', () => {
  test('Segmentlängen bleiben in jeder Haltung jeder Übung und jedes Körperbaus gleich', () => {
    for (const k of KOERPERBAUTEN) {
      for (const u of UEBUNGEN) {
        for (const seite of [0, 1] as const) {
          const posen = [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1].map((s) => u.hin(s, ctx(k, seite)))
          if (u.zurueck) posen.push(...[0.2, 0.5, 0.8, 1].map((r) => u.zurueck!(r, ctx(k, seite))))
          posen.push(u.ruhe(ctx(k, seite)))
          for (const p of posen) {
            for (const s of segmente(gelenke(p, k), k)) {
              expect(Math.abs(s.ist - s.soll), `${k.id} ${u.id} ${s.name}`).toBeLessThan(1e-6)
            }
          }
        }
      }
    }
  })

  test('Segmentlängen bleiben auch in Übergängen und Störungen der ganzen Aufnahme gleich', () => {
    const sz = [
      { uebung: 'kniebeuge', vorher: ['aufheben', 'satzvorbereitung'], nachher: ['ablegen', 'hinsetzen_aufstehen'], mitten: [{ nach: 3, stoerung: 'trinken' }] },
      { uebung: 'bankdruecken', mitten: [{ nach: 2, stoerung: 'handy' }], teilwdh: [{ nach: 4, anteil: 0.5 }] },
      { uebung: 'ausfallschritt', koerper: 'klein_breit', vorher: ['gehen', 'zufall'], nachher: ['dehnen', 'handtuch'] },
      { uebung: 'klimmzug', koerper: 'gross_langarmig' },
      { stoerung: 'zufall', koerper: 'langbeinig' },
    ] as const
    for (const s of sz) {
      const a = aufbauen(s as Parameters<typeof aufbauen>[0])
      for (let t = 0; t < a.dauer; t += 0.05) {
        for (const x of segmente(gelenke(poseBei(a, t), a.k), a.k)) expect(Math.abs(x.ist - x.soll), `${JSON.stringify(s)} t=${t.toFixed(2)} ${x.name}`).toBeLessThan(1e-6)
      }
    }
  })

  test('Kein Körperpunkt unter dem Boden; Füße stehender Übungen auf dem Boden', () => {
    const stehend = ['bizepscurl', 'rudern_vorgebeugt', 'kb_clean_press', 'medizinball_brustwurf', 'kniebeuge', 'frontkniebeuge', 'kreuzheben', 'rumaenisches_kreuzheben', 'schulterdruecken', 'hampelmann', 'seitheben', 'kettlebell_swing', 'thruster', 'clean_and_jerk']
    for (const k of KOERPERBAUTEN) {
      for (const u of UEBUNGEN) {
        for (const s of [0, 0.25, 0.5, 0.75, 1]) {
          const lm = mediapipe33(gelenke(u.hin(s, ctx(k)), k))
          const tief = Math.min(...lm.map((p) => p.y))
          expect(tief, `${k.id} ${u.id} s=${s}`).toBeGreaterThan(-0.01)
          if (stehend.includes(u.id) && s === 0) expect(tief, `${k.id} ${u.id} steht`).toBeLessThan(0.01)
        }
      }
    }
  })
})

/**
 * Gelenkwinkel in Ausgangsstellung (s = 0) und am Umkehrpunkt (s = 1) — die
 * Bauwerte des Generators je Übung (3D-Winkel aus den Körperpunkten, Seite 1).
 * Annahmen zur Erzeugung, keine Idealwinkel und keine Normen.
 */
const ZIEL: Record<string, { gelenk: keyof WahreWinkel; start: [number, number]; umkehr: [number, number]; mitte?: [number, number] }> = {
  bizepscurl: { gelenk: 'ellbogen', start: [160, 178], umkehr: [35, 55] },
  kabelrudern: { gelenk: 'ellbogen', start: [165, 180], umkehr: [65, 95] },
  rudern_vorgebeugt: { gelenk: 'ellbogen', start: [165, 180], umkehr: [65, 95] },
  clean_and_jerk: { gelenk: 'huefte', start: [55, 75], umkehr: [145, 170] },
  kb_clean_press: { gelenk: 'ellbogen', start: [160, 180], mitte: [30, 55], umkehr: [165, 180] },
  medizinball_brustwurf: { gelenk: 'ellbogen', start: [45, 70], umkehr: [165, 180] },
  kniebeuge: { gelenk: 'knie', start: [170, 180], umkehr: [40, 60] },
  frontkniebeuge: { gelenk: 'knie', start: [170, 180], umkehr: [40, 60] },
  kreuzheben: { gelenk: 'huefte', start: [55, 75], umkehr: [150, 170] },
  rumaenisches_kreuzheben: { gelenk: 'huefte', start: [150, 170], umkehr: [70, 95] },
  schulterdruecken: { gelenk: 'ellbogen', start: [70, 95], umkehr: [165, 180] },
  bankdruecken: { gelenk: 'ellbogen', start: [165, 180], umkehr: [80, 100] },
  klimmzug: { gelenk: 'ellbogen', start: [160, 175], umkehr: [28, 45] },
  latzug: { gelenk: 'ellbogen', start: [150, 175], umkehr: [45, 65] },
  ausfallschritt: { gelenk: 'knie', start: [165, 180], umkehr: [90, 115] },
  step_up: { gelenk: 'knie', start: [165, 180], mitte: [85, 115], umkehr: [165, 180] },
  hip_thrust: { gelenk: 'huefte', start: [80, 100], umkehr: [155, 170] },
  glute_bridge: { gelenk: 'huefte', start: [115, 130], umkehr: [150, 165] },
  hampelmann: { gelenk: 'schulter', start: [15, 30], umkehr: [165, 180] },
  seitheben: { gelenk: 'schulter', start: [20, 35], umkehr: [95, 110] },
  strecksprung: { gelenk: 'knie', start: [170, 180], umkehr: [75, 95] },
  liegestuetz: { gelenk: 'ellbogen', start: [160, 175], umkehr: [55, 70] },
  kettlebell_swing: { gelenk: 'huefte', start: [150, 165], umkehr: [85, 105] },
  dips: { gelenk: 'ellbogen', start: [160, 172], umkehr: [55, 70] },
  situp: { gelenk: 'huefte', start: [110, 125], umkehr: [35, 50] },
  thruster: { gelenk: 'knie', start: [170, 180], umkehr: [40, 60] },
}

test.describe('Bewegungsgenerator: Winkelverläufe', () => {
  test('Ausgangsstellung und Umkehrpunkt je Übung wie angelegt (alle Körperbauten)', () => {
    for (const [id, z] of Object.entries(ZIEL)) {
      const u = UEBUNG_BY_ID.get(id)!
      for (const k of KOERPERBAUTEN) {
        const w = (s: number) => {
          const ww = wahreWinkel(gelenke(u.hin(s, ctx(k)), k))[z.gelenk]
          return typeof ww === 'number' ? ww : ww[1]
        }
        const [a, b] = [w(0), w(1)]
        expect(a, `${id} ${k.id} Start`).toBeGreaterThanOrEqual(z.start[0])
        expect(a, `${id} ${k.id} Start`).toBeLessThanOrEqual(z.start[1])
        expect(b, `${id} ${k.id} Umkehr`).toBeGreaterThanOrEqual(z.umkehr[0])
        expect(b, `${id} ${k.id} Umkehr`).toBeLessThanOrEqual(z.umkehr[1])
        if (z.mitte) {
          expect(w(0.5), `${id} ${k.id} Mitte`).toBeGreaterThanOrEqual(z.mitte[0])
          expect(w(0.5), `${id} ${k.id} Mitte`).toBeLessThanOrEqual(z.mitte[1])
        }
      }
    }
  })

  test('Einfache Wege verlaufen ohne Umkehr (Hauptgelenk monoton über den Hinweg)', () => {
    // Hampelmann nicht: die Arme kreuzen über dem Kopf leicht zur Mitte, der Schulterwinkel fällt dort wieder.
    const einfach = ['bizepscurl', 'kabelrudern', 'rudern_vorgebeugt', 'kniebeuge', 'frontkniebeuge', 'rumaenisches_kreuzheben', 'schulterdruecken', 'bankdruecken', 'klimmzug', 'liegestuetz', 'dips', 'situp', 'seitheben']
    for (const id of einfach) {
      const u = UEBUNG_BY_ID.get(id)!
      const k = KOERPERBAUTEN[0]
      const w = Array.from({ length: 41 }, (_, i) => {
        const ww = wahreWinkel(gelenke(u.hin(i / 40, ctx(k)), k))[u.hauptgelenk]
        return typeof ww === 'number' ? ww : ww[1]
      })
      const richtung = Math.sign(w[40] - w[0])
      for (let i = 1; i < w.length; i++) expect((w[i] - w[i - 1]) * richtung, `${id} Schritt ${i}`).toBeGreaterThan(-0.5)
    }
  })

  test('Butterfly: Hände von weit außen nach vorn zusammen, Ellbogen bleibt leicht gebeugt', () => {
    const u = UEBUNG_BY_ID.get('butterfly')!
    for (const k of KOERPERBAUTEN) {
      const g0 = gelenke(u.hin(0, ctx(k)), k)
      const g1 = gelenke(u.hin(1, ctx(k)), k)
      expect(dist(g0.handgelenke[0], g0.handgelenke[1]), k.id).toBeGreaterThan(1.2 * k.schulterBreite)
      expect(dist(g1.handgelenke[0], g1.handgelenke[1]), k.id).toBeLessThan(0.6 * k.schulterBreite)
      for (const g of [g0, g1]) for (const e of wahreWinkel(g).ellbogen) expect(e, k.id).toBeGreaterThan(130)
    }
  })

  test('Strecksprung hebt ab: Flughöhe nach h = g·t²/8 aus der Flugzeit', () => {
    const u = UEBUNG_BY_ID.get('strecksprung')!
    const k = KOERPERBAUTEN[0]
    const c = { ...ctx(k), dauer: { hin: 0.6, zurueck: 0.9 } }
    const tiefster = (s: number) => Math.min(...mediapipe33(gelenke(u.zurueck!(s, c), k)).map((p) => p.y))
    const hoechster = Math.max(...Array.from({ length: 101 }, (_, i) => tiefster(i / 100)))
    expect(hoechster).toBeGreaterThan(0.05)
    expect(hoechster).toBeLessThan(0.6)
  })
})

test.describe('Bewegungsgenerator: Kamera und Bildfolge', () => {
  test.setTimeout(120_000)

  test('Grundeinstellung: die Person passt in jeder Übung ins Bild', () => {
    for (const u of UEBUNGEN) {
      const a = aufnahme({ uebung: u.id, wdh: 2, fehler: { rauschen: 0, ausreisser: 0 } })
      let drin = 0
      let alle = 0
      for (const b of a.bilder) {
        if (!b.punkte) continue
        for (let i = 11; i < 33; i++) {
          alle++
          const p = b.punkte[i]
          if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) drin++
        }
      }
      expect(drin / alle, u.id).toBeGreaterThan(0.99)
    }
  })

  test('Seitenansicht ohne Rauschen: Bildwinkel ≈ wahrer Winkel (Projektion stimmt)', () => {
    const fall: [string, number, number, number][] = [
      ['kniebeuge', MP.huefte[0], MP.knie[0], MP.knoechel[0]],
      ['bizepscurl', MP.schulter[0], MP.ellbogen[0], MP.handgelenk[0]],
    ]
    for (const [id, a1, b1, c1] of fall) {
      const a = aufnahme({ uebung: id, wdh: 3, perspektive: 'seitlich', fehler: { rauschen: 0, ausreisser: 0 } })
      const fehler: number[] = []
      a.bilder.forEach((b, i) => {
        if (!b.punkte) return
        const p = (j: number) => ({ x: b.punkte![j].x * a.seitenverhaeltnis, y: b.punkte![j].y })
        const [pa, pb, pc] = [p(a1), p(b1), p(c1)]
        const v1 = { x: pa.x - pb.x, y: pa.y - pb.y }
        const v2 = { x: pc.x - pb.x, y: pc.y - pb.y }
        const w2 = (Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y))))) * 180) / Math.PI
        const wahr = id === 'kniebeuge' ? a.wahrheit.winkel[i].knie[0] : a.wahrheit.winkel[i].ellbogen[0]
        fehler.push(Math.abs(w2 - wahr))
      })
      const mittel = fehler.reduce((s, x) => s + x, 0) / fehler.length
      expect(mittel, id).toBeLessThan(5)
    }
  })

  test('Seitenansicht: kameranahe Seite sichtbar, kamerabferne deutlich schwächer', () => {
    const a = aufnahme({ uebung: 'bizepscurl', perspektive: 'seitlich' })
    const vis = (i: number) => a.bilder.filter((b) => b.punkte).map((b) => b.punkte![i].visibility)
    const mw = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
    const nah = vis(MP.ellbogen[0])
    const fern = vis(MP.ellbogen[1])
    expect(nah.filter((v) => v >= 0.5).length / nah.length).toBeGreaterThan(0.9)
    expect(mw(fern)).toBeLessThan(mw(nah) - 0.2)
  })

  test('Bildzeit: Nennrate, Schwankung, verlorene Bilder und Lücken', () => {
    const z = () => zufall(7)
    const n30 = bildzeiten(60, { fps: 30, streuung: 0.1 }, z())
    expect(n30.length).toBeGreaterThan(1800 * 0.97)
    expect(n30.length).toBeLessThan(1800 * 1.03)
    expect(bildzeiten(60, { fps: 10 }, z()).length).toBeGreaterThan(590)
    const verlust = bildzeiten(60, { fps: 30, verlust: 0.2 }, z())
    expect(verlust.length / 1800).toBeGreaterThan(0.75)
    expect(verlust.length / 1800).toBeLessThan(0.85)
    const luecken = bildzeiten(60, { fps: 30, luecken: { rate: 0.2, dauer: [0.4, 1] } }, z())
    const groesste = Math.max(...luecken.slice(1).map((t, i) => t - luecken[i]))
    expect(groesste).toBeGreaterThan(0.35)
    for (let i = 1; i < n30.length; i++) expect(n30[i]).toBeGreaterThan(n30[i - 1])
  })
})

test.describe('Bewegungsgenerator: Wahrheit', () => {
  test.setTimeout(120_000)

  test('Wiederholungen, Teilwiederholungen, Phasen und Abschnitte passen zusammen', () => {
    const a = aufnahme({ uebung: 'kniebeuge', wdh: 6, teilwdh: [{ nach: 2, anteil: 0.5 }], mitten: [{ nach: 4, stoerung: 'trinken' }] })
    const w = a.wahrheit.wiederholungen
    expect(w.length).toBe(7)
    expect(w.filter((x) => x.vollstaendig).length).toBe(6)
    expect(w.find((x) => !x.vollstaendig)?.anteil).toBe(0.5)
    for (let i = 0; i < w.length; i++) {
      expect(w[i].start).toBeLessThan(w[i].umkehr)
      expect(w[i].umkehr).toBeLessThanOrEqual(w[i].rueckStart)
      expect(w[i].rueckStart).toBeLessThan(w[i].ende)
      if (i) expect(w[i].start).toBeGreaterThanOrEqual(w[i - 1].ende)
      expect(w[i].konzentrisch).toBe('zurueck')
    }
    expect(a.wahrheit.phasen.length).toBe(3 * w.length)
    const ab = a.wahrheit.abschnitte
    for (let i = 1; i < ab.length; i++) expect(Math.abs(ab[i].von - ab[i - 1].bis)).toBeLessThan(1e-9)
    expect(ab.some((x) => x.art === 'stoerung')).toBe(true)
    expect(a.wahrheit.winkel.length).toBe(a.bilder.length)
    // Am Umkehrpunkt ist das Knie gebeugt, in Ruhe gestreckt.
    const bei = (t: number) => a.wahrheit.winkel[a.bilder.findIndex((b) => b.t >= t)].knie[1]
    expect(bei(w[0].umkehr + 0.01)).toBeLessThan(70)
    expect(bei(0.2)).toBeGreaterThan(165)
  })

  test('Zweite Person: Erkennung springt im Fenster auf eine andere, größere Person', () => {
    const a = aufnahme({ uebung: 'bizepscurl', zweitePerson: { bei: 0.4, dauer: 1.5 } })
    expect(a.wahrheit.personWechsel.length).toBeGreaterThan(0)
    const groesse = (b: Aufnahme['bilder'][number]) => {
      const ys = b.punkte!.slice(11).map((p) => p.y)
      return Math.max(...ys) - Math.min(...ys)
    }
    const drin = a.bilder.filter((b) => b.punkte && a.wahrheit.personWechsel.some((p) => b.t >= p.von && b.t < p.bis))
    const draussen = a.bilder.filter((b) => b.punkte && !a.wahrheit.personWechsel.some((p) => b.t >= p.von - 1 && b.t < p.bis + 1))
    const med = (xs: number[]) => xs.sort((x, y) => x - y)[Math.floor(xs.length / 2)]
    expect(drin.length).toBeGreaterThan(10)
    expect(med(drin.map(groesse))).toBeGreaterThan(1.3 * med(draussen.map(groesse)))
  })

  test('Gleicher Keim, gleiche Aufnahme; anderer Keim, andere Aufnahme', () => {
    const sz = { uebung: 'kreuzheben', perspektive: 'schraeg' as const, verdeckung: { art: 'arm_nah' as const, anteil: 0.3 }, seed: 5 }
    const a = JSON.stringify(aufnahme(sz))
    expect(JSON.stringify(aufnahme(sz))).toBe(a)
    expect(JSON.stringify(aufnahme({ ...sz, seed: 6 }))).not.toBe(a)
  })

  test('Jede Aufnahme trägt die Herkunft «synthetisch»', () => {
    expect(aufnahme({ stoerung: 'aufheben' }).herkunft).toBe('synthetisch')
    expect(aufnahme({ uebung: 'hampelmann', wdh: 2 }).herkunft).toBe('synthetisch')
  })
})
