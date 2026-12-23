import { rankShort } from '../src/domain/rankDisplay'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { pruefeReferenzbasis } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { kategorienAus } from '../src/data/referenceBase/kategorien'
import type { ReferenzEintrag, Referenzbasis } from '../src/data/referenceBase/schema'
import { pruefeStaende, standVon, type Standpruefung } from '../src/data/referenceBase/staende'
import { REFERENZSTAENDE } from '../src/data/referenceBase/staende.generated'
import { REFERENCE_VERSION, ruleIdOf, type ReferenceEntry, type ReferenceRequirements } from '../src/data/referenceModel'
import { compareToReferences, REFERENCES } from '../src/data/references'
import { ARCHIVED_REFERENCES, referenceAt } from '../src/data/referencesArchive'
import { referencesFromBase, withheldFromBase } from '../src/data/referencesBase'
import { WITHDRAWN_REFERENCES } from '../src/data/referencesWithdrawn'
import { directionOf } from '../src/data/metricDirection'
import { ratingContextOf, referenceStampOf, selectReferences, subjectOf, type MainSport, type SubjectContext } from '../src/domain/referenceSelection'
import { formerRatingOf } from '../src/domain/referenceHistory'
import type { StoredResult } from '../src/lib/store/localStore'
import { mitStufe, withReference } from './referenceFixture'

/**
 * Referenzmodell nach Sprintauftrag §9 und §10, reine Fachlogik
 * (KYDON_NO_SERVER=1 reicht): neue Pflichtfelder samt Bauprüfung, Auswahl nur
 * bei bekannten Merkmalen, Nachrechnen mit der damaligen Fassung.
 *
 * Alle Normzahlen in diesen Fällen sind entweder Bestand oder erkennbar
 * erfunden (`withReference`).
 */

const PERZENTIL = 'grip-intl-male-25-29'
const STUFEN = 'sjft-meta-sjft_index-male-junior'
const GROSS = 'klimmzug-aandstad-male-17-21'

const finde = (basis: Referenzbasis, id: string): ReferenzEintrag => basis.eintraege.find((e) => e.id === id)!
function befunde(beschaedige: (e: ReferenzEintrag, basis: Referenzbasis) => void, id = PERZENTIL): string {
  const basis = structuredClone(REFERENZBASIS)
  beschaedige(finde(basis, id), basis)
  return pruefeReferenzbasis(basis).join('\n')
}

// --- Felder und Bauprüfung ---------------------------------------------------

