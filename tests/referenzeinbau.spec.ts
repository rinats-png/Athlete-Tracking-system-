import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resultsToCsv } from '../src/lib/export/csv'
import { emptyData } from '../src/lib/store/schema'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { REFERENCES, WITHHELD_REFERENCES, type ReferenceEntry } from '../src/data/references'
import { alterAngenommen, readByAi } from '../src/data/referencesBase'
import { referenceAt } from '../src/data/referencesArchive'
import { possibleReferences, profileWouldHelp } from '../src/features/tests/preparation'
import { selectReferences, type RatingGap, type SubjectContext } from '../src/domain/referenceSelection'
import { getTest } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { timeTrialOf } from '../src/domain/targetPace'
import { rankShort, shownRank } from '../src/domain/rankDisplay'
import { entryConflict } from '../src/domain/variantCheck'
import { hasErrors } from '../src/domain/validation'
import { validateTestInput } from '../src/domain/inputValidation'
import type { PerformanceLevel } from '../src/types/domain'

/**
 * Einbau der Vergleiche aus `docs/forschung` (Protokollabgleich je Quelle in
 * `docs/forschung/EINBAU.md`). Reine Fachlogik, KYDON_NO_SERVER=1 reicht.
 *
 * Je Quelle: passt, falsches Verfahren, falsches Alter/Geschlecht/Niveau,
 * Randwerte, Richtung. Dass die Zahlen stimmen, prüft der erste Block gegen
 * BEIDE Lesungen: das Übernahmeskript noch einmal, und unabhängig davon jede
 * Zahl des Bestands gegen die Dossiertabelle und die Zweitlesung.
 */

const lies = (pfad: string) => readFileSync(new URL(`../docs/forschung/${pfad}`, import.meta.url), 'utf-8')
const eintraege = (praefix: string) => REFERENCES.filter((e) => e.id?.startsWith(praefix))
const regel = (id: string) => REFERENCES.find((e) => e.id === id)!

/** Person mit Hauptsportart und Niveau; alles Weitere über `over`. */
const person = (sport: string | null, niveau: PerformanceLevel | null, ageYears: number | null, over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears, disciplineIds: sport ? [sport] : [],
  mainSport: { disciplineId: sport, performanceLevel: niveau, position: '', weightClass: '' },
  method: null, protocolVersion: null, ...over,
})

/** Kein Vergleich, und zwar aus diesem Grund. */
function keinVergleich(slug: string, values: Record<string, number>, faelle: [string, SubjectContext, RatingGap, Record<string, number>?][]) {
  for (const [was, s, grund, eingaben] of faelle) {
    const sel = selectReferences(slug, { ...values, ...eingaben }, s)
    expect([sel.all.map((c) => c.ruleId), sel.gap], was).toEqual([[], grund])
  }
}

test.describe('Bestand gegen beide Lesungen', () => {
  test('das Übernahmeskript ergibt genau den Bestand', () => {
    const aus = execFileSync(process.execPath, ['scripts/buildReferenceBaseForschung.mjs', '--pruefen'], { encoding: 'utf-8' })
    expect(aus).toMatch(/\d+ Werte in beiden Lesungen gleich/)
  })

  test('jede übernommene Zeile nennt Lizenz, Quelle, Hinweis und den ehrlichen Prüfstand', () => {
    const neu = REFERENZBASIS.eintraege.filter((e) => e.pruefung.leser === 'ki' && !e.id.startsWith('opl-') && !WITHHELD_REFERENCES.some((w) => w.basisId === e.id))
    expect(neu.length).toBeGreaterThan(100)
    for (const e of neu) {
      const r = regel(e.id)
      expect(r, `${e.id} ist nicht angebunden`).toBeTruthy()
      const frei = e.nutzung.art === 'gemeinfrei'
      expect(r.source.license, e.id).toBe(frei ? 'public_domain' : 'cc_by')
      expect(r.source.study, e.id).toMatch(frei ? /https:\/\/.*\.gov\/.*gemeinfrei/ : /https:\/\/doi\.org\/10\..*CC BY 4\.0$/)
      expect(r.protocolNote?.de.length ?? 0, e.id).toBeGreaterThan(40)
      expect(readByAi(r), e.id).toBe(true)
      expect(e.pruefung.status, e.id).toBe('zweitgelesen_mit_auflage')
      expect(r.testSlug, e.id).not.toBe('*')
    }
  })
})

test.describe('Kraftdreikampf (van den Hoek et al. 2024)', () => {
  // Die Quelle zählt Wettkampfeinträge, dieselbe Person mehrfach. Nach der Regel
  // «jede Person einmal» trägt sie keinen Vergleich mehr; die Werte bleiben
  // zweitgelesen in der Basis, der Ersatz ist OpenPowerlifting (wettkampffeld.spec.ts).
  test('159 Werte stehen so in Dossier und Zweitlesung, drei verdruckte Zellen fehlen, sonst keine', () => {
    const erst = lies('dossiers/C03-kraft-griffkraft.md').split('\n')
    const zweit = JSON.parse(lies('zweitlesung/hoek2024.json')).zeilen as { tabelle: string; geschlecht: string; uebung: string; perzentil: number; klasse: unknown; werte: Record<string, number[]> }[]
    const kdk = REFERENZBASIS.eintraege.filter((e) => e.id.startsWith('kdk-'))
    expect(kdk).toHaveLength(18)
    const uebung: Record<string, string> = { back_squat_1rm: 'squat', bench_press_1rm: 'bench', deadlift_1rm: 'deadlift' }
    let zahlen = 0
    for (const e of kdk) {
      if (e.statistik.art !== 'perzentile') throw new Error(e.id)
      const g = e.geschlecht === 'male' ? 'm' : 'w'
      const spanne = `${e.alter.min}–${e.alter.max}`
      const zeile = erst.find((z) => z.startsWith(`| ${g} | \`${e.testSlug}\` | ${spanne} |`))!
      const alle = zeile.split('|').slice(4, 13).map((z) => Number(z.trim().replace(',', '.')))
      for (const { p, wert } of e.statistik.werte) {
        expect(wert, `${e.id} P${p}`).toBe(alle[p / 10 - 1])
        expect(wert, `${e.id} P${p}`).toBe(zweit.find((z) => z.tabelle === (g === 'w' ? 'Table 3' : 'Table 4') && z.klasse == null && z.uebung === uebung[e.testSlug] && z.perzentil === p)!.werte[spanne.replace('–', '-')][0])
        zahlen++
      }
    }
    expect(zahlen).toBe(159)
  })

  test('kein Vergleich mehr: Personen zählen mehrfach', () => {
    expect(eintraege('kdk-')).toEqual([])
    for (const slug of ['back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm']) {
      expect(WITHHELD_REFERENCES.filter((w) => w.testSlug === slug).map((w) => w.reason)).toEqual(Array(6).fill('sample'))
      const s = person('powerlifting', 'competitive', 30, { method: 'direct_1rm', protocolVersion: '1.0' })
      const sel = selectReferences(slug, { relative_strength_bw: 2, reps: 1 }, s)
      // Der Ersatz fragt nach dem Rahmen des Versuchs, das lässt sich nachtragen.
      expect([sel.all, sel.primary, sel.gap], slug).toEqual([[], null, 'no_variant'])
    }
  })

  test('vor dem Test: möglich ist das Wettkampffeld — und nur, wer etwas davon hat, wird nach Angaben gefragt', () => {
    const liste = REFERENCES.filter((e) => e.testSlug === 'back_squat_1rm')
    const wer = (sport: string, over = {}) => ({ sex: 'male' as const, birthDate: '1996-01-01', disciplineIds: [sport], mainSport: { disciplineId: sport, performanceLevel: 'elite' as const, position: '', weightClass: '' }, ...over })
    const moeglich = possibleReferences(liste, wer('powerlifting'), '2026-06-01')
    expect(moeglich.map((e: ReferenceEntry) => e.id)).toEqual(expect.arrayContaining(['opl-back_squat_1rm_male_dreikampf_geprueft-30', 'opl-back_squat_1rm_male_dreikampf_nicht_vermerkt-30']))
    expect(moeglich.every((e: ReferenceEntry) => e.fieldRanking && e.ageMin === 30 && e.sex === 'male')).toBe(true)
    expect(possibleReferences(liste, wer('judo'), '2026-06-01')).toEqual([])
    expect(profileWouldHelp(liste, wer('powerlifting', { sex: null }), '2026-06-01')).toBe(true)
    expect(profileWouldHelp(liste, wer('judo', { sex: null }), '2026-06-01')).toBe(false)
  })
})

