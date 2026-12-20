import { expect, test } from '@playwright/test'
import {
  abweichung,
  einheitlicheHerkunft,
  HerkunftGemischt,
  HOECHSTE_STUFE,
  leseBewegungsprobe,
  nachHerkunft,
  perzentil,
  probenMatrix,
  PROBENFORMAT,
  quoten,
  summiereZaehlung,
  verteilung,
  vergleichePhasen,
  vergleicheZaehlung,
  werteProbeAus,
  type Bewegungsprobe,
} from '../../src/domain/motionValidation'

/** Validierungsrahmen (R12.3): reine Vergleiche, Herkunftstrennung, Importformat. */

const wdh = (n: number, dauer = 2, pause = 0.5) => Array.from({ length: n }, (_, i) => ({ start: i * (dauer + pause), ende: i * (dauer + pause) + dauer }))

test.describe('Zählvergleich', () => {
  test('alles richtig gezählt, auch mit Zählung kurz nach dem Ende', () => {
    const m = wdh(5)
    const v = vergleicheZaehlung(m, m.map((x) => x.ende + 0.2))
    expect([v.wahr, v.erkannt, v.korrekt, v.falschPositiv, v.uebersehen]).toEqual([5, 5, 5, 0, 0])
    expect(v.verzoegerungS?.mittel).toBeCloseTo(0.2, 6)
    expect(quoten(v)).toEqual({ trefferquote: 1, genauigkeit: 1 })
  })

  test('Zählung nach dem Ende gehört zur eben beendeten, nicht zur nächsten Wiederholung', () => {
    // Wiederholungen ohne Pause: die Zählung von Wdh. 1 fällt schon in Wdh. 2.
    const m = wdh(3, 2, 0)
    const v = vergleicheZaehlung(m, [2.3, 4.3, 6.3])
    expect(v.korrekt).toBe(3)
    expect(v.zuordnung).toEqual([{ ereignis: 0, markiert: 0 }, { ereignis: 1, markiert: 1 }, { ereignis: 2, markiert: 2 }])
  })

  test('übersehen, doppelt, Teilwiederholung und Störung werden getrennt ausgewiesen', () => {
    const m = [...wdh(4), { start: 20, ende: 21, vollstaendig: false }]
    const ab = [{ art: 'stoerung', von: 30, bis: 35 }]
    // Wdh 0 doppelt, Wdh 2 fehlt, Teilwdh gezählt, eine Zählung in der Störung, eine ganz außerhalb.
    const v = vergleicheZaehlung(m, [1.0, 2.1, 4.6, 9.6, 20.9, 31, 50], { abschnitte: ab })
    expect(v.wahr).toBe(4)
    expect(v.korrekt).toBe(3)
    expect(v.uebersehen).toBe(1)
    expect(v.falschPositiv).toBe(4)
    expect(v.doppelt).toBe(1)
    expect(v.teilwdhGezaehlt).toBe(1)
    expect(v.fehlzaehlungen.map((f) => f.ort).sort()).toEqual(['ausserhalb', 'doppelt', 'stoerung', 'teilwiederholung'])
    const s = summiereZaehlung([v, v])
    expect(s.falschPositiv).toBe(8)
    expect(s.nachOrt.stoerung).toBe(2)
  })

  test('kurze Wiederholungen: Nachlauf richtet sich nach ihrer Dauer', () => {
    const m = wdh(6, 0.7, 0)
    const v = vergleicheZaehlung(m, m.map((x) => x.ende + 0.15))
    expect(v.korrekt).toBe(6)
  })

  test('ohne markierte Wiederholungen ist jede Zählung falsch', () => {
    const v = vergleicheZaehlung([], [1, 2, 3])
    expect([v.korrekt, v.falschPositiv, v.uebersehen]).toEqual([0, 3, 0])
    expect(quoten(v)).toEqual({ trefferquote: null, genauigkeit: 0 })
  })
})

test.describe('Geschätzt gegen bekannt', () => {
  test('Kennzahlen der Abweichung', () => {
    const a = abweichung([
      { geschaetzt: 11, wahr: 10 },
      { geschaetzt: 9, wahr: 10 },
      { geschaetzt: 13, wahr: 10 },
      { geschaetzt: null, wahr: 10 },
    ])
    expect(a.n).toBe(3)
    expect(a.fehlend).toBe(1)
    expect(a.bias).toBeCloseTo(1, 6)
    expect(a.mae).toBeCloseTo(5 / 3, 3)
    expect(a.rmse).toBeCloseTo(Math.sqrt(11 / 3), 3)
    expect(a.max).toBe(3)
    expect(a.sd).toBeCloseTo(2, 6)
    expect(a.grenzen?.unten).toBeCloseTo(1 - 1.96 * 2, 6)
    expect(a.grenzen?.oben).toBeCloseTo(1 + 1.96 * 2, 6)
  })

  test('Perzentil nach dem Rangverfahren', () => {
    const xs = Array.from({ length: 20 }, (_, i) => i + 1)
    expect(perzentil(xs, 0.95)).toBe(19)
    expect(perzentil(xs, 0.5)).toBe(10)
    expect(perzentil([], 0.5)).toBeNaN()
  })

  test('Phasen: Zuordnung nach Überlappung, Fehler von Beginn, Ende, Dauer', () => {
    const markiert = [
      { art: 'konzentrisch', von: 0, bis: 1 },
      { art: 'exzentrisch', von: 1, bis: 3 },
      { art: 'konzentrisch', von: 3, bis: 4 },
    ]
    const erkannt = [
      { art: 'konzentrisch', von: 0.1, bis: 1.1 },
      { art: 'exzentrisch', von: 1.1, bis: 2.9 },
    ]
    const v = vergleichePhasen(markiert, erkannt)
    const konz = v.find((x) => x.art === 'konzentrisch')!
    expect(konz.markiert).toBe(2)
    expect(konz.zugeordnet).toBe(1)
    expect(konz.beginnS.bias).toBeCloseTo(0.1, 6)
    expect(konz.beginnS.fehlend).toBe(1)
    const exz = v.find((x) => x.art === 'exzentrisch')!
    expect(exz.dauerS.bias).toBeCloseTo(-0.2, 6)
  })
})