test.describe('Pflichtfelder', () => {
  const PFADE = [
    'historie', 'kategorien', 'disziplin', 'niveau', 'position', 'nUntergruppe', 'messunsicherheit', 'reliabilitaet',
    'verfahren.protokollversion', 'verfahren.appProtokolle', 'verfahren.appMethoden', 'verfahren.messverfahren',
    'statistik.median', 'quelle.zeile', 'quelle.spalte', 'nutzung.status', 'pruefung.status', 'pruefung.leser',
  ]
  for (const pfad of PFADE) {
    test(`ohne «${pfad}» bricht die Prüfung ab`, () => {
      const teile = pfad.split('.')
      const feld = teile.pop()!
      expect(
        befunde((e) => {
          const ziel = teile.reduce<object>((o, k) => (o as Record<string, object>)[k], e)
          expect(Reflect.has(ziel, feld), pfad).toBe(true)
          Reflect.deleteProperty(ziel, feld)
        }),
      ).toContain(`${PERZENTIL}: ${pfad}`)
    })
  }

  test('jeder Eintrag trägt Kategorien, die zu seinen Merkmalen passen', () => {
    const je = (kohorte: string) => new Set(REFERENZBASIS.eintraege.filter((e) => e.gruppe.kohorte === kohorte).map((e) => e.kategorien.join()))
    // R2 nur, wo die Quelle Männer und Frauen zusammen ausweist.
    expect([...je('population')].sort()).toEqual(['R2', 'R3'])
    expect(REFERENZBASIS.eintraege.filter((e) => e.kategorien.includes('R2')).every((e) => e.geschlecht === 'all')).toBe(true)
    expect([...je('athlete')].sort()).toEqual(['R4', 'R4,R5', 'R4,R6'])
    const m = { kohorte: 'population', alter: false, geschlecht: false, niveau: false, position: false } as const
    expect(kategorienAus(m)).toEqual(['R1'])
    expect(kategorienAus({ ...m, alter: true })).toEqual(['R2'])
    expect(kategorienAus({ ...m, kohorte: 'athlete', niveau: true, position: true })).toEqual(['R4', 'R5', 'R6'])
    expect(befunde((e) => void (e.kategorien = ['R1']))).toContain('passen nicht zu den Merkmalen')
    for (const k of ['R0', 'T'] as const) expect(befunde((e) => void (e.kategorien = [k]))).toContain(`${k} ist keine Norm`)
  })

  test('Median, Untergruppe und Reliabilität sind in sich stimmig', () => {
    expect(befunde((e) => void Object.assign(e.statistik, { median: 1 }))).toContain('weicht von P50')
    expect(befunde((e) => void Object.assign(e, { n: 10, nUntergruppe: 11 }))).toContain('grösser als die Stichprobe')
    const icc = { art: 'icc' as const, wert: 0.9, ki95: [0.91, 0.95] as [number, number], modell: null, n: null, quelle: 'erfunden' }
    expect(befunde((e) => void (e.reliabilitaet = [icc]))).toContain('ausserhalb ihres 95-%-KI')
    expect(befunde((e) => void Object.assign(e, { reliabilitaet: [{ ...icc, quelle: '' }] }))).toContain('reliabilitaet.0.quelle')
    expect(befunde((e) => void Object.assign(e, { messunsicherheit: [{ art: 'sem', wert: 0, bezug: 'einheit', quelle: 'x' }] }))).toContain('messunsicherheit.0.wert')
  })

  test('freigegeben nur mit zwei Lesungen; ohne Auflage nur mit Zeile und Spalte', () => {
    for (const status of ['ungeprueft', 'einfach_gelesen', 'beanstandet'] as const) {
      expect(befunde((e) => void (e.pruefung.status = status))).toContain('ohne zwei unabhängige Lesungen')
      expect(befunde((e) => { e.pruefung.status = status; e.nutzung.status = 'gesperrt' })).toBe('')
    }
    expect(befunde((e) => void (e.pruefung.status = 'zweitgelesen'))).toContain('ohne Zeile und Spalte')
    expect(befunde((e) => { e.pruefung.status = 'zweitgelesen'; e.quelle.zeile = 'a'; e.quelle.spalte = 'b' })).toBe('')
  })

  test('die Versionshistorie ist lückenlos und endet bei der Fassung', () => {
    expect(befunde((e) => void (e.version = 2))).toContain('endet nicht bei Fassung 2')
    const zwei = (datum: string, version = 2) => (e: ReferenzEintrag) => {
      e.version = version
      e.historie.push({ version, datum, aenderung: 'Prüffall' })
    }
    expect(befunde(zwei('2026-12-23'))).toBe('')
    expect(befunde(zwei('2026-12-21'))).toContain('liegt vor der Fassung davor')
    expect(befunde(zwei('2026-12-23', 3))).toContain('lückenhaft')
  })

  test('zwei Niveaustufen derselben Gruppe dürfen nebeneinander stehen, überschneiden sie sich, nicht', () => {
    const zweitschrift = (a: ReferenzEintrag['niveau'], b: ReferenzEintrag['niveau']) =>
      befunde((e, basis) => {
        e.niveau = a
        e.kategorien = ['R4', 'R5']
        const zweite = structuredClone(e)
        zweite.id = 'zweitschrift'
        zweite.niveau = b
        basis.eintraege.push(zweite)
      }, STUFEN)
    const niveau = (...stufen: NonNullable<ReferenzEintrag['niveau']>['stufen']) => ({ stufen, angabeQuelle: 'erfunden' })
    expect(zweitschrift(niveau('elite'), niveau('trained'))).not.toContain('zweitschrift')
    expect(zweitschrift(niveau('elite'), niveau('elite', 'competitive'))).toContain('zweitschrift')
    expect(zweitschrift(niveau('elite'), niveau('elite'))).toContain('Dublette')
  })
})