test.describe('VO2max gemessen (HUNT3 Laufband, AMCOHF Fahrrad)', () => {
  const VO2 = 'vo2max_ergospirometry'
  const wert = (vo2max_ml_kg_min: number) => ({ vo2max_ml_kg_min })
  const laeufer = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'treadmill', ...over })
  const radler = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'cycle_ergometer', ...over })

  test('Laufband: nur der Abstand zum Mittel, kein Rang und keine Stufe', () => {
    const sel = selectReferences(VO2, wert(54.4 * 1.1), laeufer(25))
    expect([sel.all.map((c) => c.ruleId), sel.primary, sel.percentile, sel.gap]).toEqual([['vo2max-hunt3-male-20-29'], null, null, 'mean_only'])
    const { comparison, level } = sel.all[0]
    expect([Math.round(comparison.percentFromMean!), comparison.percentile, comparison.sdFromMean, level]).toEqual([10, null, null, null])
    // n je Zelle, nie die Gesamtzahl aus dem Titel der Arbeit.
    expect(eintraege('vo2max-hunt3-').map((e) => e.source.n)).not.toContain(3816)
    expect(comparison.entry.source.n).toBe(199)
    expect(comparison.entry.source.study).toContain('Korrektur 2013')
  })

  test('Fahrrad: Median nach belegter Personenzahl, gesperrte Zellen fehlen', () => {
    const sel = selectReferences(VO2, wert(36.2), radler(57))
    // 34 Personen: nur der Median, kein Abstand und kein Rang.
    expect([sel.all[0].ruleId, sel.all[0].comparison.smallSample, sel.all[0].comparison.percentFromMedian, sel.primary, sel.gap]).toEqual(['vo2max-amcohf-male-55-59', { kind: 'median', value: 36.2 }, null, null, 'small_sample'])
    // 85 Personen: Abstand zum Median, das veröffentlichte Perzentil bleibt ungezeigt.
    const c85 = selectReferences(VO2, wert(28.4 * 1.1), radler(62, { sex: 'female' })).all[0].comparison
    expect([Math.round(c85.percentFromMedian!), c85.orientationPercentile, c85.percentileRange]).toEqual([10, null, null])
    const frau = regel('vo2max-amcohf-female-60-64')
    expect([frau.percentileAnchors, frau.withheldAnchors]).toEqual([[3, 10, 25, 50, 90, 97], [75]])
    const mann = regel('vo2max-amcohf-male-70-75')
    expect([mann.percentileAnchors, mann.withheldAnchors]).toEqual([[3, 10, 25, 50, 75, 90], undefined])
  })

  test('Altersgrenzen, Verfahren und fehlende Angaben', () => {
    const wen = (s: SubjectContext) => selectReferences(VO2, wert(40), s).all.map((c) => c.ruleId)[0] ?? null
    expect([19, 20, 69, 70, 90, 91].map((a) => wen(laeufer(a)))).toEqual([
      null, 'vo2max-hunt3-male-20-29', 'vo2max-hunt3-male-60-69', 'vo2max-hunt3-male-70plus', 'vo2max-hunt3-male-70plus', null,
    ])
    expect([54, 55, 75, 76].map((a) => wen(radler(a)))).toEqual([null, 'vo2max-amcohf-male-55-59', 'vo2max-amcohf-male-70-75', null])
    keinVergleich(VO2, wert(40), [
      ['auf dem Fahrrad, 30 Jahre: das Laufband passt nicht', radler(30), 'other_method'],
      ['Verfahren nicht angegeben', laeufer(30, { method: null }), 'no_method'],
      ['Abweichung vermerkt', laeufer(30, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Geschlecht', laeufer(30, { sex: null }), 'no_sex'],
      ['ohne Alter', laeufer(null), 'no_age'],
    ])
    // Laufband und Fahrrad stehen nie nebeneinander.
    expect(selectReferences(VO2, wert(30), radler(65)).all.every((c) => c.ruleId.startsWith('vo2max-amcohf-'))).toBe(true)
    expect(selectReferences(VO2, wert(30), laeufer(65)).all.every((c) => c.ruleId.startsWith('vo2max-hunt3-'))).toBe(true)
  })
})

test('Yo-Yo IR1 (Schmitz et al. 2018): Personen je Gruppe nicht belegt, deshalb kein Vergleich', () => {
  // Gepoolte Studien, einzelne bis zu fünfmal in einer Gruppe; die Werte bleiben in der Basis.
  for (const [sport, niveau] of [['football', 'elite'], ['football', 'competitive'], ['basketball', 'elite'], ['handball', 'elite']] as const) {
    const sel = selectReferences('yo_yo_ir1', { totalDistanceM: 1891 }, person(sport, niveau, 24))
    expect([sel.all.length, sel.primary, sel.gap], `${sport} ${niveau}`).toEqual([0, null, 'sample_unproven'])
  }
})

test.describe('Counter Movement Jump (Koivunen Kontaktmatte, Lesinski optisch)', () => {
  const CMJ = 'countermovement_jump'
  const hoehe = (jumpHeightCm: number) => ({ jumpHeightCm })
  const matte = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'contact_mat', ...over })
  const optisch = (alter: number | null, over: Partial<SubjectContext> = {}) => person('football', 'elite', alter, { method: 'optical_system', ...over })
  const wen = (s: SubjectContext) => selectReferences(CMJ, hoehe(27), s).all.map((c) => c.ruleId)

  test('Kontaktmatte: Erwachsene, nur der Abstand zum Mittel', () => {
    const sel = selectReferences(CMJ, hoehe(34.9 * 0.9), matte(28))
    expect([sel.all.map((c) => c.ruleId), sel.gap]).toEqual([['cmj-koivunen-male-26-30'], 'mean_only'])
    expect([Math.round(sel.all[0].comparison.percentFromMean!), sel.all[0].comparison.percentile, sel.all[0].level]).toEqual([-10, null, null])
    // Bis 20 stammt die Tabelle fast nur aus Fussball und Floorball, über 50 (Männer) sind es zu wenige.
    expect([20, 21, 50, 51].map((a) => wen(matte(a)))).toEqual([[], ['cmj-koivunen-male-21-25'], ['cmj-koivunen-male-46-50'], []])
    expect([55, 56, 63].map((a) => wen(matte(a, { sex: 'female' })))).toEqual([['cmj-koivunen-female-51-55'], [], []])
  })

  test('Optisch: Nachwuchs von 12 bis 15, nur der Median', () => {
    const sel = selectReferences(CMJ, hoehe(28.5), optisch(14))
    expect([sel.all[0].ruleId, sel.all[0].comparison.percentFromMedian, sel.all[0].comparison.orientationPercentile, sel.primary, sel.gap]).toEqual(['cmj-lesinski-male-14', 0, null, null, 'orientation_only'])
    // Die Sportart ist gemischt, das Niveau nicht.
    expect(wen(optisch(14, { disciplineIds: ['handball'], mainSport: { ...optisch(14).mainSport!, disciplineId: 'handball' } }))).toEqual(['cmj-lesinski-male-14'])
    expect([11, 12, 13, 14, 15, 16].map((a) => wen(optisch(a)).length)).toEqual([0, 1, 0, 1, 1, 0])
    expect([11, 12, 13, 14, 15, 16].map((a) => wen(optisch(a, { sex: 'female' })).length)).toEqual([0, 0, 1, 1, 1, 0])
    // Jungen 13 und Mädchen 12: ihr Median ist widersprüchlich gelesen, und mehr trägt die Gruppengrösse nicht.
    for (const s of [optisch(13), optisch(12, { sex: 'female' })]) expect(selectReferences(CMJ, hoehe(24), s)).toMatchObject({ all: [], gap: 'sample_unproven' })
    expect(selectReferences(CMJ, hoehe(24), optisch(12)).gap).toBe('small_sample')
  })

  test('Verfahren, Niveau und fehlende Angaben', () => {
    keinVergleich(CMJ, hoehe(27), [
      ['Kraftmessplatte', matte(28, { method: 'force_plate' }), 'other_method'],
      ['Video-App', matte(28, { method: 'video_app' }), 'other_method'],
      ['optisch gemessener Erwachsener', matte(28, { method: 'optical_system' }), 'other_method'],
      ['Nachwuchs auf der Matte', optisch(14, { method: 'contact_mat' }), 'other_method'],
      ['Verfahren nicht angegeben', matte(28, { method: null }), 'no_method'],
      ['Freizeitsport mit 14', person('football', 'recreational', 14, { method: 'optical_system' }), 'other_group'],
      ['Niveau nicht angegeben', person('football', null, 14, { method: 'optical_system' }), 'no_level'],
      ['Abweichung vermerkt', matte(28, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Alter', matte(null), 'no_age'],
      ['ohne Geschlecht', matte(28, { sex: null }), 'no_sex'],
    ])
  })
})