test.describe('Herkunft', () => {
  test('Stufen je Herkunft: synthetisch 3, real 4, referenz 5 — nie 6', () => {
    expect(HOECHSTE_STUFE).toEqual({ synthetisch: 3, real: 4, referenz: 5 })
  })

  test('Auswertungen mischen Herkünfte nie', () => {
    const p = [
      { herkunft: 'synthetisch' as const, merkmale: { uebung: 'a' }, wert: 1 },
      { herkunft: 'real' as const, merkmale: { uebung: 'a' }, wert: 0 },
    ]
    expect(() => verteilung(p, 'uebung')).toThrow(HerkunftGemischt)
    expect(() => einheitlicheHerkunft(p)).toThrow(HerkunftGemischt)
    const getrennt = nachHerkunft(p)
    expect(getrennt.synthetisch?.length).toBe(1)
    expect(getrennt.real?.length).toBe(1)
    expect(verteilung(getrennt.synthetisch!, 'uebung')[0]).toMatchObject({ gruppe: 'a', n: 1, mittel: 1, anteilUngleichNull: 1 })
    expect(einheitlicheHerkunft([])).toBeNull()
  })
})

const probe = (teil: Record<string, unknown> = {}): Record<string, unknown> => ({
  format: PROBENFORMAT,
  herkunft: 'real',
  messsystem: 'hand',
  lizenz: 'P',
  aufnahme: { id: 'p1', geraet: 'Telefon, Frontkamera', ansicht: 'seitlich', bildrate: 30 },
  uebung: { ausgefuehrt: 'kabelrudern', regel: 'biceps_curl' },
  markierung: { durch: 'Prüfer (Video nachgezählt)', wiederholungen: wdh(3) },
  zaehlung: { ereignisse: [2.2, 4.7, 7.2] },
  ...teil,
})

test.describe('Importformat kydon.bewegung.v1', () => {
  test('gültige Probe wird gelesen und ausgewertet', () => {
    const r = leseBewegungsprobe(probe({ winkel: [{ t: 1, gelenk: 'ellbogen', geschaetzt: 92, wahr: 90 }] }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const a = werteProbeAus(r.probe)
    expect(a.stufe).toBe(4)
    expect(a.zaehlung.korrekt).toBe(3)
    expect(a.winkel?.bias).toBe(2)
    expect(a.lizenz).toBe('P')
  })

  test('Pflichtfelder, Messsystem und Lizenzklasse werden geprüft', () => {
    const r = leseBewegungsprobe(probe({ lizenz: 'X', messsystem: 'gefühl', uebung: {} }))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.fehler.some((f) => f.includes('lizenz'))).toBe(true)
    expect(r.fehler.some((f) => f.includes('messsystem'))).toBe(true)
    expect(r.fehler.some((f) => f.includes('uebung'))).toBe(true)
    const syn = leseBewegungsprobe(probe({ herkunft: 'synthetisch' }))
    expect(syn.ok).toBe(false)
    const real = leseBewegungsprobe(probe({ messsystem: 'generator' }))
    expect(real.ok).toBe(false)
    expect(leseBewegungsprobe(null).ok).toBe(false)
  })

  test('Video und Körperpunkte je Bild gehören nicht in eine Probe', () => {
    const r = leseBewegungsprobe(probe({ zaehlung: { ereignisse: [], landmarks: [[0.1, 0.2]] } }))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.fehler.join(' ')).toContain('landmarks')
    expect(leseBewegungsprobe(probe({ video: 'x.mp4' })).ok).toBe(false)
  })

  test('Proben verschiedener Herkunft lassen sich nicht zu einer Matrix zusammenfassen', () => {
    const a = leseBewegungsprobe(probe())
    const b = leseBewegungsprobe(probe({ herkunft: 'referenz', messsystem: 'encoder', lizenz: 'I' }))
    expect(a.ok && b.ok).toBe(true)
    if (!a.ok || !b.ok) return
    expect(() => probenMatrix([werteProbeAus(a.probe), werteProbeAus(b.probe)])).toThrow(HerkunftGemischt)
    const m = probenMatrix([werteProbeAus(a.probe), werteProbeAus(a.probe as Bewegungsprobe)])
    expect(m.herkunft).toBe('real')
    expect(m.zellen).toEqual([expect.objectContaining({ regel: 'biceps_curl', ausgefuehrt: 'kabelrudern', proben: 2 })])
    expect(m.zellen[0].summe.korrekt).toBe(6)
  })
})
