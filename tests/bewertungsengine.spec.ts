import { expect, test } from '@playwright/test'
import { directionOf } from '../src/data/metricDirection'
import { compareToEntry, compareToReferences, REFERENCES, withheldFor, WITHHELD_REFERENCES, type ReferenceEntry } from '../src/data/references'
import { P_ANCHORS, ruleIdOf } from '../src/data/referenceModel'
import { ARCHIVED_REFERENCES, referenceAt } from '../src/data/referencesArchive'
import { WITHDRAWN_REFERENCES } from '../src/data/referencesWithdrawn'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { BINDUNG } from '../src/data/referencesBase'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { lookupPercentile } from '../src/domain/benchmark'
import { revisedVersionOf } from '../src/domain/protocolRevision'
import { rateResult } from '../src/domain/rating'
import { cites } from '../src/domain/referenceClass'
import { metricKeysFor, RATING_LEVELS, RATING_THRESHOLDS, ratingFromPercentile, referenceStampOf, selectForResult, selectReferences, type RatingContext, type RatingGap, type Selection, type SubjectContext } from '../src/domain/referenceSelection'
import { formerRatingOf, referenceStampStatus, ruleById } from '../src/domain/referenceHistory'
import { targetForNextLevel } from '../src/domain/targetValue'
import { describeTest } from '../src/domain/testModel'
import type { StoredResult } from '../src/lib/store/localStore'
import { PERFORMANCE_LEVELS, type Sex } from '../src/types/domain'
import { mitSjftKlassen, mitStufe, withReference } from './referenceFixture'

/**
 * Systematische Prüfung der Bewertungsengine (`npm run check:engine`).
 *
 * Reine Fachlogik, ohne Browser und ohne Server. Geprüft werden Eigenschaften
 * über ALLE Tests des Katalogs und ALLE Referenzeinträge; Profile und Werte
 * werden aus dem Bestand erzeugt (Altersgrenzen, Stützstellen, Bandgrenzen,
 * knapp daneben, Null, fehlende Angaben). Ein neuer Eintrag ist damit ohne
 * Änderung an dieser Datei erfasst. Eine neue Methode oder ein neues verlangtes
 * Merkmal lässt den ersten Fall scheitern, bis es hier eine Regel hat.
 *
 * `passt` beschreibt die Gruppenzugehörigkeit bewusst ein zweites Mal statt
 * `exclusionOf` zu benutzen — sonst prüfte sich die Auswahl selbst.
 *
 * Merkmale, die derzeit kein Eintrag verlangt (Niveau, Messverfahren …), und
 * unbenutzte Methoden prüfen erfundene Einträge (`referenceFixture.ts`).
 */

// --- Unabhängige Beschreibung -------------------------------------------------

const BEKANNTE_METHODEN = ['mean_sd', 'percentiles', 'bands', 'anchor', 'median', 'mean']
const BEKANNTE_MERKMALE = ['performanceLevels', 'event', 'position', 'weightClass', 'bodyWeightKg', 'methods', 'protocolVersions', 'values']

const text = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, ' ')
const klasse = (s: string | null | undefined) => text(s).replace(/kg$/, '').replace(/\s/g, '')

/** Gehört die Person mit dieser Messung zur Gruppe des Eintrags? */
function passt(e: ReferenceEntry, s: SubjectContext, values: Record<string, number> = {}): boolean {
  if (e.disciplineIds && !e.disciplineIds.some((d) => s.disciplineIds.includes(d))) return false
  if (e.sex !== 'all' && e.sex !== s.sex) return false
  if (s.ageYears == null) {
    if (e.ageMin > 0 || e.ageMax < 120) return false
  } else if (s.ageYears < e.ageMin || s.ageYears > e.ageMax) return false
  // Abbruch oder Abweichung sperrt jede Norm.
  if (s.protocolDeviated) return false
  const r = e.requires
  if (!r) return true
  const haupt = s.mainSport
  const eigen = !e.disciplineIds || e.disciplineIds.includes(haupt?.disciplineId ?? '')
  if (r.protocolVersions && !r.protocolVersions.includes(s.protocolVersion ?? '')) return false
  if (Object.entries(r.values ?? {}).some(([k, soll]) => values[k] !== soll)) return false
  if (r.methods && !(r.methods as string[]).includes(s.method ?? '')) return false
  if (r.performanceLevels && !(eigen && haupt?.performanceLevel && r.performanceLevels.includes(haupt.performanceLevel))) return false
  for (const verlangt of [r.event, r.position]) {
    if (verlangt && !(eigen && text(haupt?.position) === text(verlangt))) return false
  }
  if (r.weightClass && !(eigen && klasse(haupt?.weightClass) === klasse(r.weightClass))) return false
  if (r.bodyWeightKg) {
    const kg = s.bodyWeightKg
    if (kg == null || !(kg > r.bodyWeightKg.above) || !(r.bodyWeightKg.upTo == null || kg <= r.bodyWeightKg.upTo)) return false
  }
  return true
}

/** Dieselben Rohdaten (OpenPowerlifting) zählen einmal: Gewichtsklasse vor allen Klassen. */
function ohneDoppelteDaten(eintraege: ReferenceEntry[]): ReferenceEntry[] {
  const gleich = eintraege.filter((e) => /^opl-/.test(e.id ?? ''))
  const bester = gleich.find((e) => e.requires?.bodyWeightKg) ?? gleich[0]
  return eintraege.filter((e) => e === bester || !gleich.includes(e))
}

/** Die Regel des Betreibers, hier ein zweites Mal und unabhängig vom Produktcode: welche Perzentile eine Gruppe tragen darf. */
const personen = (e: ReferenceEntry) => e.persons ?? e.source.n ?? 0
function erlaubtePerzentile(e: ReferenceEntry): number[] {
  const n = personen(e)
  return (e.percentileAnchors ?? [...P_ANCHORS]).filter((p) =>
    n >= 400 ? p >= 5 && p <= 95 : n >= 200 ? p >= 10 && p <= 90 : n >= 120 ? [25, 50, 75].includes(p) : false)
}

// --- Erzeuger -----------------------------------------------------------------

/** Ein Profil, das alles erfüllt, was der Eintrag verlangt. */
function profilFuer(e: ReferenceEntry): SubjectContext {
  const sport = e.disciplineIds?.[0] ?? null
  const r = e.requires
  return {
    sex: e.sex === 'all' ? 'male' : e.sex,
    ageYears: Math.floor((e.ageMin + Math.min(e.ageMax, 120)) / 2),
    disciplineIds: sport ? [sport] : [],
    mainSport: {
      disciplineId: sport,
      performanceLevel: r?.performanceLevels?.[0] ?? null,
      position: r?.position ?? r?.event ?? '',
      weightClass: r?.weightClass ?? '',
    },
    method: r?.methods?.[0] ?? null,
    protocolVersion: r?.protocolVersions?.[0] ?? null,
    bodyWeightKg: r?.bodyWeightKg ? (r.bodyWeightKg.upTo ?? r.bodyWeightKg.above + 1) : null,
  }
}

/** Die Messung in der Kennzahl des Eintrags, samt den Eingaben, die er verlangt. */
const messung = (e: ReferenceEntry, wert: number): Record<string, number> => ({ ...e.requires?.values, [e.metricKey]: wert })