test.describe('Standweitsprung (MoMo, Handball-Nachwuchs)', () => {
  const SLJ = 'standing_broad_jump'
  const weite = (distanceM: number) => ({ distanceM })
  const band = { method: 'tape_measure', protocolVersion: '1.0' } as const
  const kind = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { ...band, ...over })
  const wen = (s: SubjectContext) => selectReferences(SLJ, weite(1.45), s).all.map((c) => c.ruleId).sort()

  test('Bevölkerung: Personenzahl je Lebensjahr nicht belegt, deshalb kein Vergleich', () => {
    expect(eintraege('slj-momo-')).toEqual([])
    for (const alter of [4, 10, 16]) expect(selectReferences(SLJ, weite(1.45), kind(alter)), String(alter)).toMatchObject({ all: [], primary: null, gap: 'sample_unproven' })
    expect([3, 17, 30].map((a) => selectReferences(SLJ, weite(1.45), kind(a)).gap)).toEqual(['no_reference', 'no_reference', 'no_reference'])
  })

  test('Handball und Fussball: nur Fussball vergleicht, Handball nennt das offene Alter', () => {
    const spieler = (alter: number, niveau: PerformanceLevel = 'competitive', sport = 'football') => person(sport, niveau, alter, band)
    const sel = selectReferences(SLJ, weite(1.45), spieler(12))
    expect(sel.all.map((c) => [c.ruleId, c.level])).toEqual([['slj-nowak-male-12', null]])
    expect([sel.primary, sel.percentile]).toEqual([null, null])
    // Die Quelle nennt für U11 bis U15 keinen Stichtag.
    for (const alter of [9, 10, 11, 12, 13, 14]) expect(selectReferences(SLJ, weite(1.45), spieler(alter, 'competitive', 'handball')), String(alter)).toMatchObject({ all: [], gap: 'age_open' })
    for (const s of [spieler(12, 'recreational', 'handball'), spieler(12, 'competitive', 'basketball'), spieler(12, 'recreational')]) expect(wen(s)).toEqual([])
  })

  test('Protokoll und fehlende Angaben', () => {
    const spieler = (alter: number | null, over: Partial<SubjectContext> = {}) => person('football', 'competitive', alter, { ...band, ...over })
    keinVergleich(SLJ, weite(1.45), [
      ['andere Fassung', spieler(12, { protocolVersion: '0.9' }), 'other_method'],
      ['Abweichung vermerkt', spieler(12, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Alter', spieler(null), 'no_age'],
      ['ohne Geschlecht', spieler(12, { sex: null }), 'no_sex'],
    ])
  })
})

// --- Gruppe C und Welle 2 --------------------------------------------------------

/** Kennungen der passenden Vergleiche, sonst der Grund. */
const befund = (slug: string, values: Record<string, number>, s: SubjectContext) => {
  const sel = selectReferences(slug, values, s)
  return sel.all.length ? sel.all.map((c) => c.ruleId).sort() : sel.gap
}
const frau: Partial<SubjectContext> = { sex: 'female' }

test.describe('Gruppe C: Kraft und Kraftausdauer', () => {
  test('Klimmzüge: nur Obergriff, 17 bis 21; unter den Stützstellen nur der Bereich', () => {
    const s = person(null, null, 19)
    const sel = selectReferences('pull_up_max_reps', { reps: 7, pullGrip: 1 }, s)
    expect([sel.all.map((c) => c.ruleId), sel.all[0].level, sel.primary, sel.gap]).toEqual([['klimmzug-aandstad-male-17-21'], null, null, 'orientation_only'])
    keinVergleich('pull_up_max_reps', { reps: 7 }, [
      ['Griff offen', s, 'no_variant'],
      ['Untergriff', s, 'other_variant', { pullGrip: 3 }],
      ['zu alt', person(null, null, 22), 'no_reference', { pullGrip: 1 }],
    ])
    // Frauen: die Quelle hat senkrechte Züge erst ab P90.
    expect(regel('klimmzug-aandstad-female-17-21').percentileAnchors).toEqual([90, 95])
    expect(selectReferences('pull_up_max_reps', { reps: 0, pullGrip: 1 }, person(null, null, 19, frau)).all[0].comparison.percentileRange).toEqual({ from: null, to: 90 })
  })

  test('Liegestütz: 40 Sekunden, gestreckt und auf den Knien getrennt', () => {
    const s = (alter: number, over = {}) => person(null, null, alter, over)
    expect(befund('modified_push_up_test', { reps: 12, pushUpForm: 1 }, s(35))).toEqual(['liege40-kjaer-male-30-39'])
    expect(befund('modified_push_up_test', { reps: 9, pushUpForm: 2 }, s(55, frau))).toEqual(['liege40-kjaer-knie-female-50-59'])
    keinVergleich('modified_push_up_test', { reps: 12 }, [
      ['ohne Zeitgrenze', s(35), 'other_variant', { pushUpForm: 3 }],
      ['Form offen', s(35), 'no_variant'],
    ])
    // Unter 120 Personen: der Abstand zum veröffentlichten Mittelwert, und er heisst Mittel, nicht Median.
    for (const [slug, id, wert, extra, person_] of [
      ['modified_push_up_test', 'liege40-kjaer-male-30-39', 14.3, { pushUpForm: 1 }, s(35)],
      ['vertical_jump_reach', 'reach-kjaer-male-30-39', 43.1, { takeOff: 1 }, s(35, { method: 'reach_height', protocolVersion: '1.0' })],
    ] as const) {
      const sel = selectReferences(slug, { [regel(id).metricKey]: wert, ...extra }, person_)
      const c = sel.all[0].comparison
      expect([c.entry.id, c.percentFromMean, c.percentFromMedian, c.orientationPercentile ?? c.percentile, c.percentileRange, sel.gap], id).toEqual([id, 0, null, null, null, 'mean_only'])
    }
    expect(selectReferences('modified_push_up_test', { reps: 12, pushUpForm: 1 }, s(62)).gap).toBe('small_sample')
    // Gruppen unter 30 Personen fehlen: Frauen gestreckt ab 50 Jahren.
    expect(selectReferences('modified_push_up_test', { reps: 9, pushUpForm: 1 }, s(55, frau)).all).toEqual([])
  })

  test('Griffkraft stehend mit gestrecktem Arm: Mittel beider Hände; gebeugt oder sitzend nie gegen diese Gruppe', () => {
    const s = person(null, null, 45)
    const werte = { gripKg: 50, grip_mean_kg: 48, posture: 3 }
    expect(befund('grip_strength', werte, s)).toEqual(['griff-genofit-male-40-49'])
    expect(befund('grip_strength', { ...werte, posture: 1 }, s)).toEqual(['grip-intl-male-45-49'])
    // Ellbogen gebeugt, die Haltung der Anleitung: keine Quelle hat so gemessen.
    expect(befund('grip_strength', { ...werte, posture: 2 }, s)).toBe('other_variant')
    // Nur eine Hand gemessen: es gibt kein Mittel und damit keinen Vergleich.
    expect(selectReferences('grip_strength', { gripKg: 50, posture: 3 }, s).all).toEqual([])
  })
})

test.describe('Gruppe C: Sprung und Wurf', () => {
  test('Sprungreichhöhe: aus dem Stand; Anlauf nie', () => {
    const s = person(null, null, 35, { method: 'reach_height', protocolVersion: '1.0' })
    expect(befund('vertical_jump_reach', { jumpHeightCm: 40, takeOff: 1 }, s)).toEqual(['reach-kjaer-male-30-39'])
    keinVergleich('vertical_jump_reach', { jumpHeightCm: 40 }, [
      ['Anlauf', s, 'other_variant', { takeOff: 2 }],
      // Männer 20–29: 24 Personen, nicht übernommen.
      ['unter 30', { ...s, ageYears: 25 }, 'no_reference', { takeOff: 1 }],
    ])
  })

  test('Squat Jump: nur Erwachsene, nur Orientierung; im Namen steht, dass die Altersspanne für alle Sportarten gilt', () => {
    const optisch = { method: 'optical_system', protocolVersion: '1.0' } as const
    for (const [sportart, niveau] of [['handball', 'elite'], ['football', 'competitive']] as const) {
      const bei = (alter: number) => selectReferences('squat_jump', { jumpHeightCm: 38.5, holdSeconds: 2 }, person(sportart, niveau, alter, optisch))
      for (const alter of [18, 24, 34]) {
        const sel = bei(alter)
        expect([sel.all.map((c) => c.ruleId), sel.primary, sel.gap], `${sportart} ${alter}`).toEqual([[`sj2-jimenez-${sportart}-male`], null, 'small_sample'])
        expect(sel.all[0].comparison.entry).toMatchObject({ orientationOnly: true, method: 'mean' })
        expect(sel.all[0].comparison.entry.cohortLabel.de).toContain('Spanne aller Sportarten')
      }
      for (const alter of [16, 17, 35]) expect(bei(alter).all, `${sportart} ${alter}`).toEqual([])
      expect(REFERENZBASIS.eintraege.find((e) => e.id === `sj2-jimenez-${sportart}-male`)!.alter).toMatchObject({ annahme: null, gesamtspanne: expect.stringContaining('aller Sportarten') })
    }
    expect(referenceAt('sj2-jimenez-handball-male', '2026-12-23T16:00', REFERENCES)).toMatchObject({ mean: 35, ageMin: 16 })
  })

  test('Medizinballwurf: 2 kg, Basketball 13 bis 15', () => {
    const s = (alter: number, sport = 'basketball') => person(sport, 'competitive', alter)
    expect(befund('seated_med_ball_throw', { distanceM: 4, ballKg: 2 }, s(14))).toEqual(['medball-ramos-male-14'])
    for (const [was, werte, wer] of [
      ['3 kg', { ballKg: 3 }, s(14)], ['Handball', { ballKg: 2 }, s(14, 'handball')], ['16 Jahre, 27 Personen', { ballKg: 2 }, s(16)],
    ] as const) expect(selectReferences('seated_med_ball_throw', { distanceM: 4, ...werte }, wer).all, was).toEqual([])
  })
})

test.describe('Gruppe C: Ausdauer und Zeiten', () => {
  test('1000 m: ohne Vergleich, weil die Rohzeiten der Quellen nicht prüfbar sind', () => {
    for (const alter of [14, 17, 18, 20]) {
      const sel = selectReferences('run_1000m', { durationSeconds: 240 }, person(null, null, alter))
      expect([sel.all, sel.gap], `${alter} Jahre`).toEqual([[], 'data_doubt'])
    }
  })

  test('Rudern: Zeit für Vereinsniveau, Leistung für Elite, nie gemischt', () => {
    const s = (alter: number, niveau: PerformanceLevel, over = {}) => person('rowing', niveau, alter, { method: 'ergometer_display', protocolVersion: '1.0', ...over })
    const werte = { durationSeconds: 450, avg_power_w: 246 }
    expect(regel('rudern-podstawski-male-15-16').mean).toBe(450.6)
    expect(befund('row_2000m', werte, s(16, 'competitive'))).toEqual(['rudern-podstawski-male-15-16'])
    expect(befund('row_2000m', werte, s(17, 'elite'))).toEqual(['rudern-suszter-male-16-18'])
    // Ab 19 nennt die Quelle keine obere Grenze.
    expect(selectReferences('row_2000m', werte, s(25, 'elite'))).toMatchObject({ all: [], gap: 'age_open' })
    expect(selectReferences('row_2000m', werte, s(25, 'elite', frau)).all).toEqual([])
    expect(selectReferences('row_2000m', werte, s(17, 'recreational')).all).toEqual([])
  })

  test('Beep-Test: Personenzahl je Lebensjahr nicht belegt, deshalb kein Vergleich', () => {
    const s = (alter: number) => person(null, null, alter, { method: 'audio_protocol', protocolVersion: '1.0' })
    expect(eintraege('beep-dafis-')).toEqual([])
    for (const alter of [10, 18]) expect(selectReferences('beep_test_20m', { level: 5 }, s(alter)), String(alter)).toMatchObject({ all: [], gap: 'sample_unproven' })
  })

  test('Schwimmen: gesperrt, bis die Rechte an den Ausgangsdaten geklärt sind; keine Werte im Paket', () => {
    const werte = { durationSeconds: 55, raceTime: 1, poolLengthM: 25 }
    const s = (sport: string, alter = 16) => person(sport, 'competitive', alter)
    for (const [slug, sport] of [
      ['swim_50m', 'freestyle'], ['swim_100m', 'freestyle'], ['swim_400m', 'freestyle'],
      ['swim_100m_backstroke', 'backstroke'], ['swim_100m_breaststroke', 'breaststroke'], ['swim_100m_butterfly', 'butterfly'],
    ] as const) {
      const wahl = selectReferences(slug, werte, s(sport))
      expect(wahl.all, slug).toEqual([])
      expect(wahl.gap, slug).toBe('license_pending')
    }
    // Solange die Sperre gilt, stehen die Zahlen in keiner ausgelieferten Datei.
    expect(REFERENZBASIS.eintraege.filter((e) => e.gruppe.id === 'schwimmen_kurzbahn')).toEqual([])
    expect(readFileSync(new URL('../src/data/referenceBase/forschung.generated.ts', import.meta.url), 'utf-8')).not.toContain('schwimmen_kurzbahn')
    expect(readFileSync(new URL('../scripts/buildReferenceBaseForschung.mjs', import.meta.url), 'utf-8')).toContain('const SCHWIMMEN_FREIGEGEBEN = false')
  })

  test('Wingate: 7,5 % Bremslast, Fussball; 21 Jahre fehlt in der Quelle', () => {
    const s = (alter: number, niveau: PerformanceLevel = 'competitive', sport = 'football') => person(sport, niveau, alter)
    const werte = { avgPowerW: 600, brakeLoad: 75 }
    expect([15, 20, 21, 22, 39, 40].map((a) => selectReferences('wingate_30s', werte, s(a)).all.map((c) => c.ruleId)[0] ?? null)).toEqual([
      'wingate-nikolaidis-male-15', 'wingate-nikolaidis-male-20', null, 'wingate-nikolaidis-male-ab22', 'wingate-nikolaidis-male-ab22', null,
    ])
    for (const [was, w, wer] of [['9 %', { ...werte, brakeLoad: 90 }, s(15)], ['Radsport', werte, s(15, 'competitive', 'road_cycling')], ['Freizeit', werte, s(25, 'recreational')]] as const) {
      expect(selectReferences('wingate_30s', w, wer).all, was).toEqual([])
    }
  })

  test('Fran und Grace: Personenzahl je Workout nicht belegt, deshalb kein Vergleich', () => {
    const s = person('functional_fitness', 'recreational', 25)
    for (const slug of ['fran', 'grace']) {
      expect(REFERENCES.filter((e) => e.testSlug === slug)).toEqual([])
      expect(selectReferences(slug, { durationSeconds: 300, workoutLoad: 1 }, s), slug).toMatchObject({ all: [], gap: 'sample_unproven' })
    }
  })
})

test.describe('Bewegungsdaten (docs/forschung/referenzdb/werte/bw-*)', () => {
  const matte = { method: 'contact_mat', protocolVersion: '1.0' } as const
  const erste = (slug: string, werte: Record<string, number>, s: SubjectContext) => selectReferences(slug, werte, s).all.find((c) => /valencia|taati|bjj-/.test(c.ruleId ?? ''))

  test('Sportstudierende Valencia: kein Vergleich, weil an der Datei Zweifel bestehen; 4 Sekunden bleiben eine eigene Ausführung', () => {
    for (const [slug, werte, id] of [
      ['countermovement_jump', { jumpHeightCm: 45 }, 'cmj-valencia-male-18-24'],
      ['squat_jump', { jumpHeightCm: 45, holdSeconds: 4 }, 'sj4-valencia-male-18-24'],
    ] as [string, Record<string, number>, string][]) {
      expect(erste(slug, werte, person(null, null, 20, matte)), slug).toBeUndefined()
      expect(REFERENCES.find((e) => e.id === id), slug).toBeUndefined()
      expect(WITHHELD_REFERENCES.find((w) => w.basisId === id)?.reason, slug).toBe('data_doubt')
    }
    // Rumpfhaltezeit derselben Datei: ein Abschnitt mit auffällig kurzen Zeiten, deshalb nicht übernommen (EINBAU.md).
    expect(REFERENCES.filter((e) => e.testSlug === 'trunk_extension_endurance')).toEqual([])
    expect(getTest('squat_jump')!.fields.find((f) => f.key === 'holdSeconds')).toMatchObject({ max: 4 })
  })

  test('T-Test Taekwondo: 33 Personen, von Hand gestoppt, weniger Zeit ist besser', () => {
    const hand = { method: 'hand_stopwatch', protocolVersion: '1.0' } as const
    const s = (alter: number, over: Partial<SubjectContext> = {}, sport = 'taekwondo', niveau: PerformanceLevel = 'competitive') => person(sport, niveau, alter, { ...hand, ...over })
    const id = 'ttest-taati-taekwondo-male'
    expect([17, 18, 35, 36].map((a) => erste('t_test_agility', { durationSeconds: 11 }, s(a))?.ruleId ?? null)).toEqual([null, id, id, null])
    expect(erste('t_test_agility', { durationSeconds: 11 }, s(20))!.comparison).toMatchObject({ smallSample: { kind: 'median', value: 11.32 } })
    expect(regel(id).direction).toBe('lower_is_better')
    for (const [was, wer] of [
      ['Lichtschranke', s(20, { method: 'light_gate' })], ['Judo', s(20, {}, 'judo')], ['Frauen', s(20, { sex: 'female' })],
      ['Freizeit', s(20, {}, 'taekwondo', 'recreational')], ['Trainiert, ein Jahr', s(20, {}, 'taekwondo', 'trained')], ['Elite', s(20, {}, 'taekwondo', 'elite')],
      ['ohne Protokollfassung', s(20, { protocolVersion: null })],
    ] as const) expect(erste('t_test_agility', { durationSeconds: 11 }, wer), was).toBeUndefined()
    for (const niveau of ['advanced', 'competitive'] as const) expect(erste('t_test_agility', { durationSeconds: 11 }, s(20, {}, 'taekwondo', niveau))?.ruleId, niveau).toBe(id)
  })

  test('Jiu-Jitsu Polen: 44 Personen, nur Orientierung; Griffkraft und Halten bleiben ohne Vergleich', () => {
    for (const [slug, werte, id, mittel, method] of [
      ['standing_broad_jump', { distanceM: 2.4 }, 'bjj-sprung-male', 2.294, 'tape_measure'],
      ['bench_press_1rm', { one_rm_kg: 100, weightKg: 100, reps: 1 }, 'bjj-bank-male', 88.5, 'direct_1rm'],
    ] as [string, Record<string, number>, string, number, SubjectContext['method']][]) {
      const s = (alter: number, sport = 'bjj', niveau: PerformanceLevel = 'competitive', over: Partial<SubjectContext> = {}) => person(sport, niveau, alter, { method, protocolVersion: '1.0', ...over })
      expect([20, 21, 31, 32].map((a) => erste(slug, werte, s(a))?.ruleId ?? null), slug).toEqual([null, id, id, null])
      for (const niveau of ['competitive', 'elite'] as const) expect(erste(slug, werte, s(25, 'bjj', niveau))?.ruleId, `${slug} ${niveau}`).toBe(id)
      const c = erste(slug, werte, s(25))!.comparison
      expect(c.smallSample, slug).toEqual({ kind: 'mean', value: mittel })
      expect([c.percentFromMean ?? null, c.band, c.percentile ?? null], slug).toEqual([null, null, null])
      for (const [was, wer] of [['Judo', s(25, 'judo')], ['Freizeit', s(25, 'bjj', 'recreational')], ['Frauen', s(25, 'bjj', 'competitive', { sex: 'female' })]] as const) {
        expect(erste(slug, werte, wer), `${slug} ${was}`).toBeUndefined()
      }
    }
    expect(erste('bench_press_1rm', { one_rm_kg: 100, weightKg: 90, reps: 4 }, person('bjj', 'competitive', 25, { method: 'estimated_e1rm', protocolVersion: '1.0' }))).toBeUndefined()
    expect(erste('bench_press_1rm', { one_rm_kg: 100, weightKg: 95, reps: 2 }, person('bjj', 'competitive', 25, { method: 'direct_1rm', protocolVersion: '1.0' }))).toBeUndefined()
    // Die Quelle zählt nach Ellbogenbeugung, die App mit dem Kinn über der Griffhöhe: kein Vergleich, früher Eingeordnetes bleibt nachrechenbar.
    expect(selectReferences('judogi_chin_up_reps', { reps: 15 }, person('bjj', 'competitive', 25, { protocolVersion: '1.0' }))).toMatchObject({ all: [], gap: 'comparison_locked' })
    expect(referenceAt('bjj-judogi-male', '2026-12-23T07:45', REFERENCES)?.mean).toBe(13.7)
    for (const slug of ['grip_strength', 'judogi_chin_up_hold', 'judogi_chin_up_reps']) expect(REFERENCES.filter((e) => e.testSlug === slug && e.disciplineIds?.includes('bjj')), slug).toEqual([])
  })

  test('Beobachtungswerte und die Boxjugend aus Mexiko sind nicht angebunden', () => {
    const studien = REFERENCES.map((e) => e.source.study).join('\n')
    for (const datei of ['bw-y-balance-kader', 'bw-schulter-kadetten', 'bw-schulter-tennis-jugend', 'bw-boxen-jugend-mexiko']) {
      const doi = /10\.\d{4,}\/[^\s".,]+(?:\.[^\s".,]+)*/.exec(lies(`referenzdb/werte/${datei}.json`))![0]
      expect(studien, datei).not.toContain(doi)
    }
  })
})