test.describe('Anbindung', () => {
  const vorlage = (aendern: (e: ReferenzEintrag) => void) => {
    // Eine Gruppe mit genug Personen (18847), ohne eigene Vorgabe zum Ablauf.
    const e = structuredClone(finde(REFERENZBASIS, GROSS))
    delete e.verfahren.appVorgaben
    aendern(e)
    return e
  }

  test('verlangte Merkmale kommen vollständig in der Auswahl an', () => {
    const e = vorlage((x) => {
      x.niveau = { stufen: ['elite'], angabeQuelle: 'erfunden' }
      x.position = 'Torwart'
      x.disziplin = '100 m'
      x.gewichtsklasse = '-73 kg'
      x.verfahren.appMethoden = ['light_gate']
      x.verfahren.appProtokolle = ['1.1']
    })
    expect(referencesFromBase([e])[0].requires).toEqual({
      performanceLevels: ['elite'], event: '100 m', position: 'Torwart', weightClass: '-73 kg', methods: ['light_gate'], protocolVersions: ['1.1'],
    })
    // Die Vorgabe einer Quelle (etwa das Ballgewicht) kommt ebenso an.
    expect(referencesFromBase([vorlage((x) => void (x.verfahren.appVorgaben = { ballKg: 2 }))])[0].requires).toEqual({ values: { ballKg: 2 } })
  })

  test('gesperrte und zurückgezogene Zeilen vergleichen nicht, der Grund bleibt', () => {
    for (const [status, reason] of [['gesperrt', 'license'], ['zurueckgezogen', 'review']] as const) {
      const e = vorlage((x) => void (x.nutzung.status = status))
      expect(referencesFromBase([e])).toEqual([])
      expect(withheldFromBase([e])[0]).toMatchObject({ basisId: GROSS, reason })
    }
  })

  test('Mittelwert und Streuung allein ergeben kein Perzentil, ein Median trägt keine Stufe', () => {
    const mit = (median: number | null) =>
      vorlage((x) => void (x.statistik = { art: 'kennwerte', beschreibung: 'erfunden', mittelwert: 12, sd: 1, median }))
    expect(referencesFromBase([mit(null)])).toEqual([])
    expect(referencesFromBase([mit(12)])[0]).toMatchObject({ method: 'median', median: 12 })
  })
})

// --- Auswahl -----------------------------------------------------------------

const TEST = 'sprint_30m'
const KEY = 'durationSeconds'
const MAIN: MainSport = { disciplineId: 'mma', performanceLevel: 'elite', position: 'Sprint', weightClass: '-73 kg' }
const person = (over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears: 25, disciplineIds: ['mma'], mainSport: MAIN, method: 'light_gate', protocolVersion: '1.0', ...over,
})
const haupt = (over: Partial<MainSport>): Partial<SubjectContext> => ({ mainSport: { ...MAIN, ...over } })
const NORM = { testSlug: TEST, metricKey: KEY, method: 'mean_sd', mean: 5, sd: 0.5 } as const

const FAELLE: [string, ReferenceRequirements, Partial<SubjectContext>, string, Partial<SubjectContext>, string][] = [
  ['Leistungsniveau', { performanceLevels: ['elite'] }, haupt({ performanceLevel: null }), 'no_level', haupt({ performanceLevel: 'trained' }), 'other_group'],
  ['Position', { position: 'sprint' }, haupt({ position: ' ' }), 'no_position', haupt({ position: 'Sprinterin' }), 'other_group'],
  ['Disziplin', { event: 'Sprint' }, haupt({ position: '' }), 'no_position', haupt({ position: 'Marathon' }), 'other_group'],
  ['Gewichtsklasse', { weightClass: '−73kg' }, haupt({ weightClass: '' }), 'no_weight_class', haupt({ weightClass: '+73 kg' }), 'other_group'],
  ['Messverfahren', { methods: ['light_gate'] }, { method: null }, 'no_method', { method: 'hand_stopwatch' }, 'other_method'],
  ['Protokollfassung', { protocolVersions: ['1.0'] }, { protocolVersion: null }, 'no_method', { protocolVersion: '1.1' }, 'other_method'],
]