const testsVon = (e: ReferenceEntry) =>
  e.testSlug === '*'
    ? TEST_CATALOG.filter((t) => metricKeysFor(t).includes(e.metricKey)).map((t) => t.slug)
    : [e.testSlug]

const richtungVon = (e: ReferenceEntry) => e.direction ?? directionOf(e.testSlug, e.metricKey)

/** Die Grenzwerte eines Eintrags selbst. */
function marken(e: ReferenceEntry): number[] {
  return [
    ...(e.values ?? []),
    ...(e.bands ?? []).flatMap((b) => (b.upTo == null ? [] : [b.upTo])),
    ...(e.method === 'mean' ? [e.mean!] : []),
    ...(e.method !== 'mean' && e.mean != null && e.sd ? [-4, -2, -1, 0, 1, 2, 4].map((z) => e.mean! + z * e.sd!) : []),
    ...[e.anchor, e.median].filter((x): x is number => x != null),
  ]
}

/** Ein Wert aus der Mitte des Eintrags: möglich zu messen, auch wo die Randmarke unter der Feldgrenze liegt (P5 ab 100 Jahren). */
const mittlerer = (e: ReferenceEntry) => marken(e)[Math.floor(marken(e).length / 2)]

/** Grenzen, knapp daneben, Null, negativ, riesig — aufsteigend. */
function proben(eintraege: ReferenceEntry[]): number[] {
  const werte = new Set([0, -1, 1, 1e9])
  for (const e of eintraege) {
    const schritt = e.bandRounding ?? e.valueFloor ?? 0.5
    for (const m of marken(e)) for (const d of [0, 1e-6, -1e-6, schritt * 0.4, -schritt * 0.4, schritt, -schritt]) werte.add(m + d)
  }
  return [...werte].sort((a, b) => a - b)
}

/** Von der schwächsten zur besten Leistung. */
const nachLeistung = (e: ReferenceEntry, werte: number[]) => (richtungVon(e) === 'lower_is_better' ? [...werte].reverse() : werte)

const stufenrang = (level: string | null) => (level == null ? null : RATING_LEVELS.indexOf(level as never))

/** Fällt von den vorhandenen Werten einer Reihe einer unter seinen Vorgänger? */
function faellt(reihe: (number | null | undefined)[]): boolean {
  const zahlen = reihe.filter((x): x is number => x != null)
  return zahlen.some((x, i) => i > 0 && x < zahlen[i - 1] - 1e-9)
}

/** Sammelt Verstösse — ein `expect` je Kombination wäre viel zu langsam. */
function sammler() {
  const gefunden = new Set<string>()
  return {
    pruefe(ok: boolean, meldung: () => string) {
      if (!ok && gefunden.size < 25) gefunden.add(meldung())
    },
    fertig: () => expect([...gefunden]).toEqual([]),
  }
}

const profilText = (slug: string, s: SubjectContext) => `${slug} ${s.sex}/${s.ageYears}/${s.disciplineIds.join('+') || '-'}`

/** Was für JEDE Auswahl gilt. */
function pruefeAuswahl(
  p: ReturnType<typeof sammler>['pruefe'],
  slug: string,
  values: Record<string, number>,
  s: SubjectContext,
  sel: Selection,
) {
  const wo = () => profilText(slug, s)
  const keys = metricKeysFor(getTest(slug)!).filter((k) => Number.isFinite(values[k]))
  const passend = keys.flatMap((k) => REFERENCES.filter((e) => e.metricKey === k && (e.testSlug === '*' || e.testSlug === slug) && passt(e, s, values)))
  const erwartet = ohneDoppelteDaten(passend).map((e) => `${e.metricKey} ${ruleIdOf(e)}`)
  const bekommen = sel.all.map((c) => `${c.metricKey} ${c.ruleId}`)
  p(bekommen.length === erwartet.length && erwartet.every((x) => bekommen.includes(x)), () => `${wo()}: Gruppen ${JSON.stringify(bekommen)} statt ${JSON.stringify(erwartet)}`)

  const gruppen = sel.all.map((c) => `${c.metricKey} ${c.comparison.entry.cohortLabel.de}`)
  p(new Set(gruppen).size === gruppen.length, () => `${wo()}: dieselbe Gruppe doppelt ${JSON.stringify(gruppen)}`)

  for (const c of sel.all) {
    const e = c.comparison.entry
    const { percentile, orientationPercentile } = c.comparison
    for (const x of [percentile, orientationPercentile]) {
      p(x == null || (x >= 0 && x <= 100), () => `${wo()} ${c.ruleId}: Perzentil ${x}`)
    }
    if (e.orientationOnly) p(percentile == null && c.level == null && c.comparison.band == null, () => `${wo()} ${c.ruleId}: Orientierung trägt eine Einordnung`)
    if (e.method === 'anchor' || e.method === 'median' || e.method === 'mean') p(percentile == null && c.level == null, () => `${wo()} ${c.ruleId}: ${e.method} mit Stufe`)
    if (percentile != null) p(c.level === ratingFromPercentile(percentile), () => `${wo()} ${c.ruleId}: Stufe ${c.level} zu P${percentile}`)
    else p(c.level == null, () => `${wo()} ${c.ruleId}: Stufe ohne Perzentil`)
  }

  // Ein Band der Quelle führt, trägt aber keine Stufe: dann steht genau dieser Grund da.
  const nurBand = sel.primary != null && sel.primary.comparison.percentile == null
  p(nurBand ? sel.gap === 'source_band' : (sel.primary == null) === (sel.gap != null), () => `${wo()}: primary ${sel.primary?.ruleId} und Grund ${sel.gap}`)
  if (sel.primary) p((sel.primary.level == null) === nurBand, () => `${wo()}: führender Vergleich ohne Stufe`)
  p(sel.percentile == null || (sel.percentile === sel.primary && sel.primary.comparison.percentile != null), () => `${wo()}: Perzentil aus nachrangiger Gruppe`)
  const grund = sel.all[0]?.comparison.entry
  if (grund && !sel.primary) {
    p((sel.gap === 'small_sample') === (personen(grund) < 50), () => `${wo()}: ${sel.gap} bei ${personen(grund)} Personen`)
    p((sel.gap === 'field_only') === (!!grund.fieldRanking && personen(grund) >= 50), () => `${wo()}: ${sel.gap} im Wettkampffeld`)
  }
  // Der Grund nennt, was die Quelle wirklich hergibt.
  const zumGrund = { anchor_only: 'anchor', median_only: 'median', mean_only: 'mean', above_range: 'percentiles', below_range: 'percentiles', range_only: 'percentiles' }
  if (sel.gap && sel.gap in zumGrund) {
    const { method } = sel.all[0].comparison.entry
    p(method === zumGrund[sel.gap as keyof typeof zumGrund], () => `${wo()}: ${sel.gap} bei ${method}`)
  }
  if (!keys.length) p(sel.gap === 'no_value' && sel.all.length === 0, () => `${wo()}: ohne Wert ${sel.gap}`)
}

const ergebnis = (slug: string, metrics: Record<string, number>, over: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: 'p', testSlug: slug, performedAt: '2021-06-15T12:00:00.000Z', values: {}, metrics, score: Object.values(metrics)[0] ?? null,
    protocol: { version: revisedVersionOf(slug), invalidAttempts: [] },
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: '2021-06-15T12:00:00.000Z', ...over,
  }) as StoredResult

