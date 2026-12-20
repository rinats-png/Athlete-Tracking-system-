import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { labelsAus, personenGruppen, widerspruchsGruppen, SEED } from '../../tools/motion-validation/importers/multiview.mjs'
import { stichprobe } from '../../tools/motion-validation/matrix-real/stichprobe.mjs'
import { ansichtUnterstuetzt, paarArt, REGEL_ANSICHT, REGELN, UEBUNGEN } from '../../tools/motion-validation/matrix-real/zuordnung.mjs'
import { abgleichSynthetisch, kennzahlen, probeAus, ursacheUebersehen } from '../../tools/motion-validation/matrix-real/auswertung.mjs'

/**
 * R13-M: reale Verwechslungsmatrix (Datensatz A). Geprüft wird das Verfahren,
 * nicht die Messwerte: Personentrennung, Ausschluss widersprüchlicher
 * Duplikate, Testsperre, Zuordnung zu den Regeln, Fehlerarten.
 */
test.describe('Reale Verwechslungsmatrix (R13-M)', () => {
  test('Regelansichten gleich dem Katalog', () => {
    const quelle = readFileSync('src/data/cameraExercises.ts', 'utf8')
    const katalog = [...quelle.matchAll(/id: '([a-z_]+)',\s*\n\s*view: '(side|front|any)'/g)].map((m) => [m[1], m[2]])
    expect(Object.fromEntries(katalog)).toEqual(REGEL_ANSICHT)
    const konfig = JSON.parse(readFileSync('tools/motion-validation/inference/konfig/multiview.json', 'utf8'))
    expect([...konfig.regeln].sort()).toEqual([...REGELN].sort())
  })

  test('Zuordnung: Übungen ohne KYDON-Regel sind Negativkontrollen', () => {
    expect(UEBUNGEN.abs.eigen).toEqual([])
    expect(UEBUNGEN.tricep.eigen).toEqual([])
    for (const R of REGELN) expect(paarArt('abs', R)).not.toBe('eigen')
    expect(paarArt('squat', 'back_squat')).toBe('eigen')
    expect(paarArt('shoulder', 'lat_pulldown')).toBe('verwandt')
    expect(paarArt('push_up', 'hip_thrust')).toBe('fremd')
    expect(ansichtUnterstuetzt('shoulder_press', 'front')).toBe(true)
    expect(ansichtUnterstuetzt('shoulder_press', 'diagonal')).toBe(false)
  })

  test('Labels nur aus dem Dateinamen, Ordnerwiderspruch erkannt', () => {
    expect(labelsAus('x/subject_003/bicep_curl/good/side/subject_003_bicep_good_side.mp4')).toMatchObject({ person: 'subject_003', uebung: 'bicep_curl', qualitaet: 'good', ansicht: 'side', ordnerWiderspruch: { ordner: 'bicep_curl', dateiname: 'bicep' } })
    expect(labelsAus('x/subject_010/push_up/bad/front/subject_010_push_up_bad_front.mp4')).toMatchObject({ uebung: 'push_up', ordnerWiderspruch: null })
  })

  test('Personentrennung fest und vollständig', () => {
    const personen = Array.from({ length: 26 }, (_, i) => `subject_${String(i + 1).padStart(3, '0')}`)
    const a = personenGruppen(personen)
    const b = personenGruppen([...personen].reverse())
    expect(Object.fromEntries(a)).toEqual(Object.fromEntries(b))
    const n = (g: string) => [...a.values()].filter((x) => x === g).length
    expect([n('test'), n('kalibrierung'), n('entwicklung')]).toEqual([8, 5, 13])
    expect(SEED).toBe('R13-M/A-multiview/2026-12-20')
    // Die Sperre in quellen.json trifft genau die Testpersonen.
    const quellen = JSON.parse(readFileSync('tools/motion-validation/sources/quellen.json', 'utf8'))
    const muster = new RegExp(quellen.quellen.find((q: { kennung: string }) => q.kennung === 'A-multiview-fitness').sperre.muster)
    for (const [p, g] of a) expect(muster.test(`${p}_squat_good_side.mp4`)).toBe(g === 'test')
  })

  test('Widersprüchliche Duplikate werden ganz ausgeschlossen', () => {
    const v = (rel: string, sha: string) => ({ rel, sha256: sha, labels: labelsAus(rel)! })
    const g = widerspruchsGruppen([
      v('a/subject_005_shoulder_bad_side.mp4', 'x'),
      v('a/subject_006_tricep_bad_side.mp4', 'x'),
      v('a/subject_001_squat_good_side.mp4', 'y'),
    ])
    expect(g).toEqual([{ sha256: 'x', mitglieder: ['a/subject_005_shoulder_bad_side.mp4', 'a/subject_006_tricep_bad_side.mp4'], widerspruechlich: true }])
  })

  test('Stichprobe: Testgruppe ohne --endtest leer, je Person × Übung ein Ereignis', () => {
    const eintraege = []
    for (const person of ['subject_001', 'subject_002'])
      for (const qualitaet of ['good', 'bad'])
        for (const ansicht of ['front', 'side', 'diagonal']) {
          eintraege.push({ id: `${person}${qualitaet}${ansicht}`, person, gruppe: 'entwicklung', labels: { uebung: 'squat', qualitaet, ansicht } })
          eintraege.push({ id: `t${person}${qualitaet}${ansicht}`, person: `t${person}`, gruppe: 'test', labels: { uebung: 'squat', qualitaet, ansicht } })
        }
    const m = { eintraege }
    const s = stichprobe(m, 'entwicklung', { personen: 2 })
    expect(s.auswahl).toHaveLength(6)
    for (const p of ['subject_001', 'subject_002']) expect(new Set(s.auswahl.filter((e) => e.person === p).map((e) => e.labels.qualitaet)).size).toBe(1)
    expect(stichprobe(m, 'test').auswahl).toEqual([])
    expect(stichprobe(m, 'test', { endtest: true }).auswahl).toHaveLength(6)
    expect(stichprobe(m, 'entwicklung', { personen: 2 })).toEqual(s)
  })

  test('Fehlerart einer übersehenen Wiederholung', () => {
    const basis = { n: 0, zyklen: 2, unassessable: {}, rejected: {}, fehlendAnteil: 0.1 }
    expect(ursacheUebersehen({ ...basis, fehlendAnteil: 0.8 })).toBe('posenerkennung')
    expect(ursacheUebersehen({ ...basis, zyklen: 0 })).toBe('zaehlung')
    expect(ursacheUebersehen({ ...basis, rejected: { armAtSide: 2 } })).toBe('bewegungsregel')
    expect(ursacheUebersehen({ ...basis, unassessable: { view: 2 } })).toBe('perspektive')
    expect(ursacheUebersehen({ ...basis, unassessable: { occluded: 2 } })).toBe('posenerkennung')
  })

  test('Kennzahlen: eigene Zählung, Fehlzählung, Perspektive, Abgleich', () => {
    const regelErg = (zaehlt: string[], ansicht: string) =>
      REGELN.map((R) => ({ regel: R, summary: { reps: zaehlt.includes(R) ? [{ romDeg: 90, startT: 0, endT: 2, timed: true }] : [], skipped: [], unassessable: {}, rejected: {} }, bilder: [{ fehlend: [], ansicht }], aufstellhilfeFrei: null }))
    const erg = (zaehlt: string[], ansicht: string) => ({ ergebnis: { meta: { bilder: 1, dauer: 10, ohnePerson: 0, fallenGelassen: 0 }, leistung: { procMs: [10] }, auswertung: { regeln: regelErg(zaehlt, ansicht) } } })
    const e = (id: string, uebung: string, ansicht: string) => ({ id, person: 'subject_001', gruppe: 'entwicklung', labels: { uebung, qualitaet: 'good', ansicht } })
    const proben = [
      probeAus(e('a', 'squat', 'side'), erg(['back_squat', 'lunge'], 'side')),
      probeAus(e('b', 'abs', 'side'), erg(['hip_hinge'], 'unclear')),
      probeAus(e('c', 'push_up', 'side'), erg([], 'side')),
    ]
    const kz = kennzahlen(proben)
    const bs = kz.regeln.find((r) => r.regel === 'back_squat')!
    expect(bs.alle).toMatchObject({ videosEigen: 1, erkannt: 1, fehlzaehlVideos: 0, trefferquoteVideo: 1, praezisionVideo: 1 })
    const pu = kz.regeln.find((r) => r.regel === 'push_up')!
    expect(pu.unterstuetzt).toMatchObject({ videosEigen: 1, erkannt: 0, uebersehen: 1 })
    expect(kz.fehler.uebersehenNachArt.zaehlung).toBe(2) // push_up und front_squat (Kniebeuge zählt nur back_squat)
    expect(kz.fremdePaareMitZaehlung).toBe(2)
    expect(kz.negativkontrollen.abs).toMatchObject({ videos: 1, videosMitIrgendeinerZaehlung: 1, wiederholungen: 1 })
    expect(kz.perspektive.videoGenauigkeit).toBeCloseTo(2 / 3, 3)
    const ab = abgleichSynthetisch(kz, [{ regel: 'lunge', bewegung: 'kniebeuge', quote: 0.5 }, { regel: 'bench_press', bewegung: 'liegestuetz', quote: 0.3 }])
    expect(ab.paare.map((p) => [p.regel, p.befund]).sort()).toEqual([['bench_press', 'nur_synthetisch'], ['lunge', 'bestaetigt']])
  })

  test('Endtest nur mit eingefrorenem Verfahren und genau einmal', () => {
    const q = readFileSync('tools/motion-validation/matrix-real/index.mjs', 'utf8')
    expect(q).toMatch(/if \(gruppe === 'test'\) \{\s*if \(!endtest\) throw/)
    expect(q).toMatch(/pruefeEingefroren\(\)/)
    expect(q).toMatch(/existsSync\(ENDTEST_MARKE\)\) throw/)
    // Jede Posenerkennung unter der gemeinsamen Sperre.
    expect(q).toMatch(/spawnSync\('flock', args/)
  })
})