test.describe('Auswahl nur, wenn alle verlangten Merkmale bekannt sind', () => {
  for (const [name, requires, unbekannt, gapUnbekannt, abweichend, gapAbweichend] of FAELLE) {
    test(name, () => {
      withReference({ ...NORM, requires }, () => {
        const waehle = (over: Partial<SubjectContext>) => selectReferences(TEST, { [KEY]: 5 }, person(over))
        expect(waehle({}).primary?.reasons).toContain('requirements_match')
        for (const [over, gap] of [[unbekannt, gapUnbekannt], [abweichend, gapAbweichend]] as const) {
          const selection = waehle(over)
          expect(selection.all).toEqual([])
          expect(selection.gap).toBe(gap)
        }
        // Die Suche ohne diese Merkmale findet die Norm gar nicht erst.
        expect(compareToReferences(TEST, KEY, 5, 'lower_is_better', 'male', 25, 'mma')).toEqual([])
      })
    })
  }

  test('ohne Angaben zur Hauptsportart gilt alles als unbekannt', () => {
    withReference({ ...NORM, requires: { performanceLevels: ['elite'] } }, () => {
      expect(selectReferences(TEST, { [KEY]: 5 }, person({ mainSport: undefined })).gap).toBe('no_level')
    })
  })

  test('das Niveau der Hauptsportart gilt nicht für eine weitere Sportart', () => {
    withReference({ ...NORM, requires: { performanceLevels: ['elite'] } }, () => {
      const nebenbei = person({ disciplineIds: ['mma', 'judo'], ...haupt({ disciplineId: 'judo' }) })
      expect(selectReferences(TEST, { [KEY]: 5 }, nebenbei).gap).toBe('no_level')
    })
  })

  test('verlangt die Quelle Disziplin und Position, reicht das eine Profilfeld nicht', () => {
    withReference({ ...NORM, requires: { event: 'Sprint', position: 'Sprint-Ersatz' } }, () => {
      expect(selectReferences(TEST, { [KEY]: 5 }, person()).all).toEqual([])
    })
  })

  test('bei gleicher Güte trägt die engere passende Gruppe, ohne Angabe die weitere mit eigenem Namen', () => {
    withReference({ ...NORM, id: 'weit' }, () =>
      withReference({ ...NORM, id: 'eng', requires: { performanceLevels: ['elite'] } }, () => {
        expect(selectReferences(TEST, { [KEY]: 5 }, person()).primary?.ruleId).toBe('eng')
        expect(selectReferences(TEST, { [KEY]: 5 }, person(haupt({ performanceLevel: null }))).primary?.ruleId).toBe('weit')
      }),
    )
  })

  test('Profil und Messung liefern die Merkmale', () => {
    const context = ratingContextOf({
      sex: 'male', birthDate: null, disciplineId: 'judo', additionalDisciplineIds: [], performanceLevel: 'elite', position: 'links', weightClass: '-73',
    })
    const r = { ...gespeichert(), protocol: { version: '1.1', method: 'light_gate' } } as unknown as StoredResult
    expect(subjectOf(r, context)).toMatchObject({
      mainSport: { disciplineId: 'judo', performanceLevel: 'elite', position: 'links', weightClass: '-73' }, method: 'light_gate', protocolVersion: '1.1',
    })
  })

  test('für den heutigen Bestand wählt die Auswahl dieselben Regeln wie zuvor', () => {
    const werte: [string, Record<string, number>][] = [
      ['grip_strength', { gripKg: 40 }],
      ['special_judo_fitness_test', { sjft_index: 13, totalThrows: 25 }],
      ['special_wrestling_fitness_test', { swft_index: 11, totalThrows: 30 }],
    ]
    for (const [slug, values] of werte)
      for (const sex of ['male', 'female', 'other', null] as const)
        for (const ageYears of [null, 4, 17, 18, 19, 20, 21, 45, 100])
          for (const disciplineIds of [[], ['judo'], ['fencing', 'judo'], ['wrestling']]) {
            const vorher = Object.entries(values).flatMap(([key, value]) =>
              (disciplineIds.length ? disciplineIds : [null]).flatMap((d) => compareToReferences(slug, key, value, directionOf(slug, key), sex, ageYears, d).map((c) => ruleIdOf(c.entry))),
            )
            const jetzt = selectReferences(slug, values, { sex, ageYears, disciplineIds }).all.map((c) => c.ruleId)
            expect(jetzt.sort(), `${slug} ${sex} ${ageYears} ${disciplineIds}`).toEqual([...new Set(vorher)].sort())
          }
  })
})