/** Die Protokollangabe am Ergebnis, die zum Profil gehört. */
const protokoll = (slug: string, s: SubjectContext) =>
  ({ version: s.protocolVersion ?? revisedVersionOf(slug), method: s.method ?? undefined, invalidAttempts: [] }) as unknown as StoredResult['protocol']

const LUECKE: Record<string, RatingGap> = { protocol: 'comparison_locked', license: 'license_pending', review: 'reference_withdrawn', data_doubt: 'data_doubt', age: 'age_open', sample: 'sample_unproven' }

// --- Bestand ------------------------------------------------------------------

test('Bestand: jeder Eintrag ist in sich stimmig und erreichbar', () => {
  const { pruefe, fertig } = sammler()
  expect(TEST_CATALOG.length).toBeGreaterThanOrEqual(160)
  const sportarten = new Set(DISCIPLINES.map((d) => d.id))
  const kennungen = REFERENCES.map(ruleIdOf)
  pruefe(new Set(kennungen).size === kennungen.length, () => 'Regelkennungen doppelt')

  for (const e of REFERENCES) {
    const id = ruleIdOf(e)
    pruefe(BEKANNTE_METHODEN.includes(e.method), () => `${id}: unbekannte Methode ${e.method} — Prüfung ergänzen`)
    for (const k of Object.keys(e.requires ?? {})) pruefe(BEKANNTE_MERKMALE.includes(k), () => `${id}: unbekanntes Merkmal ${k} — Prüfung ergänzen`)
    pruefe(e.ageMin >= 0 && e.ageMin <= e.ageMax && e.ageMax <= 120, () => `${id}: Alter ${e.ageMin}–${e.ageMax}`)
    for (const d of e.disciplineIds ?? []) pruefe(sportarten.has(d), () => `${id}: unbekannte Sportart ${d}`)
    pruefe(testsVon(e).length > 0, () => `${id}: kein Test führt ${e.metricKey}`)
    for (const slug of testsVon(e)) {
      const t = getTest(slug)
      pruefe(!!t && metricKeysFor(t).includes(e.metricKey), () => `${id}: ${slug}/${e.metricKey} wird nie gesucht`)
      pruefe(!e.direction || e.direction === directionOf(slug, e.metricKey), () => `${id}: Richtung widerspricht ${slug}`)
      pruefe(!!describeTest(slug)?.references.includes(e), () => `${id}: fehlt an der Testseite ${slug}`)
    }
    // Regel des Betreibers: unter 30 oder unbelegt kein Fremdvergleich, und nie ein aus Mittel und Streuung gerechnetes Perzentil.
    pruefe(personen(e) >= 30, () => `${id}: ${personen(e)} Personen`)
    pruefe(e.method !== 'mean_sd', () => `${id}: Perzentil aus Mittelwert und Streuung`)
    pruefe(!e.id?.startsWith('kdk-'), () => `${id}: van den Hoek zählt Wettkampfeinträge`)
    if (e.method === 'percentiles') {
      const punkte = e.percentileAnchors ?? [...P_ANCHORS]
      const werte = e.values ?? []
      pruefe(werte.length === punkte.length && werte.length >= 1, () => `${id}: Werte und Stützstellen passen nicht`)
      pruefe(punkte.every((x, i) => x > 0 && x < 100 && (i === 0 || x > punkte[i - 1])), () => `${id}: Stützstellen nicht aufsteigend`)
      const gerichtet = richtungVon(e) === 'lower_is_better' ? werte.map((w) => -w) : werte
      pruefe(!faellt(gerichtet), () => `${id}: Werte laufen gegen die Richtung`)
    }
    if (e.method === 'bands') {
      const grenzen = (e.bands ?? []).map((b) => b.upTo)
      pruefe(grenzen.length >= 2 && grenzen.at(-1) === null, () => `${id}: letztes Band nicht offen`)
      pruefe(grenzen.slice(0, -1).every((g, i) => g != null && (i === 0 || g > grenzen[i - 1]!)), () => `${id}: Bandgrenzen nicht aufsteigend`)
    }
    if (e.method === 'mean_sd') pruefe(Number.isFinite(e.mean) && (e.sd ?? 0) > 0, () => `${id}: Mittelwert/SD fehlt`)
    if (e.method === 'anchor') pruefe((e.anchor ?? 0) > 0, () => `${id}: Bezugswert fehlt`)
    if (e.method === 'median') pruefe((e.median ?? 0) > 0, () => `${id}: Median fehlt`)
    if (e.method === 'mean') pruefe((e.mean ?? 0) > 0, () => `${id}: Mittelwert fehlt`)
    for (const k of Object.keys(e.requires?.values ?? {})) {
      for (const slug of testsVon(e)) pruefe(getTest(slug)!.fields.some((f) => f.key === k), () => `${id}: ${slug} erfasst ${k} nicht`)
    }
  }
  for (const w of WITHHELD_REFERENCES) {
    for (const k of w.metricKeys) {
      const t = getTest(w.testSlug)
      pruefe(!!t && metricKeysFor(t).includes(k), () => `gesperrt ${w.basisId}: ${w.testSlug}/${k} wird nie gesucht`)
    }
  }
  fertig()
})

// --- Alle Tests × Profile × Werte ---------------------------------------------

test('alle Tests: nie eine Norm ausserhalb ihrer Gruppe, sonst ein Grund', () => {
  const { pruefe, fertig } = sammler()
  const gruppen = [...REFERENCES, ...WITHHELD_REFERENCES]
  const alter: (number | null)[] = [...new Set([null, 0, 25, 120, ...gruppen.flatMap((e) => [e.ageMin - 1, e.ageMin, e.ageMax, e.ageMax + 1])])]
    .filter((a) => a == null || (a >= 0 && a <= 120))
  const genannt = [...new Set(gruppen.flatMap((e) => e.disciplineIds ?? []))]
  const fremd = DISCIPLINES.find((d) => !genannt.includes(d.id))!.id
  const sportlisten = [[], [fremd], ...genannt.map((d) => [d]), ...genannt.map((d) => [fremd, d])]
  const geschlechter: (Sex | null)[] = ['male', 'female', 'other', null]
  const werteJe = new Map<string, number[]>()
  const werte = (key: string) => {
    let w = werteJe.get(key)
    if (!w) werteJe.set(key, (w = proben(REFERENCES.filter((e) => e.metricKey === key))))
    return w
  }

  let i = 0
  for (const t of TEST_CATALOG) {
    const keys = metricKeysFor(t)
    for (const sex of geschlechter) {
      for (const ageYears of alter) {
        for (const disciplineIds of sportlisten) {
          i++
          // Jede siebte Person ohne Messwert; sonst wandern die Grenzwerte durch.
          const values: Record<string, number> = i % 7 === 0 ? {} : Object.fromEntries(keys.map((k) => [k, werte(k)[i % werte(k).length]]))
          const s: SubjectContext = { sex, ageYears, disciplineIds }
          pruefeAuswahl(pruefe, t.slug, values, s, selectReferences(t.slug, values, s))
        }
      }
    }
  }
  fertig()
})