// --- In der Oberfläche ---------------------------------------------------------

/** Ein eingerichteter Gast mit einem gespeicherten Ergebnis, dessen Seite offen ist. */
async function zeigeErgebnis(page: Page, profil: Record<string, unknown>, r: { slug: string; werte: Record<string, number>; alter: number; verfahren?: string; metrics?: Record<string, number>; score?: number; gewicht?: number }) {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  await page.evaluate(({ profil, r }) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, profil)
    store.athletes[0].results = [{
      id: 'r1', testSlug: r.slug, performedAt: '2026-06-01T09:00:00.000Z', values: r.werte, metrics: r.metrics ?? {}, score: r.score ?? Object.values(r.werte)[0],
      protocol: { version: '1.0', method: r.verfahren ?? null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      bodyWeightKg: r.gewicht ?? 80, ageYears: r.alter, sex: profil.sex, assessmentId: null, attempts: [], attemptSelection: null, photo: null, createdAt: '2026-06-01T09:00:00.000Z',
    }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { profil, r })
  await page.goto('/ergebnis/r1?ansicht=vergleich', { waitUntil: 'domcontentloaded' })
}

test('Ergebnis Liegestütz: Abstand zum Mittel, Quelle, Lizenz, Hinweis, Personenzahl und Prüfstand stehen beim Vergleich', async ({ page }) => {
  await zeigeErgebnis(page, { sex: 'male', birthDate: '1991-01-01' }, { slug: 'modified_push_up_test', werte: { reps: 20, pushUpForm: 1 }, alter: 35 })
  await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', 'liege40-kjaer-male-30-39')
  await expect(page.getByTestId('result-comparison')).toContainText('Mittel')
  await expect(page.getByTestId('result-comparison')).not.toContainText(/Perzentil \d|\bP(25|50|75)\b|Median/)
  await page.getByTestId('result-sources').first().locator('summary').click()
  await expect(page.getByTestId('result-sources').first()).toContainText('CC BY 4.0')
  await expect(page.getByTestId('result-sources').first()).toContainText('nur der Abstand zum Mittel')
  await expect(page.getByTestId('read-by-ai').first()).toContainText('noch nicht von einer Fachperson geprüft')
})

test('Ergebnis Liegestütz, 42 Personen: sichtbar als kleine Stichprobe, ohne Abstand, Rang und Stufe', async ({ page }) => {
  await zeigeErgebnis(page, { sex: 'male', birthDate: '1964-01-01' }, { slug: 'modified_push_up_test', werte: { reps: 20, pushUpForm: 1 }, alter: 62 })
  const vergleich = page.getByTestId('result-comparison')
  await expect(vergleich).toHaveAttribute('data-rule', 'liege40-kjaer-male-60-64')
  await expect(vergleich).toContainText(/kleine Stichprobe/i)
  await expect(vergleich).toContainText('42')
  await expect(vergleich).not.toContainText(/Perzentil \d|Stufe:|\+\d+ ?%/)
})

test.describe('Feste Messvarianten', () => {
  type Fall = {
    id: string; slug: string; werte: Record<string, number>; s: SubjectContext
    /** Mittel oder Median der Gruppe und die Kennzeichnung der Grösse. */
    mitte: number; klein: boolean
    /** Eingaben oder Personen, für die genau dieser Vergleich nicht gelten darf. */
    nicht: [string, Record<string, number | undefined>, Partial<SubjectContext>?][]
  }
  const sport = (id: string, niveau: PerformanceLevel | null, alter: number, over: Partial<SubjectContext> = {}) => person(id, niveau, alter, over)
  const haupt = (id: string | null, niveau: PerformanceLevel | null) => ({ disciplineIds: id ? [id] : [], mainSport: { disciplineId: id, performanceLevel: niveau, position: '', weightClass: '' } })
  const FAELLE: Fall[] = [
    {
      id: 'bronco-weakley-male-front-row', slug: 'bronco_shuttle_1200m', werte: { durationSeconds: 335, broncoForm: 1, rugbyPosition: 1 }, s: sport('rugby', 'elite', 25), mitte: 335, klein: false,
      nicht: [['andere Ausführung', { broncoForm: 2 }], ['Ausführung fehlt', { broncoForm: undefined }], ['andere Position', { rugbyPosition: 5 }], ['Position fehlt', { rugbyPosition: undefined }],
        ['17 Jahre', {}, { ageYears: 17 }], ['36 Jahre', {}, { ageYears: 36 }], ['Frau', {}, { sex: 'female' }], ['Vereinsniveau', {}, haupt('rugby', 'competitive')], ['Fussball', {}, haupt('football', 'elite')]],
    },
    {
      id: 'bronco-weakley-female-back-row', slug: 'bronco_shuttle_1200m', werte: { durationSeconds: 371, broncoForm: 1, rugbyPosition: 3 }, s: sport('rugby', 'elite', 25, { sex: 'female' }), mitte: 371, klein: true,
      nicht: [['erste Reihe: keine Gruppe', { rugbyPosition: 1 }], ['Mann', {}, { sex: 'male' }]],
    },
    {
      id: 'shuttle55-quebec-male-10', slug: 'shuttle_5x5m', werte: { durationSeconds: 11, lineRule: 3 }, s: person(null, null, 10), mitte: 10.8, klein: false,
      nicht: [['Halle nicht bestätigt', { lineRule: 1 }], ['nur berühren', { lineRule: 2 }], ['Regel fehlt', { lineRule: undefined }], ['11 Jahre', {}, { ageYears: 11 }], ['Mädchen', {}, { sex: 'female' }]],
    },
    {
      id: 'klimmzugband-nnyfs-female-12-15', slug: 'inverted_row_max_reps', werte: { reps: 5, rowForm: 2 }, s: person(null, null, 14, { sex: 'female' }), mitte: 3.7, klein: false,
      nicht: [['hüfthohe Stange', { rowForm: 1 }], ['Ausführung fehlt', { rowForm: undefined }], ['11 Jahre', {}, { ageYears: 11 }], ['16 Jahre', {}, { ageYears: 16 }], ['Junge', {}, { sex: 'male' }]],
    },
    {
      id: 'klimmzug1rm-polizei-male-gesamt', slug: 'weighted_pull_up_1rm', werte: { total_load_kg: 125, total_load_bw: 1.4, reps: 1, pullGrip: 1 }, s: sport('special_forces', null, 35), mitte: 121.43, klein: true,
      nicht: [['2 Wiederholungen', { reps: 2 }], ['anderer Griff', { pullGrip: 2 }], ['Griff fehlt', { pullGrip: undefined }], ['andere Sportart', {}, haupt('judo', null)], ['Frau', {}, { sex: 'female' }], ['20 Jahre', {}, { ageYears: 20 }], ['51 Jahre', {}, { ageYears: 51 }]],
    },
    {
      id: 'laktat4-schwesig-male', slug: 'lactate_step_test', werte: { thresholdSpeed: 15, lactateForm: 1 }, s: sport('football', 'competitive', 25), mitte: 15, klein: false,
      nicht: [['Dmax-Protokoll', { lactateForm: 2 }], ['anderes Protokoll', { lactateForm: 3 }], ['Protokoll fehlt', { lactateForm: undefined }], ['Freizeit', {}, haupt('football', 'recreational')], ['Laufen', {}, haupt('marathon', 'competitive')], ['Frau', {}, { sex: 'female' }]],
    },
    {
      id: 'laktat-dmax-ji-female', slug: 'lactate_step_test', werte: { thresholdSpeed: 11, lactateForm: 2 }, s: sport('triathlon', 'elite', 16, { sex: 'female' }), mitte: 11.5, klein: false,
      nicht: [['4-mmol-Protokoll', { lactateForm: 1 }], ['Freizeit', {}, haupt('triathlon', 'recreational')], ['Niveau fehlt', {}, haupt('triathlon', null)], ['12 Jahre', {}, { ageYears: 12 }], ['19 Jahre', {}, { ageYears: 19 }]],
    },
    {
      id: 'fv-ergometer-fussball-male', slug: 'fv_profile_ergometer', werte: { pmaxW: 1200, fvForm: 1 }, s: sport('football', 'competitive', 25), mitte: 1129, klein: false,
      nicht: [['anderes Protokoll', { fvForm: 2 }], ['Protokoll fehlt', { fvForm: undefined }], ['Elite', {}, haupt('football', 'elite')], ['Frau', {}, { sex: 'female' }]],
    },
    {
      id: 'fv-ergometer-marathon-female', slug: 'fv_profile_ergometer', werte: { pmaxW: 500, fvForm: 1 }, s: sport('marathon', 'recreational', 40, { sex: 'female' }), mitte: 507, klein: true,
      nicht: [['Mann', {}, { sex: 'male' }], ['59 Jahre', {}, { ageYears: 59 }], ['Vereinsniveau', {}, haupt('marathon', 'competitive')]],
    },
    {
      id: 'lauf24-singapur-male', slug: 'run_1_5_mile', werte: { durationSeconds: 650, runDistance: 2 }, s: person(null, null, 20), mitte: 643, klein: false,
      nicht: [['1,5 Meilen', { runDistance: 1 }], ['Strecke fehlt', { runDistance: undefined }], ['17 Jahre', {}, { ageYears: 17 }], ['25 Jahre', {}, { ageYears: 25 }], ['Frau', {}, { sex: 'female' }]],
    },
    {
      id: 'shuttle5105-volleyball-female', slug: 'shuttle_5_10_5', werte: { durationSeconds: 5.8, startForm: 2 }, s: person('volleyball', null, 15, { sex: 'female', method: 'light_gate' }), mitte: 5.96, klein: false,
      nicht: [['andere Ausführung', { startForm: 1 }], ['Start fehlt', { startForm: undefined }], ['Handzeit', {}, { method: 'hand_stopwatch' }], ['Verfahren fehlt', {}, { method: null }], ['11 Jahre', {}, { ageYears: 11 }], ['21 Jahre', {}, { ageYears: 21 }], ['Mann', {}, { sex: 'male' }]],
    },
  ]

  for (const f of FAELLE) {
    test(`${f.id}: passt nur bei genau dieser Messung und trägt keine Note`, () => {
      const treffer = (werte: Record<string, number | undefined>, s: SubjectContext) =>
        selectReferences(f.slug, Object.fromEntries(Object.entries(werte).filter(([, v]) => v != null)) as Record<string, number>, s)
      const sel = treffer(f.werte, f.s)
      if (alterAngenommen(REFERENZBASIS.eintraege.find((x) => x.id === f.id)!)) {
        // Die Quelle nennt eine Altersgrenze nicht: Grund statt Vergleich, die alte Fassung bleibt nachrechenbar.
        expect([sel.all, sel.gap, REFERENCES.some((x) => x.id === f.id)]).toEqual([[], 'age_open', false])
        expect(referenceAt(f.id, '2026-12-23T16:00', REFERENCES)?.testSlug).toBe(f.slug)
        return
      }
      const c = sel.all.find((x) => x.ruleId === f.id)?.comparison
      expect(c, 'die passende Messung bekommt den Vergleich').toBeTruthy()
      expect([sel.primary, c!.percentile, c!.band]).toEqual([null, null, null])
      const e = regel(f.id)
      expect(e.mean ?? e.values![Math.floor(e.values!.length / 2)]).toBe(f.mitte)
      expect(c!.smallSample != null, 'Kennzeichnung der kleinen Gruppe').toBe(f.klein)
      if (f.klein) expect([c!.orientationPercentile ?? null, c!.percentileRange ?? null]).toEqual([null, null])
      for (const [was, werte, over] of f.nicht) {
        expect(treffer({ ...f.werte, ...werte }, { ...f.s, ...over }).all.map((x) => x.ruleId), was).not.toContain(f.id)
      }
    })
  }

  test('Eingetragene Zahlen, die der Angabe widersprechen: Hinweis statt Vergleich, Speichern bleibt möglich', () => {
    const carry = (over: object) => entryConflict('farmers_carry', { durationSeconds: 28, loadKg: 18, distanceM: 91, carryForm: 1, ...over })
    expect([carry({}), carry({ loadKg: 36 }), carry({ loadKg: 35 }), carry({ loadKg: 17.5, distanceM: null })]).toEqual([null, null, null, null])
    expect([carry({ loadKg: 20 }), carry({ loadKg: 27 }), carry({ distanceM: 88 }), carry({ distanceM: 95 })]).toEqual(Array(4).fill('carryMismatch'))
    expect(carry({ loadKg: 60, carryForm: 2 })).toBeNull()
    // 5 bis 60 cm: Flugzeit durch Kontaktzeit wird immer erkannt, Höhe durch Kontaktzeit nie.
    for (let cm = 5; cm <= 60; cm += 5) {
      const jump = (rsi: number) => entryConflict('multiple_jump_test', { meanJumpHeightCm: cm, meanContactTimeMs: 200, rsi })
      expect(jump(cm / 100 / 0.2), `${cm} cm`).toBeNull()
      expect(jump(Math.sqrt((8 * cm) / 100 / 9.81) / 0.2), `${cm} cm`).toBe('rsiMismatch')
    }
    // Aus den fünf besten Sprüngen gemittelt liegt der Index etwas über dem Quotienten der Mittel aller zehn.
    const beste = (rsi: number) => entryConflict('multiple_jump_test', { meanJumpHeightCm: 24, meanContactTimeMs: 200, rsi })
    expect([beste(1.5), beste(1.6), beste(1.7), beste(1.05), beste(1)]).toEqual([null, null, 'rsiMismatch', null, 'rsiMismatch'])
    const issues = validateTestInput(getTest('farmers_carry')!, { durationSeconds: 28, loadKg: 10, distanceM: 20, carryForm: 1 }, { bodyWeightKg: 80 })
    expect(issues.map((i) => [i.field, i.severity, i.messageKey])).toEqual([['loadKg', 'warning', 'validation.carryMismatch']])
    expect(hasErrors(issues)).toBe(false)
  })

  test('Zeiten: weniger ist besser, die Reihe läuft von langsam nach schnell', () => {
    // Die Bronco-Gruppen stehen nur noch im Archiv: jede mit mindestens 30 Personen, bei Frauen nur die dritte Reihe.
    const bronco = REFERENZBASIS.eintraege.flatMap((e) => (e.id.startsWith('bronco-') ? (referenceAt(e.id, '2026-12-23T16:00', REFERENCES) ?? []) : []))
    expect(bronco.length).toBe(7)
    for (const e of bronco) {
      const w = e.values!
      expect(w.every((x, i) => i === 0 || x < w[i - 1]), e.id).toBe(true)
      expect(e.source.n!, e.id).toBeGreaterThanOrEqual(30)
    }
    expect(bronco.filter((e) => e.sex === 'female').map((e) => e.id)).toEqual(['bronco-weakley-female-back-row'])
    for (const slug of ['bronco_shuttle_1200m', 'shuttle_5x5m', 'farmers_carry']) expect(getTest(slug)!.direction, slug).toBe('lower_is_better')
  })

  test('Alte Messungen ohne Angabe bekommen keinen geratenen Vergleich', () => {
    for (const f of FAELLE) {
      const varianten = getTest(f.slug)!.fields.filter((x) => x.type === 'choice').map((x) => x.key)
      expect(varianten.length, f.slug).toBeGreaterThan(0)
      const ohne = Object.fromEntries(Object.entries(f.werte).filter(([k]) => !varianten.includes(k)))
      expect(selectReferences(f.slug, ohne, f.s).all.map((x) => x.ruleId), f.id).not.toContain(f.id)
    }
  })
})

// Der Ablauf der Quelle weicht ab (docs/forschung/orientierung/gegenpruefung.md); bis zur Entscheidung des Betreibers kein Fremdvergleich.
test('Unterarmstütz, 10RM, 10/5-Sprungtest und Farmer’s Carry: kein Fremdvergleich, der Grund steht da, die alte Fassung bleibt nachrechenbar', () => {
  const faelle: [string, string, Record<string, number>, SubjectContext][] = [
    ['plank-capl-male-10', 'plank_hold', { durationSeconds: 60, stopRule: 2 }, person(null, null, 10)],
    ['bank10rm-piper-male-bis150lb', 'strength_10rm', { squat10RmKg: 80, press10RmKg: 55, total10RmKg: 135, pressExercise: 1 }, person(null, null, 20, { bodyWeightKg: 65 })],
    ['sprung105-freizeit-male', 'multiple_jump_test', { meanJumpHeightCm: 30, meanContactTimeMs: 200, rsi: 1.3, jumpForm: 2 }, person(null, null, 30, { method: 'optical_system' })],
    ['carry-lockie-male', 'farmers_carry', { durationSeconds: 28, loadKg: 36, carryForm: 1 }, person('firefighter', null, 25)],
    ['carry-lockie-female', 'farmers_carry', { durationSeconds: 33, loadKg: 36, carryForm: 1 }, person('firefighter', null, 25, { sex: 'female' })],
  ]
  for (const [id, slug, werte, s] of faelle) {
    const sel = selectReferences(slug, werte, s)
    expect([sel.all, sel.gap], slug).toEqual([[], ({ farmers_carry: 'comparison_locked', multiple_jump_test: 'age_open' } as Record<string, string>)[slug] ?? 'other_variant'])
    expect(REFERENCES.some((e) => e.id === id), id).toBe(false)
    expect(referenceAt(id, '2026-12-22T23:30', REFERENCES)?.testSlug, id).toBe(slug)
  }
})

// Entscheidung 25 des Betreibers: dieselben Quellen, als eigene Variante mit ihrem Ablauf.
test('Zusatzvarianten: Vergleich nur mit dem Ablauf der Quelle, nie eine Stufe', () => {
  const faelle: [string, string, Record<string, number>, SubjectContext][] = [
    ['plank-formfehler-male-10', 'plank_hold', { durationSeconds: 60, stopRule: 4 }, person(null, null, 10)],
    ['plank-band-erwachsene', 'plank_hold', { durationSeconds: 150, stopRule: 3 }, person(null, null, 30)],
    ['bank10rm-gefuehrt-male-bis150lb', 'strength_10rm', { squat10RmKg: 80, press10RmKg: 55, total10RmKg: 135, pressExercise: 3 }, person(null, null, 20, { bodyWeightKg: 65 })],
    ['front10rm-gefuehrt-male-bis150lb', 'strength_10rm', { squat10RmKg: 80, press10RmKg: 40, total10RmKg: 120, pressExercise: 4 }, person(null, null, 20, { bodyWeightKg: 65 })],
  ]
  for (const [id, slug, werte, s] of faelle) {
    const sel = selectReferences(slug, werte, s)
    expect(sel.all.map((x) => x.ruleId), id).toEqual([id])
    const [key, form] = Object.entries(werte).find(([k]) => ['stopRule', 'pressExercise'].includes(k))!
    expect(selectReferences(slug, { ...werte, [key]: form === 4 ? 3 : 1 }, s).all.map((x) => x.ruleId), `${id}, andere Variante`).not.toContain(id)
    expect(selectReferences(slug, { ...werte, [key]: undefined as unknown as number }, s).all, `${id}, ohne Angabe`).toEqual([])
  }
  // 10/5-Sprungtest: Die Quelle nennt keine obere Altersgrenze.
  expect(selectReferences('multiple_jump_test', { rsi: 1.3, meanJumpHeightCm: 30, meanContactTimeMs: 200, jumpForm: 3 }, person(null, null, 30, { method: 'optical_system' }))).toMatchObject({ all: [], gap: 'age_open' })
  // Zu kleine Gewichtsklassen: kein Vergleich.
  expect(selectReferences('strength_10rm', { press10RmKg: 90, pressExercise: 3 }, person(null, null, 20, { bodyWeightKg: 130 })).all).toEqual([])
  expect(selectReferences('strength_10rm', { press10RmKg: 40, pressExercise: 4 }, person(null, null, 20, { bodyWeightKg: 55 })).all).toEqual([])
})

test('Cooper-Test: Mittel aus Korea, Median und gezählte Anteile aus Finnland, nur zur Orientierung', () => {
  const ids = (alter: number, sex: 'male' | 'female') => selectReferences('cooper_12min', { distanceM: 2500 }, person(null, null, alter, { sex })).all.map((x) => x.ruleId).sort()
  expect(ids(20, 'male')).toEqual(['cooper-finnland-2011-male', 'cooper-finnland-male'])
  expect(ids(24, 'male')).toEqual(['cooper-finnland-male', 'cooper-korea-male'])
  expect(ids(40, 'female')).toEqual(['cooper-korea-female'])
  expect(ids(60, 'male')).toEqual([])
  // Gezeigt wird der erste: die grössere Gruppe mit der engeren Altersspanne, sobald sie das Alter enthält.
  const erster = (alter: number) => selectReferences('cooper_12min', { distanceM: 2500 }, person(null, null, alter)).all[0]?.ruleId
  expect([18, 21, 22].map(erster)).toEqual(['cooper-finnland-2011-male', 'cooper-finnland-2011-male', 'cooper-finnland-male'])
})

/** Bereich, wie er am Ergebnis steht, und ob daneben ein Viertel oder ein errechneter Rang steht. */
const platz = (slug: string, werte: Record<string, number>, id: string) => {
  const c = selectReferences(slug, werte, person(null, null, 20)).all.find((x) => x.ruleId === id)!.comparison
  return [rankShort(c), shownRank(c).quarters.length, c.percentile]
}

test('Cooper-Test Finnland 2011: nur die gezählten Grenzen, dazwischen kein Rang', () => {
  const id = 'cooper-finnland-2011-male'
  expect(platz('cooper_12min', { distanceM: 2000 }, id)).toEqual(['<P21', 0, null])
  expect(platz('cooper_12min', { distanceM: 2300 }, id)).toEqual(['P21–P80', 0, null])
  expect(platz('cooper_12min', { distanceM: 2750 }, id)).toEqual(['P21–P80', 0, null])
  // P97 stünde jenseits von P95 und bleibt nach der Gruppengrössenregel weg.
  expect(platz('cooper_12min', { distanceM: 3200 }, id)).toEqual(['>P80', 0, null])
})

test('Kein Vergleich mit einer angenommenen Altersgrenze; der Grund steht in der Auswahl', () => {
  const basis = new Map(REFERENZBASIS.eintraege.map((e) => [e.id, e]))
  const offen = REFERENZBASIS.eintraege.filter(alterAngenommen)
  expect(offen.length).toBeGreaterThan(20)
  for (const e of offen) expect(REFERENCES.some((x) => x.id === e.id), e.id).toBe(false)
  // Was sichtbar ist, nennt keine von KYDON gesetzte Grenze, auch nicht im Hinweis am Vergleich.
  for (const e of REFERENCES) {
    expect(basis.get(e.id!)?.alter.annahme ?? '', e.id).not.toMatch(/Annahme|gesetzt/)
    expect(e.protocolNote?.de ?? '', e.id).not.toMatch(/Annahme von KYDON/)
  }
  expect(selectReferences('run_1_5_mile', { durationSeconds: 650, runDistance: 2 }, person(null, null, 20))).toMatchObject({ all: [], gap: 'age_open' })
})

test('2,4 km: Pace und Laufmodell rechnen mit 2400 m, ohne Angabe weiter mit 2414 m', () => {
  const pace = (werte: Record<string, number>) => deriveMetrics(getTest('run_1_5_mile')!, { durationSeconds: 600, ...werte }, { bodyWeightKg: 70, ageYears: 20, sex: 'male' }).avg_pace_s_per_km
  expect(pace({ runDistance: 2 })).toBeCloseTo(250, 1)
  for (const werte of [{}, { runDistance: 1 }] as Record<string, number>[]) expect(pace(werte)).toBeCloseTo(600 / 2.414, 1)
  const strecke = (werte: Record<string, number>) => timeTrialOf({ testSlug: 'run_1_5_mile', performedAt: '2026-01-01T00:00:00.000Z', values: { durationSeconds: 600, ...werte } })?.distanceM
  expect([strecke({ runDistance: 2 }), strecke({ runDistance: 1 }), strecke({})]).toEqual([2400, 2414, 2414])
})

test('Ergebnis 10RM: kein Vergleich mit anderen, dafür der Grund', async ({ page }) => {
  await zeigeErgebnis(page, { sex: 'male', birthDate: '2006-01-01' }, { slug: 'strength_10rm', werte: { squat10RmKg: 80, press10RmKg: 55, pressExercise: 1 }, metrics: { total10RmKg: 135 }, score: 135, alter: 20, gewicht: 65 })
  await expect(page.getByText(/gelten für eine andere Ausführung des Tests/).first()).toBeVisible()
  await expect(page.locator('[data-rule^="bank10rm"]')).toHaveCount(0)
})

test('Ergebnis Standweitsprung, Jiu-Jitsu: eigener Wert und Mittel der Gruppe stehen in derselben Einheit', async ({ page }) => {
  await zeigeErgebnis(page, { sex: 'male', birthDate: '2001-01-01', disciplineId: 'bjj', performanceLevel: 'competitive' }, { slug: 'standing_broad_jump', werte: { distanceM: 2.6 }, alter: 25, verfahren: 'tape_measure' })
  await expect(page.getByTestId('result-comparison')).toHaveAttribute('data-rule', 'bjj-sprung-male')
  await page.getByTestId('result-sources').first().locator('summary').click()
  await expect(page.getByTestId('result-sources').first()).toContainText('260')
  await expect(page.getByTestId('result-sources').first()).toContainText(/Mittel\s*229\scm/)
})

test('Ergebnis: was die Quelle nicht nennt und KYDON gesetzt hat, steht sichtbar am Vergleich', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await zeigeErgebnis(page, { sex: 'male', birthDate: '2001-01-01', disciplineId: 'bjj', performanceLevel: 'competitive' }, { slug: 'bench_press_1rm', werte: { loadKg: 100, reps: 1 }, metrics: { one_rm_kg: 100 }, score: 100, alter: 25, verfahren: 'direct_1rm' })
  const karte = page.locator('[data-rule="bjj-bank-male"]').first()
  await expect(karte).toBeVisible()
  // Ohne etwas aufzuklappen.
  await expect(page.getByTestId('protocol-deviation').filter({ visible: true }).first()).toContainText('KYDON nimmt an, dass der Ablauf sonst dem der App entspricht')
  await expect(page.getByTestId('level-assigned').filter({ visible: true }).first()).toContainText('KYDON hat ihre Gruppe «Wettkampf / Elite» zugeordnet')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('Reihenfolge: bei den Kraftübungen steht die eigene Gewichtsklasse vor der Relativkraft', () => {
  // Kleine Klassen (30 bis 49 Personen): Der belegte Bereich der Relativkraft über alle Klassen rückt nicht davor.
  const klassen = REFERENCES.filter((e) => ['bench_press_1rm', 'back_squat_1rm', 'deadlift_1rm'].includes(e.testSlug)
    && e.metricKey === 'one_rm_kg' && e.requires?.bodyWeightKg && (e.persons ?? e.source.n ?? 0) < 50)
  expect(klassen.length).toBeGreaterThan(5)
  for (const e of klassen) {
    const { bodyWeightKg: kg, values, methods, protocolVersions } = e.requires!
    const gewicht = kg!.upTo ?? kg!.above! + 1
    for (const relativ of [0.4, 0.8, 1.7]) {
      const erster = selectReferences(e.testSlug, { ...values, one_rm_kg: gewicht * relativ, relative_strength_bw: relativ },
        person('powerlifting', null, e.ageMin!, { sex: e.sex as 'male', bodyWeightKg: gewicht, method: methods?.[0] ?? null, protocolVersion: protocolVersions?.[0] ?? null })).all[0]
      expect(erster.ruleId, `${e.id} × ${relativ}`).toBe(e.id)
    }
  }
})

test('Handball: Altersklassen ohne Stichtag in der Quelle vergleichen nicht (B1)', () => {
  // Im Bestand stehen sie, in den Vergleichen nicht.
  expect(REFERENZBASIS.eintraege.filter((e) => e.id.startsWith('slj-krichen-'))).toHaveLength(6)
  expect(eintraege('slj-krichen-')).toEqual([])
  expect(selectReferences('standing_broad_jump', { distanceM: 1.4 }, person('handball', 'competitive', 11, { method: 'tape_measure', protocolVersion: '1.0' })).gap).toBe('age_open')
})

test('Altersgrenze ohne gedruckte Zahl: nur diese fünf Einträge dürfen ohne Annahme vergleichen (N2)', () => {
  // Wer einen Eintrag hinzufügt, braucht vorher das Urteil, dass die Grenze zwingend folgt.
  const mit = (feld: 'abgeleitet' | 'gesamtspanne') => REFERENZBASIS.eintraege.filter((e) => e.alter[feld] != null).map((e) => e.id).sort()
  expect(mit('abgeleitet')).toEqual(['cooper-finnland-2011-male', 'vo2max-hunt3-female-70plus', 'vo2max-hunt3-male-70plus'])
  expect(mit('gesamtspanne')).toEqual(['sj2-jimenez-football-male', 'sj2-jimenez-handball-male'])
})

test('5-10-5: Das mittlere Alter der Gruppe steht im sichtbaren Namen (B2)', () => {
  const e = REFERENCES.find((x) => x.id === 'shuttle5105-volleyball-female')!
  expect(e.cohortLabel.de).toContain('im Mittel 15 Jahre')
  expect(e.protocolNote?.de).toContain('Nur einzelne waren unter 13 oder volljährig.')
  expect([e.ageMin, e.ageMax]).toEqual([12, 20])
})

test('10RM geführt: Der Hinweis nennt die Kniebeuge, die die App zusätzlich verlangt (B3)', () => {
  const own = REFERENCES.filter((x) => /^(bank|front)10rm-gefuehrt/.test(x.id ?? ''))
  expect(own.length).toBeGreaterThan(0)
  for (const e of own) {
    expect(e.protocolNote?.de, e.id).toContain('ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab')
    expect(e.protocolNote?.de, e.id).not.toContain('frischer')
  }
})

test('CSV: Vergleich, Art und Quelle wie am Ergebnis, ohne Rang, wo der Bildschirm keinen zeigt (VG-2)', () => {
  const zeile = (slug: string, values: Record<string, number>, metrics: Record<string, number>, alter: number, verfahren: string | null, profil: object = {}) => {
    const data = emptyData().athletes[0]
    data.profile = { ...data.profile, sex: 'male', birthDate: `${2026 - alter}-01-01`, ...profil }
    const test = getTest(slug)!
    data.results = [{
      id: 'x', testSlug: slug, performedAt: '2026-06-01T10:00:00.000Z', values, metrics, score: { ...values, ...metrics }[test.primaryMetric] ?? 1, bodyWeightKg: 80, ageYears: alter, sex: 'male', assessmentId: null,
      attempts: [], attemptSelection: null, protocol: { version: '1.0', method: verfahren, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: '2026-06-01T10:00:00.000Z',
    }] as never
    const [kopf, z] = resultsToCsv({ ...data, branding: emptyData().branding } as never, 'de').split('\r\n')
    const felder = [...z.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, ''))
    return Object.fromEntries(kopf.split(',').map((k, i) => [k, felder[i]]))
  }
  const griff = zeile('grip_strength', { gripKg: 50, posture: 1 }, {}, 34, 'hydraulic_dynamometer')
  expect(griff.reference_rule_id).not.toBe('')
  expect(griff.reference_group).not.toBe('')
  expect(griff).toMatchObject({ percentile: '', percentile_kind: 'orientation modelled' })
  expect(griff.reference_source).toContain('10.')
  // Belegte Marken: der Bereich, wie er am Ergebnis steht.
  expect(zeile('cooper_12min', { distanceM: 2500 }, {}, 20, null)).toMatchObject({ reference_rule_id: 'cooper-finnland-2011-male', percentile: 'P21–P80', percentile_kind: 'orientation' })
  // Kleine Gruppe, nur ein Mittelwert: kein Rang.
  const bank = zeile('bench_press_1rm', { loadKg: 100, reps: 1 }, { one_rm_kg: 100 }, 25, 'direct_1rm', { disciplineId: 'bjj', performanceLevel: 'competitive' })
  expect(bank).toMatchObject({ reference_rule_id: 'bjj-bank-male', percentile: '', percentile_kind: 'orientation group_mean' })
  // Ohne Vergleich bleiben alle Spalten leer.
  expect(zeile('farmers_carry', { durationSeconds: 30 }, {}, 30, null)).toMatchObject({ percentile: '', percentile_kind: '', reference_group: '', reference_rule_id: '', reference_version: '', reference_source: '' })
})

test('Anleitung: Bei Tests mit eigenem Ablauf je Variante steht, dass dieser gilt (B4)', async ({ page }) => {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  const schritte = JSON.parse(readFileSync(new URL('../src/i18n/de.extra.json', import.meta.url), 'utf-8')).variantSteps
  // Alle Varianten mit eigenem Ablauf, nicht nur die drei gemeldeten.
  const mitAblauf = TEST_CATALOG.filter((t) => t.fields.some((f) => f.choices?.some((c) => schritte[f.key]?.[c])))
  expect(mitAblauf.map((t) => t.slug).sort()).toEqual(['multiple_jump_test', 'plank_hold', 'run_1_5_mile', 'shuttle_5_10_5', 'shuttle_5x5m', 'strength_10rm'])
  for (const { slug } of mitAblauf) {
    await page.goto(`/tests/${slug}`)
    await expect(page.getByTestId('procedure-variant-rule').first(), slug).toHaveText(/gilt deren Ablauf/)
  }
  await page.goto('/tests/grip_strength')
  await expect(page.getByTestId('procedure-house-rule').first()).toBeAttached()
  await expect(page.getByTestId('procedure-variant-rule')).toHaveCount(0)
})

test('Wingate, Erwachsene: 22 bis 39 Jahre stehen in der Quelle, der Vergleich ist frei', () => {
  const alter = REFERENZBASIS.eintraege.find((e) => e.id === 'wingate-nikolaidis-male-ab22')!.alter
  expect(alter).toMatchObject({ min: 22, max: 39, annahme: null })
  expect(alter.angabeQuelle).toContain('22–39 years old')
  const bei = (a: number, niveau: PerformanceLevel | null = 'competitive') => selectReferences('wingate_30s', { avgPowerW: 600, brakeLoad: 75 }, person('football', niveau, a))
  for (const a of [22, 30, 39]) {
    expect(bei(a).all.map((c) => c.ruleId), String(a)).toEqual(['wingate-nikolaidis-male-ab22'])
    expect(bei(a).primary, String(a)).toBeNull()
  }
  for (const a of [21, 40]) expect(bei(a).all, String(a)).toEqual([])
  expect(bei(30, null).all).toEqual([])
})

test('N1: Der Vorrangsatz der Variante steht offen vor der Kurzanleitung, auch auf der Durchführungsseite', async ({ page }) => {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  for (const slug of ['shuttle_5x5m', 'multiple_jump_test', 'plank_hold', 'run_1_5_mile', 'shuttle_5_10_5', 'strength_10rm']) for (const pfad of [`/tests/${slug}`, `/tests/${slug}/details`]) {
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    const satz = page.getByTestId('preparation-variant-rule')
    await expect(satz, pfad).toBeVisible()
    await expect(satz, pfad).toContainText('vor dem Messen')
    const feld = (await page.locator('[data-field=instructions] dd').innerText()).trim()
    expect(feld.startsWith((await satz.innerText()).trim()), pfad).toBe(true)
  }
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-field=instructions]')).toBeVisible()
  await expect(page.getByTestId('preparation-variant-rule')).toHaveCount(0)
})