test('die neuen Gründe stehen in allen 8 Sprachen', () => {
  const GRUENDE = ['no_level', 'no_position', 'no_weight_class', 'no_method', 'other_method', 'other_group']
  const lies = (datei: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${datei}.json`, import.meta.url), 'utf-8'))
  const texte = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl'].flatMap((lang) => {
    expect(lies(`${lang}.extra`).result.formerRating, lang).toContain('{{rating}}')
    return GRUENDE.map((g) => lies(lang).rating.gap[g] as string)
  })
  for (const text of texte) expect(text?.length ?? 0).toBeGreaterThan(40)
  expect(new Set(texte).size).toBe(texte.length)
})

// --- Historische Bewertung ---------------------------------------------------

function gespeichert(over: Partial<StoredResult> = {}): StoredResult {
  return {
    id: 'r1', testSlug: 'grip_strength', performedAt: '2026-05-01T09:00:00.000Z', values: { posture: 1 }, metrics: { gripKg: 18.5 }, score: 18.5,
    bodyWeightKg: 40, ageYears: 10, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: '2026-05-01T09:00:00.000Z', ...over,
  } as StoredResult
}
const KIND = { sex: 'male' as const, birthDate: null, disciplineIds: [] }
const REGEL = 'grip-dodds-male-10'
/** Ein gedachter früherer Stand, an dem die Regel anders aussah. */
const FRUEHER = REFERENZSTAENDE[0].version

/** Tauscht die aktive Fassung der Regel (null = zurückgezogen) und legt die bisherige ins Archiv. */
function nachAenderung<T>(neu: ((e: ReferenceEntry) => ReferenceEntry) | null, run: () => T): T {
  const i = REFERENCES.findIndex((e) => e.id === REGEL)
  const alt = REFERENCES[i]
  REFERENCES.splice(i, 1, ...(neu ? [neu(alt)] : []))
  ARCHIVED_REFERENCES.push({ from: FRUEHER, until: REFERENCE_VERSION, entry: alt })
  try {
    return run()
  } finally {
    ARCHIVED_REFERENCES.pop()
    REFERENCES.splice(i, neu ? 1 : 0, alt)
  }
}

test.describe('Nachrechnen mit der damaligen Fassung', () => {
  // Dodds dient seit T23:30 nur der Orientierung; geprüft wird der Mechanismus an einer Regel mit Stufe.
  let zurueck = () => {}
  test.beforeEach(() => { zurueck = mitStufe(REGEL) })
  test.afterEach(() => zurueck())

  const vorher = () => {
    const stamp = referenceStampOf(gespeichert(), KIND)!
    expect(stamp.ruleId).toBe(REGEL)
    return gespeichert({ reference: { ...stamp, referenceVersion: FRUEHER } })
  }

  for (const [name, neu] of [
    ['geänderte Werte und Gruppe', (e: ReferenceEntry) => ({ ...e, values: e.values!.map((v) => v * 2), cohortLabel: { de: 'neu', en: 'new' } })],
    ['zurückgezogene Regel', null],
  ] as const) {
    test(name, () => {
      const r = vorher()
      const damals = formerRatingOf(r)!
      expect(damals.level).not.toBeNull()
      nachAenderung(neu, () => {
        const jetzt = formerRatingOf(r)!
        expect(jetzt).toEqual(damals)
        expect(jetzt.comparison.entry.cohortLabel).toEqual(damals.comparison.entry.cohortLabel)
        // Die heutige Auswahl folgt dem heutigen Bestand, die Messung bleibt unberührt.
        expect(selectReferences('grip_strength', { gripKg: 18.5, posture: 1 }, { sex: 'male', ageYears: 10, disciplineIds: [] }).primary?.comparison.percentile ?? null)
          .not.toBe(damals.comparison.percentile)
      })
    })
  }

  test('ein geändertes Profil ändert die damalige Einordnung nicht', () => {
    const r = vorher()
    expect(formerRatingOf({ ...r, sex: 'female', ageYears: 60 })).toEqual(formerRatingOf(r))
  })

  test('ohne Nachweis, ohne Wert oder ohne Fassung wird nichts geraten', () => {
    expect(formerRatingOf(gespeichert())).toBeNull()
    expect(formerRatingOf({ ...vorher(), metrics: {} })).toBeNull()
    for (const ruleId of WITHDRAWN_REFERENCES.flatMap((w) => w.ruleIds)) {
      expect(formerRatingOf(gespeichert({ reference: { ruleId, referenceVersion: '2026-12-22T07:00' } })), ruleId).toBeNull()
    }
  })
})

test.describe('Bauprüfung der Referenzstände', () => {
  const pruefe = (over: Partial<Standpruefung> = {}) =>
    pruefeStaende({ version: REFERENCE_VERSION, aktiv: REFERENCES, staende: REFERENZSTAENDE, archiv: ARCHIVED_REFERENCES, zurueckgezogen: WITHDRAWN_REFERENCES, ...over }).join('\n')
  const NEU = '2099-01-01'
  /** Eine Regel ohne frühere Fassung im Archiv. */
  const STANDREGEL = REFERENCES.find((e) => ruleIdOf(e) === e.id && !ARCHIVED_REFERENCES.some((a) => a.entry.id === e.id))!.id!
  const alt = REFERENCES.find((e) => e.id === STANDREGEL)!
  const geaendert = REFERENCES.map((e) => (e === alt ? { ...e, ageMax: 11 } : e))
  const entfernt = REFERENCES.filter((e) => e !== alt)
  /** Der erste Stand mit dieser Regel: so weit zurück muss das Archiv reichen. */
  const SEIT = REFERENZSTAENDE.find((s) => s.regeln[STANDREGEL])!.version

  test('der ausgelieferte Bestand ist ohne Befund', () => {
    expect(pruefe()).toBe('')
  })

  test('eine Änderung braucht einen neuen Stand', () => {
    expect(pruefe({ aktiv: geaendert })).toContain(`${STANDREGEL}: geändert ohne neuen Referenzstand`)
    expect(pruefe({ aktiv: entfernt })).toContain(`${STANDREGEL}: entfernt ohne neuen Referenzstand`)
    expect(pruefe({ aktiv: [...REFERENCES, { ...alt, id: 'dazu' }] })).toContain('dazu: neu ohne neuen Referenzstand')
    expect(pruefe({ version: NEU })).toContain('nicht festgehalten')
  })

  test('mit neuem Stand muss die alte Fassung im Archiv stehen', () => {
    for (const aktiv of [geaendert, entfernt]) {
      const neu = { version: NEU, aktiv, staende: [...REFERENZSTAENDE, standVon(NEU, aktiv)] }
      expect(pruefe(neu)).toContain(`${STANDREGEL}: Fassung vom Stand ${REFERENCE_VERSION} fehlt im Archiv`)
      const archiv = [{ from: SEIT, until: NEU, entry: alt }]
      expect(pruefe({ ...neu, archiv: [...ARCHIVED_REFERENCES, ...archiv] })).toBe('')
      expect(referenceAt(STANDREGEL, REFERENCE_VERSION, aktiv, archiv)).toBe(alt)
      expect(pruefe({ ...neu, archiv: [...archiv, ...archiv] })).toContain('überschneiden sich')
      // Eine verfälschte Fassung im Archiv fällt auf.
      expect(pruefe({ ...neu, archiv: [{ ...archiv[0], entry: { ...alt, ageMin: 1 } }] })).toContain('fehlt im Archiv')
    }
  })

  test('ohne Werte zurückgezogene Regeln stehen nie mit Werten im Archiv', () => {
    const zurueckgezogen = [...WITHDRAWN_REFERENCES, { id: 'x', ruleIds: [STANDREGEL] }]
    const neu = { version: NEU, aktiv: entfernt, staende: [...REFERENZSTAENDE, standVon(NEU, entfernt)], zurueckgezogen }
    expect(pruefe(neu)).toBe('')
    expect(pruefe({ ...neu, archiv: [{ from: REFERENCE_VERSION, until: NEU, entry: alt }] })).toContain('zugleich mit Werten im Archiv')
  })
})

// --- In der Oberfläche ---------------------------------------------------------

test('Ergebnisansicht nennt die damalige Einordnung neben der heutigen', async ({ page }) => {
  const { resetState } = await import('./helpers')
  const { emptyData } = await import('../src/lib/store/schema')
  // Mit 10 gemessen, damals (vor der Korrektur des Geburtsdatums) als 15-Jähriger eingeordnet.
  const r = {
    ...gespeichert({ metrics: {}, values: { gripKg: 30 }, score: 30, reference: { ruleId: 'grip-dodds-male-15', referenceVersion: '2026-12-22T20:00' } }),
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null,
  } as StoredResult
  const damals = formerRatingOf(r)!
  expect(damals.level).not.toBeNull()
  expect(rankShort(damals.comparison)).toMatch(/^P\d+–P\d+$/)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2016-01-10' })
  data.athletes[0].results = [r]
  await resetState(page)
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto('/ergebnis/r1', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('former-rating')).toContainText(rankShort(damals.comparison)!)
})