test('jeder Eintrag: Gruppenmitglied bekommt ihn, ohne Merkmal gibt es den Grund', () => {
  const { pruefe, fertig } = sammler()
  for (const e of REFERENCES) {
    for (const slug of testsVon(e)) {
      const s = profilFuer(e)
      const values = messung(e, marken(e)[0])
      const id = ruleIdOf(e)
      const sel = selectReferences(slug, values, s)
      pruefe(sel.all.some((c) => c.ruleId === id), () => `${id}: passendes Profil bekommt den Eintrag nicht`)
      pruefeAuswahl(pruefe, slug, values, s, sel)

      const ohne: [string, SubjectContext, RatingGap][] = []
      // «Divers» ist eine Angabe: ein eigener Grund, nie «Geschlecht fehlt».
      if (e.sex !== 'all') for (const sex of [null, 'other'] as const) ohne.push([`Geschlecht ${sex}`, { ...s, sex }, sex ? 'sex_other' : 'no_sex'])
      if (e.ageMin > 0 || e.ageMax < 120) ohne.push(['Alter', { ...s, ageYears: null }, 'no_age'])
      if (e.disciplineIds) ohne.push(['Sportart', { ...s, disciplineIds: [] }, 'no_reference'])
      for (const [was, person, grund] of ohne) {
        const r = selectReferences(slug, values, person)
        pruefe(!r.all.some((c) => c.ruleId === id), () => `${id}: gilt ohne ${was}`)
        pruefeAuswahl(pruefe, slug, values, person, r)
        if (r.all.length) continue
        const gesperrt = withheldFor(slug, e.metricKey, person.sex, person.ageYears, person.disciplineIds[0] ?? null)
        // Fehlt nur eine Angabe zur Person, wird sie genannt; eine gesperrte Norm hilft da nicht weiter.
        const erlaubt = [gesperrt && grund === 'no_reference' ? LUECKE[gesperrt.reason] : grund]
        pruefe(erlaubt.includes(r.gap!), () => `${id}: ohne ${was} Grund ${r.gap} statt ${erlaubt}`)
      }
    }
  }
  fertig()
})

// --- Werte: Stützstellen, Monotonie, Grenzen -----------------------------------

test('jeder Eintrag: Eintragswerte ergeben genau ihr Perzentil, daneben nie extrapoliert', () => {
  const { pruefe, fertig } = sammler()
  for (const e of REFERENCES) {
    const id = ruleIdOf(e)
    const richtung = directionOf(e.testSlug, e.metricKey)
    const von = (value: number) => {
      const c = compareToEntry(e, value, richtung)
      return { ...c, p: e.orientationOnly ? (c.orientationPercentile ?? null) : c.percentile }
    }
    if (e.method === 'percentiles') {
      const punkte = erlaubtePerzentile(e)
      const alle = e.percentileAnchors ?? [...P_ANCHORS]
      const werte = punkte.map((p) => e.values![alle.indexOf(p)])
      const n = personen(e)
      if (n < 120 || (n < 200 && punkte.length < 3)) {
        const mitte = e.values![alle.indexOf(50)]
        for (const x of [...e.values!, 0, 1e9]) {
          const c = compareToEntry(e, x, richtung)
          const rang = [c.percentile, c.orientationPercentile, c.percentileRange, c.band].every((y) => y == null)
          pruefe(rang, () => `${id}: ${n} Personen, trotzdem ein Rang bei ${x}`)
          pruefe(n >= 50 || (c.smallSample?.value === mitte && c.percentFromMedian == null), () => `${id}: kleine Stichprobe zeigt mehr als den Median`)
        }
        // Mit bekanntem Intervall steht darin kein Abstand, knapp daneben schon.
        const ci = e.medianCi
        if (n >= 50) pruefe(ci ? von(mitte).nearCenter === true && von(mitte).percentFromMedian == null : von(mitte).percentFromMedian === 0, () => `${id}: Median ≠ 0 %`)
        if (n >= 50 && ci) for (const [x, drin] of [[ci[0], true], [ci[1], true], [ci[0] - 0.001, false], [ci[1] + 0.001, false]] as const) pruefe((von(x).percentFromMedian == null) === drin, () => `${id}: Rand des Intervalls bei ${x}`)
        continue
      }
      if (n < 200) {
        // Nur das Viertel, kein Rang darin.
        const steigend = richtung !== 'lower_is_better'
        const soll = (x: number) => werte.filter((w) => (steigend ? x >= w : x <= w)).length
        for (const x of [...werte, ...werte.map((w) => w + 0.01), ...werte.map((w) => w - 0.01), 0, 1e9]) {
          const { p, percentileRange: b } = von(x)
          const v = soll(x) + 1
          pruefe(p == null, () => `${id}: ${n} Personen, trotzdem P${p}`)
          pruefe(JSON.stringify(b) === JSON.stringify({ from: v === 1 ? null : (v - 1) * 25, to: v === 4 ? null : v * 25 }), () => `${id}: ${x} nennt ${JSON.stringify(b)} statt Viertel ${v}`)
        }
        continue
      }
      for (const w of werte) {
        // Gleiche Werte an mehreren Stützstellen: die höchste zählt.
        const soll = Math.max(...punkte.filter((_, i) => werte[i] === w))
        const p = (eintrag: typeof e) => {
          const c = compareToEntry(eintrag, w, richtung)
          return e.orientationOnly ? c.orientationPercentile : c.percentile
        }
        pruefe(Math.abs((p({ ...e, valueFloor: undefined }) ?? NaN) - soll) < 1e-9, () => `${id}: ${w} ergibt P${p({ ...e, valueFloor: undefined })} statt P${soll}`)
        // Abgerundet auf ganze Stufen (Quelle mit geglätteten Zwischenwerten): nie besser als die Quelle.
        pruefe(e.valueFloor && w % e.valueFloor !== 0 ? (p(e) ?? 0) <= soll : p(e) === p({ ...e, valueFloor: undefined }), () => `${id}: ${w} abgerundet ergibt P${p(e)}, Quelle P${soll}`)
      }
      const [min, max] = [Math.min(...werte), Math.max(...werte)]
      for (const x of [min - 1e-6, max + 1e-6, 0, -1, 1e9]) {
        if (x >= min && x <= max) continue
        const { p, percentileRange: bereich } = von(x)
        // Eine Stufe tiefer als das Raster der Quelle ist noch derselbe Wert.
        if (e.valueFloor && Math.floor(x) <= max && Math.floor(x) >= min) continue
        pruefe(p == null, () => `${id}: ${x} ausserhalb ${min}–${max} ergibt P${p}`)
        const besser = x > max === (richtung !== 'lower_is_better')
        const rand = besser ? { from: punkte.at(-1), to: null } : { from: null, to: punkte[0] }
        pruefe(JSON.stringify(bereich) === JSON.stringify(rand), () => `${id}: ${x} nennt Bereich ${JSON.stringify(bereich)} statt ${JSON.stringify(rand)}`)
      }
      for (const x of proben([e])) {
        const gewertet = e.valueFloor ? Math.floor(x / e.valueFloor + 1e-9) * e.valueFloor : x
        if (gewertet < min || x > max || von(x).p != null) continue
        // Nur eine gesperrte Stützstelle darf eine Lücke lassen, und dann steht der Bereich da.
        const { from, to } = von(x).percentileRange ?? {}
        pruefe(from != null && to != null && !!e.withheldAnchors?.some((p) => p > from && p < to), () => `${id}: Lücke bei ${x}`)
      }
    }
    if (e.method === 'mean_sd') {
      for (const [z, soll] of [[-1, 15.87], [0, 50], [1, 84.13]]) {
        const w = e.mean! + (richtung === 'lower_is_better' ? -z : z) * e.sd!
        pruefe(Math.abs(von(w).p! - soll) < 0.01, () => `${id}: ${z} SD ergibt P${von(w).p}`)
      }
      for (const x of [0, -1, 1e9]) pruefe(von(x).p! >= 1 && von(x).p! <= 99, () => `${id}: Modellperzentil ${von(x).p}`)
    }
    if (e.method === 'bands') {
      const raster = e.bandRounding ?? 1e-6
      e.bands!.forEach((b, i) => {
        if (b.upTo == null) return
        pruefe(von(b.upTo).band === b, () => `${id}: Obergrenze ${b.upTo} gehört nicht zu ihrem Band`)
        pruefe(von(b.upTo + raster * 0.4).band === b, () => `${id}: ${b.upTo} + 0,4 Raster wird nicht gerundet`)
        pruefe(von(b.upTo + raster).band === e.bands![i + 1], () => `${id}: ${b.upTo} + 1 Raster bleibt im Band`)
      })
    }
    if (e.method === 'anchor') pruefe(Math.abs(von(e.anchor!).percentOfAnchor! - 100) < 1e-9, () => `${id}: Anker ≠ 100 %`)
    if ((e.method === 'median' || e.method === 'mean') && personen(e) < 50) {
      const c = compareToEntry(e, 1, richtung)
      pruefe(c.smallSample?.value === (e.median ?? e.mean) && c.percentFromMean == null && c.percentFromMedian == null, () => `${id}: kleine Stichprobe zeigt mehr als den Mittelpunkt`)
      continue
    }
    if (e.method === 'median') pruefe(von(e.median!).percentFromMedian === 0, () => `${id}: Median ≠ 0 %`)
    if (e.method === 'mean') pruefe(von(e.mean!).percentFromMean === 0, () => `${id}: Mittelwert ≠ 0 %`)
  }
  fertig()
})

test('jeder Eintrag: bessere Leistung nie schlechter eingeordnet', () => {
  const { pruefe, fertig } = sammler()
  for (const e of REFERENCES) {
    const id = ruleIdOf(e)
    for (const slug of testsVon(e)) {
      const s = profilFuer(e)
      const werte = nachLeistung(e, proben(REFERENCES.filter((x) => x.metricKey === e.metricKey)))
      const alle = werte.map((w) => selectReferences(slug, messung(e, w), s))
      const eigene = alle.map((sel) => sel.all.find((c) => c.ruleId === id))
      pruefe(!faellt(eigene.map((c) => c?.comparison.percentile)), () => `${id}: Perzentil fällt`)
      pruefe(!faellt(eigene.map((c) => c?.comparison.orientationPercentile)), () => `${id}: Orientierungsperzentil fällt`)
      pruefe(!faellt(eigene.map((c) => c?.comparison.sdFromMean)), () => `${id}: SD-Abstand fällt`)
      pruefe(!faellt(eigene.map((c) => c?.comparison.percentOfAnchor && (richtungVon(e) === 'lower_is_better' ? -1 : 1) * c.comparison.percentOfAnchor)), () => `${id}: Ankeranteil läuft falsch`)
      pruefe(!faellt(eigene.map((c) => c?.comparison.percentFromMedian)), () => `${id}: Medianabstand fällt`)
      pruefe(!faellt(eigene.map((c) => c?.comparison.percentFromMean)), () => `${id}: Mittelabstand fällt`)
      pruefe(!faellt(eigene.map((c) => stufenrang(c?.level ?? null))), () => `${id}: Stufe fällt`)
      // Auch über Gruppen hinweg: die angezeigte Stufe sinkt nie, wenn der Wert besser wird.
      pruefe(!faellt(alle.map((sel) => stufenrang(sel.primary?.level ?? null))), () => `${id} (${slug}): führende Stufe fällt`)
    }
  }
  fertig()
})

test('jeder Eintrag: der Zielwert liegt an der Schwelle der nächsten Stufe', () => {
  const { pruefe, fertig } = sammler()
  for (const e of REFERENCES) {
    const richtung = richtungVon(e)
    for (const wert of proben([e])) {
      const c = compareToEntry(e, wert, richtung)
      const stufe = c.percentile == null ? null : ratingFromPercentile(c.percentile)
      const ziel = targetForNextLevel(c, stufe, wert, richtung)
      if (!ziel) continue
      const schwelle = RATING_THRESHOLDS.find((t) => t.level === ziel.level)!.minPercentile
      const dort = compareToEntry(e, ziel.value, richtung).percentile
      pruefe(dort != null && Math.abs(dort - schwelle) < 0.1, () => `${ruleIdOf(e)}: Ziel ${ziel.value} für ${ziel.level} ergibt P${dort}`)
    }
  }
  fertig()
})

// --- Alter am Messtag, Geschlecht am Ergebnis ----------------------------------

test('jeder Eintrag: massgeblich ist das Alter am Messtag', () => {
  const { pruefe, fertig } = sammler()
  const tag = (jahr: number, mmtt: string) => `${jahr}-${mmtt}`
  for (const e of REFERENCES) {
    const id = ruleIdOf(e)
    const slug = testsVon(e)[0]
    const s = profilFuer(e)
    const kontext: RatingContext = { sex: s.sex, birthDate: null, disciplineIds: s.disciplineIds, mainSport: s.mainSport }
    const gilt = (birthDate: string | null, over: Partial<StoredResult>) =>
      selectForResult(
        ergebnis(slug, { [e.metricKey]: mittlerer(e) }, {
          sex: s.sex,
          values: e.requires?.values ?? {},
          bodyWeightKg: s.bodyWeightKg ?? null,
          protocol: protokoll(slug, s),
          ...over,
        }),
        { ...kontext, birthDate },
      ).all.some((c) => c.ruleId === id)
    // Messung mittags Ortszeit, von UTC−10 bis UTC+13:45.
    for (const zone of ['Z', '-10:00', '+13:45']) {
      const performedAt = new Date(`2021-06-15T12:00:00${zone}`).toISOString()
      const grenzen: [number, string, boolean][] = []
      if (e.ageMin > 0) grenzen.push([e.ageMin, '06-15', true], [e.ageMin, '06-16', false])
      if (e.ageMax < 120) grenzen.push([e.ageMax + 1, '06-16', true], [e.ageMax + 1, '06-15', false])
      for (const [alter, mmtt, soll] of grenzen) {
        // Das am Ergebnis gespeicherte Alter widerspricht absichtlich: das Geburtsdatum zählt.
        pruefe(gilt(tag(2021 - alter, mmtt), { performedAt, ageYears: 99 }) === soll, () => `${id}: geboren ${tag(2021 - alter, mmtt)}, gemessen ${performedAt}, gilt ≠ ${soll}`)
      }
    }
    pruefe(gilt(null, { ageYears: e.ageMin }), () => `${id}: ohne Geburtsdatum zählt das Alter am Ergebnis nicht`)
    if (e.ageMin > 0) pruefe(!gilt(null, { ageYears: e.ageMin - 1 }), () => `${id}: zu junges Alter am Ergebnis gilt`)
    if (e.sex !== 'all') {
      const anderes = e.sex === 'male' ? 'female' : 'male'
      pruefe(!gilt(null, { ageYears: s.ageYears, sex: anderes }), () => `${id}: Geschlecht am Ergebnis übergangen`)
    }
  }
  fertig()
})

test('29. Februar: ausserhalb des Schaltjahrs zählt der 1. März', () => {
  // Geboren am 29.02.2000: nur Altersgrenzen, die nicht wieder in ein Schaltjahr fallen.
  const faelle = REFERENCES.filter((e) => e.ageMin % 4 !== 0)
  expect(faelle.length).toBeGreaterThan(0)
  for (const e of faelle) {
    const s = profilFuer(e)
    const gilt = (mmtt: string) =>
      selectForResult(
        ergebnis(testsVon(e)[0], { [e.metricKey]: mittlerer(e) }, {
          sex: s.sex,
          values: e.requires?.values ?? {},
          bodyWeightKg: s.bodyWeightKg ?? null,
          performedAt: `${2000 + e.ageMin}-${mmtt}T12:00:00.000Z`,
          protocol: protokoll(testsVon(e)[0], s),
        }),
        { sex: s.sex, birthDate: '2000-02-29', disciplineIds: s.disciplineIds, mainSport: s.mainSport },
      ).all.some((c) => c.comparison.entry === e)
    expect([gilt('02-28'), gilt('03-01')], ruleIdOf(e)).toEqual([false, true])
  }
})

// --- Protokollfassung, Niveau, Messverfahren -----------------------------------

test('alle Tests: nach früherer Anleitung gemessen heisst keine Einordnung', () => {
  const { pruefe, fertig } = sammler()
  const kontext: RatingContext = { sex: 'male', birthDate: null, disciplineIds: [...new Set(REFERENCES.flatMap((e) => e.disciplineIds ?? []))] }
  for (const t of TEST_CATALOG) {
    if (revisedVersionOf(t.slug) == null) continue
    const werte = Object.fromEntries(metricKeysFor(t).map((k) => [k, 20]))
    for (const version of [undefined, 'alt']) {
      const r = ergebnis(t.slug, werte, { protocol: { version, invalidAttempts: [] } as unknown as StoredResult['protocol'] })
      const sel = selectForResult(r, kontext)
      pruefe(sel.all.length === 0 && sel.primary == null && sel.gap === 'old_protocol', () => `${t.slug} ${version}: ${sel.gap}`)
      pruefe(rateResult(r, kontext).level == null && lookupPercentile(r, kontext) == null && referenceStampOf(r, kontext) == null, () => `${t.slug} ${version}: trotzdem eingeordnet`)
    }
  }
  fertig()
})

test('verlangte Merkmale: ohne Angabe oder abweichend gibt es den Grund statt des Vergleichs', () => {
  const basis: Parameters<typeof withReference>[0] = {
    testSlug: 'grip_strength', metricKey: 'gripKg', method: 'mean_sd', mean: 40, sd: 5,
    disciplineIds: ['karate'], sex: 'male', ageMin: 18, ageMax: 40,
  }
  const person = (haupt: Partial<NonNullable<SubjectContext['mainSport']>> = {}, over: Partial<SubjectContext> = {}): SubjectContext => ({
    sex: 'male', ageYears: 25, disciplineIds: ['karate'],
    mainSport: { disciplineId: 'karate', performanceLevel: null, position: '', weightClass: '', ...haupt },
    ...over,
  })
  const pruefeMerkmal = (requires: ReferenceEntry['requires'], faelle: [SubjectContext, RatingGap | null, Record<string, number>?][]) =>
    withReference({ ...basis, requires }, (e) => {
      for (const [s, grund, eingaben] of faelle) {
        // Sitzend: sonst nennt die Auswahl zuerst die fehlende Haltung der Bevölkerungswerte.
        const values = { gripKg: 45, posture: 1, ...eingaben }
        const sel = selectReferences('grip_strength', values, s)
        const wo = `${JSON.stringify(requires)} ${JSON.stringify(s)}`
        expect(sel.all.some((c) => c.comparison.entry === e), wo).toBe(grund == null)
        expect(sel.all.some((c) => c.comparison.entry === e), wo).toBe(passt(e, s, values))
        if (grund != null && !sel.all.length) expect(sel.gap, wo).toBe(grund)
      }
    })

  for (const level of PERFORMANCE_LEVELS) {
    pruefeMerkmal({ performanceLevels: [level] }, [
      [person({ performanceLevel: level }), null],
      [person(), 'no_level'],
      ...PERFORMANCE_LEVELS.filter((l) => l !== level).map((l): [SubjectContext, RatingGap] => [person({ performanceLevel: l }), 'other_group']),
      // Das Niveau der Hauptsportart gilt nicht für eine weitere Sportart.
      [person({ disciplineId: 'judo', performanceLevel: level }, { disciplineIds: ['judo', 'karate'] }), 'no_level'],
    ])
  }
  pruefeMerkmal({ methods: ['light_gate'] }, [
    [person({}, { method: 'light_gate' }), null],
    [person(), 'no_method'],
    [person({}, { method: 'hand_stopwatch' }), 'other_method'],
    [person({}, { method: 'light_gate', protocolDeviated: true }), 'protocol_deviation'],
  ])
  pruefeMerkmal({ protocolVersions: ['2'] }, [
    [person({}, { protocolVersion: '2' }), null],
    [person(), 'no_method'],
    [person({}, { protocolVersion: '1' }), 'other_method'],
    [person({}, { protocolVersion: '2', protocolDeviated: true }), 'protocol_deviation'],
  ])
  pruefeMerkmal({ values: { reps: 1 } }, [
    [person(), null, { reps: 1 }],
    [person(), 'other_setting', { reps: 3 }],
    [person(), 'other_setting'],
  ])
  // Steht die Abweichung fest, fragt niemand mehr nach einer fehlenden Angabe.
  pruefeMerkmal({ methods: ['light_gate'], performanceLevels: ['elite'] }, [
    [person({}, { method: 'hand_stopwatch' }), 'other_method'],
    [person({}, { method: 'light_gate' }), 'no_level'],
  ])
  pruefeMerkmal({ weightClass: '-73 kg' }, [
    [person({ weightClass: '−73' }), null],
    [person(), 'no_weight_class'],
    [person({ weightClass: '73' }), 'other_group'],
  ])
  for (const merkmal of ['position', 'event'] as const) {
    pruefeMerkmal({ [merkmal]: 'Kumite' }, [
      [person({ position: ' kumite ' }), null],
      [person(), 'no_position'],
      [person({ position: 'Kata' }), 'other_group'],
    ])
  }
})

test('Bezugswert, Median und «kleiner ist besser»: keine Stufe ohne Verteilung, Vorzeichen zur Leistung', () => {
  const s: SubjectContext = { sex: 'male', ageYears: 25, disciplineIds: ['mma'] }
  const slug = TEST_CATALOG.find((t) => t.direction === 'lower_is_better' && t.primaryMetric === 'durationSeconds')!.slug
  const fuer = { testSlug: slug, metricKey: 'durationSeconds' } as const
  withReference({ ...fuer, method: 'anchor', anchor: 100 }, () => {
    const sel = selectReferences(slug, { durationSeconds: 90 }, s)
    expect([sel.gap, sel.primary, sel.all[0].level, sel.all[0].comparison.percentOfAnchor]).toEqual(['anchor_only', null, null, 90])
  })
  withReference({ ...fuer, method: 'median', median: 100 }, () => {
    const sel = selectReferences(slug, { durationSeconds: 90 }, s)
    expect([sel.gap, sel.primary, sel.all[0].level, sel.all[0].comparison.percentFromMedian]).toEqual(['median_only', null, null, 10])
  })
  withReference({ ...fuer, method: 'mean', mean: 100, sd: 10 }, () => {
    const sel = selectReferences(slug, { durationSeconds: 90 }, s)
    const { percentFromMean, percentile, sdFromMean } = sel.all[0].comparison
    expect([sel.gap, sel.primary, sel.all[0].level, percentFromMean, percentile, sdFromMean]).toEqual(['mean_only', null, null, 10, null, null])
  })
  withReference({ ...fuer, method: 'mean_sd', mean: 100, sd: 10 }, () => {
    expect(selectReferences(slug, { durationSeconds: 90 }, s).primary?.comparison.sdFromMean).toBe(1)
  })
})

// --- Gesperrt und zurückgezogen -------------------------------------------------

test('gesperrte und zurückgezogene Werte erscheinen nirgends', () => {
  const { pruefe, fertig } = sammler()
  const aktiv = new Set(REFERENCES.map(ruleIdOf))
  const stempel = (slug: string, ruleId: string, key: string) =>
    ergebnis(slug, { [key]: 10 }, { reference: { ruleId, referenceVersion: '2026-12-22' } })
  const kontext: RatingContext = { sex: 'male', birthDate: null, disciplineIds: ['judo'] }

  for (const w of WITHDRAWN_REFERENCES) {
    for (const ruleId of w.ruleIds) {
      pruefe(!aktiv.has(ruleId) && ruleById(ruleId) == null, () => `${w.id}: Regel noch aktiv`)
      const r = stempel(w.testSlugs[0], ruleId, w.metricKeys[0])
      pruefe(formerRatingOf(r) == null, () => `${w.id}: frühere Einordnung mit Werten nachgerechnet`)
      pruefe(referenceStampStatus(r, kontext) === 'withdrawn', () => `${w.id}: Stempel nicht als zurückgezogen erkannt`)
      pruefe(!ARCHIVED_REFERENCES.some((a) => ruleIdOf(a.entry) === ruleId), () => `${w.id}: Werte im Archiv`)
    }
  }

  // Die Zahlen einer nicht vergleichenden Zeile der Basis stehen an keinem Eintrag.
  const zahlen = (e: ReferenceEntry) => JSON.stringify(e.values ?? e.bands?.map((b) => b.upTo) ?? e.median ?? null)
  // Ausnahme: dieselbe Quelle, seither nur in der Variante mit ihrem Ablauf. Ohne die Variante bleibt sie gesperrt.
  const alsVariante = (z: { quelle: { doi: string | null } }, e: ReferenceEntry) =>
    z.quelle.doi != null && cites(e, z.quelle.doi) && Object.keys(e.requires?.values ?? {}).length > 0
  for (const z of REFERENZBASIS.eintraege) {
    if (z.nutzung.status === 'freigegeben' && BINDUNG[z.gruppe.id] && !['gesperrt', 'rechte_offen', 'mehrfach', 'datenzweifel'].includes(BINDUNG[z.gruppe.id])) continue
    const st = z.statistik
    const eigen = JSON.stringify(st.art === 'perzentile' ? st.werte.map((x) => x.wert) : st.art === 'stufen' ? st.stufen.map((x) => x.bis) : st.median)
    pruefe(!aktiv.has(z.id) && ruleById(z.id) == null, () => `${z.id}: gesperrte Zeile ist aktiv`)
    for (const e of REFERENCES) {
      pruefe(e.testSlug !== z.testSlug || e.metricKey !== z.metricKey || zahlen(e) !== eigen || alsVariante(z, e), () => `${z.id}: Werte stehen in ${ruleIdOf(e)}`)
    }
    const r = stempel(z.testSlug, z.id, z.metricKey)
    pruefe(formerRatingOf(r) == null, () => `${z.id}: nachrechenbar`)
  }

  const erlaubteFelder = ['testSlug', 'metricKeys', 'sex', 'ageMin', 'ageMax', 'disciplineIds', 'reason', 'basisId']
  for (const w of WITHHELD_REFERENCES) {
    pruefe(Object.keys(w).every((k) => erlaubteFelder.includes(k)), () => `${w.basisId}: gesperrte Norm trägt ${Object.keys(w)}`)
    const s: SubjectContext = {
      sex: w.sex === 'all' ? 'male' : w.sex, ageYears: w.ageMin, disciplineIds: w.disciplineIds ? [w.disciplineIds[0]] : [],
    }
    for (const key of w.metricKeys) {
      const sel = selectReferences(w.testSlug, { [key]: 10 }, s)
      pruefeAuswahl(pruefe, w.testSlug, { [key]: 10 }, s, sel)
      // Gilt daneben eine Norm für eine bestimmte Messvariante, geht die nachtragbare Angabe vor.
      pruefe(sel.all.length > 0 || Object.values(LUECKE).includes(sel.gap!) || sel.excluded.variant_unknown != null || sel.gap === 'no_method', () => `${w.basisId}: Grund ${sel.gap} statt «gesperrt»`)
      pruefe(sel.all.length > 0 || compareToReferences(w.testSlug, key, 10, directionOf(w.testSlug, key), s.sex, s.ageYears, s.disciplineIds[0] ?? null).length === 0, () => `${w.basisId}: compareToReferences vergleicht trotzdem`)
    }
  }
  fertig()
})

// --- Oberflächen-Einstiege -------------------------------------------------------

test('jeder Eintrag: Bewertung, Perzentil, Stempel und Archiv sagen dasselbe wie die Auswahl', () => {
  const { pruefe, fertig } = sammler()
  for (const e of REFERENCES) {
    const slug = testsVon(e)[0]
    const s = profilFuer(e)
    const kontext: RatingContext = { sex: s.sex, birthDate: null, disciplineIds: s.disciplineIds, mainSport: s.mainSport }
    for (const wert of marken(e)) {
      const r = ergebnis(slug, { [e.metricKey]: wert }, {
        sex: s.sex,
        values: e.requires?.values ?? {},
        ageYears: s.ageYears!,
        protocol: protokoll(slug, s),
      })
      const wo = () => `${ruleIdOf(e)} ${wert}`
      const sel = selectForResult(r, kontext)
      const rating = rateResult(r, kontext)
      pruefe(rating.level === (sel.primary?.level ?? null) && rating.gap === sel.gap, () => `${wo()}: rateResult weicht ab`)
      pruefe(lookupPercentile(r, kontext) === (sel.primary?.comparison.percentile ?? null), () => `${wo()}: lookupPercentile weicht ab`)
      const stempel = referenceStampOf(r, kontext)
      pruefe((stempel?.ruleId ?? null) === ((sel.primary ?? sel.all[0])?.ruleId ?? null), () => `${wo()}: Stempel weicht ab`)
      if (stempel) {
        const mit = { ...r, reference: stempel }
        pruefe(referenceStampStatus(mit, kontext) === 'current', () => `${wo()}: Stempel nicht «current»`)
        pruefe((formerRatingOf(mit)?.level ?? null) === (sel.primary?.level ?? null), () => `${wo()}: frühere Einordnung weicht ab`)
      }
    }
  }
  for (const a of ARCHIVED_REFERENCES) {
    expect(a.from < a.until, ruleIdOf(a.entry)).toBe(true)
    expect(referenceAt(ruleIdOf(a.entry), a.from, REFERENCES)).toBe(a.entry)
  }
  fertig()
})

// --- Rand der Quelle, unmögliche Werte, Aufforderungen zur Angabe --------------------

test('Wert über der obersten Stützstelle: der Grund nennt den höchsten belegten Wert, kein Perzentil', () => {
  const e = REFERENCES.find((x) => ruleIdOf(x) === 'grip-dodds-male-10')!
  const zurueck = mitStufe('grip-dodds-male-10')
  const sel = selectReferences(e.testSlug, { ...e.requires?.values, [e.metricKey]: Math.max(...e.values!) + 1 }, profilFuer(e))
  expect([sel.gap, sel.primary, sel.all[0].level, sel.all[0].comparison.percentile]).toEqual(['above_range', null, null, null])
  expect(sel.all[0].comparison.percentileRange).toEqual({ from: e.percentileAnchors!.at(-1), to: null })
  zurueck()
  // Mädchen, 10 Jahre, 22 kg: über P90 von Dodds, auch als Orientierung ohne erfundenen Rang.
  const kind = selectReferences('grip_strength', { gripKg: 22, posture: 1 }, { sex: 'female', ageYears: 10, disciplineIds: [] })
  expect([kind.gap, kind.all[0].comparison.percentileRange]).toEqual(['orientation_only', { from: 90, to: null }])
  expect(selectReferences('grip_strength', { gripKg: 5, posture: 1 }, { sex: 'female', ageYears: 10, disciplineIds: [] }).all[0].comparison.percentileRange).toEqual({ from: null, to: 10 })
})

test('gesperrte Stützstelle: dazwischen steht nur der Bereich', () => {
  withReference({
    testSlug: 'grip_strength', metricKey: 'gripKg', method: 'percentiles', values: [30, 40, 50], percentileAnchors: [25, 50, 90],
    withheldAnchors: [75], disciplineIds: ['karate'],
  }, () => {
    const s: SubjectContext = { sex: 'male', ageYears: 18, disciplineIds: ['karate'] }
    const von = (gripKg: number) => selectReferences('grip_strength', { gripKg }, s).all.find((c) => c.comparison.entry.withheldAnchors)!.comparison
    expect([von(35).percentile, von(40).percentile, von(50).percentile]).toEqual([37.5, 50, 90])
    expect([von(45).percentile, von(45).percentileRange]).toEqual([null, { from: 50, to: 90 }])
  })
})

test('unmögliche Werte aus einer Sicherung oder einem Abgleich bekommen keine Stufe', () => {
  const judo: RatingContext = { sex: 'male', birthDate: null, disciplineIds: ['judo'] }
  const kind: RatingContext = { sex: 'male', birthDate: null, disciplineIds: [] }
  const sjft = 'special_judo_fitness_test'
  const zurueck = mitSjftKlassen()
  const faelle: [StoredResult, RatingContext][] = [
    // Index 0 ergäbe bei «kleiner ist besser» die höchste Stufe.
    [ergebnis(sjft, { sjft_index: 0 }), judo],
    [ergebnis(sjft, { sjft_index: -3 }), judo],
    // Eingabe ausserhalb der Grenzen des Katalogfelds (hrEnd ab 80).
    [ergebnis(sjft, { sjft_index: 2, totalThrows: 25 }, { values: { throwsA: 5, throwsB: 10, throwsC: 10, hrEnd: 10, hrAfter1min: 40 } }), judo],
    // Jede Eingabe für sich möglich, der Index nicht (110 statt 28 Würfe): ohne Grenze die oberste Klasse.
    [ergebnis(sjft, { sjft_index: 3.2, totalThrows: 110 }, { values: { throwsA: 30, throwsB: 40, throwsC: 40, hrEnd: 200, hrAfter1min: 152 } }), judo],
    [ergebnis('grip_strength', { gripKg: 9999 }, { ageYears: 10, values: { posture: 1 } }), kind],
  ]
  for (const [r, kontext] of faelle) {
    const wo = JSON.stringify([r.metrics, r.values])
    expect([rateResult(r, kontext).gap, rateResult(r, kontext).level], wo).toEqual(['implausible_value', null])
    expect([lookupPercentile(r, kontext), referenceStampOf(r, kontext)], wo).toEqual([null, null])
  }
  // Ein möglicher Wert bleibt eingeordnet: im Band der Quelle.
  expect(rateResult(ergebnis(sjft, { sjft_index: 12 }, { values: { throwsA: 5, throwsB: 10, throwsC: 10, hrEnd: 180, hrAfter1min: 120 } }), judo)).toMatchObject({ basis: 'band', gap: 'source_band', comparison: { band: { label: { en: 'Regular' } } } })
  zurueck()
})

test('fehlende Angabe: nur ein Grund, der sich mit der Angabe auch beheben lässt', () => {
  const { pruefe, fertig } = sammler()
  const nachtragen: Partial<Record<RatingGap, (s: SubjectContext) => SubjectContext[]>> = {
    no_sex: (s) => (['male', 'female'] as const).map((sex) => ({ ...s, sex })),
    no_age: (s) => Array.from({ length: 121 }, (_, ageYears) => ({ ...s, ageYears })),
  }
  const alter = [null, ...new Set(REFERENCES.flatMap((e) => [e.ageMin, e.ageMax + 1]).filter((a) => a <= 120))]
  const tests = [...new Set([...REFERENCES, ...WITHHELD_REFERENCES].flatMap((e) => (e.testSlug === '*' ? [] : [e.testSlug])))]
  for (const slug of tests) {
    const eintraege = REFERENCES.filter((e) => e.testSlug === slug)
    const key = eintraege[0]?.metricKey ?? WITHHELD_REFERENCES.find((w) => w.testSlug === slug)!.metricKeys[0]
    const values = eintraege[0] ? messung(eintraege[0], marken(eintraege[0])[0]) : { [key]: 10 }
    for (const sport of [null, ...new Set([...eintraege, ...WITHHELD_REFERENCES.filter((w) => w.testSlug === slug)].flatMap((e) => e.disciplineIds ?? []))]) {
      for (const ageYears of alter) {
        for (const sex of [null, 'male', 'female'] as const) {
          const s: SubjectContext = { sex, ageYears, disciplineIds: sport ? [sport] : [] }
          const { gap } = selectReferences(slug, values, s)
          const versuche = gap && nachtragen[gap]?.(s)
          if (!versuche) continue
          // Mit der Angabe muss sich der Grund ändern, und zwar nicht zu «keine Referenz».
          pruefe(versuche.some((v) => !['no_reference', gap, ...Object.values(LUECKE)].includes(selectReferences(slug, values, v).gap ?? '')),
            () => `${profilText(slug, s)}: ${gap} hilft nichts`)
        }
      }
    }
  }
  // Die Quelle zum Ringertest nennt kein Geschlecht: die Sperre gilt für alle gleich, keine Zuordnung zu Männern.
  const ringer = (sex: Sex | null) => selectReferences('special_wrestling_fitness_test', { swft_index: 15 }, { sex, ageYears: 25, disciplineIds: ['wrestling'] }).gap
  expect([ringer(null), ringer('female'), ringer('male')]).toEqual(['comparison_locked', 'comparison_locked', 'comparison_locked'])
  fertig()
})
