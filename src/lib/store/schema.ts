import { z } from 'zod'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import { FOCUS_HARD_LIMIT, FOCUS_NOTE_MAX } from '@/domain/trainingFocus'
import { CALIBRATION_KEYS_MAX, CALIBRATION_MAX, MOTION_FEATURE_MAX, MOTION_REP_DETAIL_MAX } from '@/domain/motionLimits'
import { REFERENCE_LIMITS, REFERENCE_MAX } from '@/domain/referenceRecord'
import { mislabelledEnduranceIds } from '@/domain/activeWorkout'
import { MERGE_ROOM } from '@/domain/listLimit'
import { unpackAthletes } from '@/domain/dayPack'
import { MAX_SETS_PER_EXERCISE, MAX_SETS_PER_SESSION } from '@/domain/setLog'

/**
 * Schema, Validierung und Migration des lokalen Bestands.
 *
 * Drei Zusagen, die diese Datei einlöst:
 *
 * 1. KEIN DATENVERLUST. Ein unbekannter Schemastand führt nie dazu, dass der
 *    Bestand verworfen wird. Ältere Stände werden migriert, neuere bleiben
 *    unangetastet und werden gemeldet — die App ist dann nur zu alt.
 *
 * 2. KEIN STILLER SCHADEN. Beim Import wird jeder Datensatz geprüft. Was nicht
 *    passt, wird abgewiesen und benannt, statt halb übernommen zu werden.
 *
 * 3. NACHVOLLZIEHBARKEIT. Jede Migration ist eine benannte Funktion mit einem
 *    Testfall, nicht eine Reihe von Feldzuweisungen irgendwo im Ladepfad.
 */

export const CURRENT_SCHEMA_VERSION = 58

// --- Bausteine ---------------------------------------------------------------

const sexSchema = z.enum(['male', 'female', 'other'])
const localeSchema = z.enum(['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl'])
const unitSystemSchema = z.enum(['metric', 'imperial'])

/** Endliche Zahl. Verhindert NaN und Infinity aus manipulierten Dateien. */
const finite = z.number().finite()
/** Temperatur am Testort in °C. */
const temperatureSchema = finite.min(-30).max(55)

const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Kein gültiger Zeitstempel' })

const dayString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Erwartet YYYY-MM-DD')

/** Uhrzeit «HH:MM» (24 Stunden, Ortszeit des Geräts), ab Version 47 für Trainingstermine. */
const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

/**
 * Leistungsniveau. Grob und ehrlich gestuft: feinere Abstufungen liessen sich
 * ohne belegte Referenzstichprobe nicht rechtfertigen, und eine Skala, die
 * genauer aussieht, als sie ist, führt zu falschen Vergleichen.
 */
export const performanceLevelSchema = z.enum([
  'recreational',
  'trained',
  'advanced',
  'competitive',
  'elite',
])

/** Dominante Seite — bei Sprung- und Wurftests für die Einordnung relevant. */
export const dominantSideSchema = z.enum(['left', 'right', 'ambidextrous'])

/**
 * Ziel des Nutzers (Konzept §3, Schritt 5). Eine Auswahl, kein Freitext:
 * das Ziel steuert die Gewichtung des nächsten Testvorschlags, und eine
 * Steuerung braucht Kennungen. Der Freitext `goal` bleibt daneben bestehen.
 */
export const goalKeySchema = z.enum([
  'general_performance',
  'competition',
  'diagnostics',
  'elite',
  'hyrox',
  'fitness',
  'orientation',
])
export const GOAL_KEYS = goalKeySchema.options

/**
 * Kennungen der Einträge an den Feldern eines Datensatzes (ab Version 55, `domain/entryStamps.ts`). Fehlt, was vorher
 * entstand. Unlesbares kostet nur die Kennungen, nie den Datensatz.
 */
const stampsSchema = z.record(z.string().max(200), z.string().max(400)).optional().catch(undefined)
/** Dasselbe für einen Datensatz, der als Ganzes verglichen wird: eine einzige Kennung (ab Version 56). */
const stampSchema = z.string().max(400).optional().catch(undefined)

const profileSchema = z.object({
  eintrag: stampsSchema,
  firstName: z.string().max(80).default(''),
  lastName: z.string().max(80).nullable().default(null),
  sex: sexSchema.nullable().default(null),
  birthDate: dayString.nullable().default(null),
  heightCm: finite.min(80).max(260).nullable().default(null),
  restingHr: finite.min(20).max(120).nullable().default(null),
  maxHr: finite.min(100).max(240).nullable().default(null),
  locale: localeSchema.default('de'),
  unitSystem: unitSystemSchema.default('metric'),

  // --- Sportlicher Kontext (§6) ------------------------------------------
  // Alles freiwillig. Ein Pflichtfeld, das jemand nicht beantworten kann oder
  // will, führt zu erfundenen Angaben — und erfundener Kontext ist schlimmer
  // als fehlender, weil er unsichtbar in jede Einordnung einfliesst.
  sport: z.string().max(60).default(''),
  /**
   * Position oder Disziplin innerhalb der Sportart.
   *
   * Im Mannschaftssport ist das keine Nebenangabe: ein Innenverteidiger und
   * ein Flügelspieler haben verschiedene Anforderungsprofile, und ein
   * Vergleich, der sie gleichsetzt, ordnet beide falsch ein.
   */
  position: z.string().max(60).default(''),
  /**
   * Gewichtsklasse, wo es sie gibt — Kampfsport und Kraftsport.
   *
   * Freitext und keine Liste: die Klassen unterscheiden sich je Verband und
   * ändern sich, und eine veraltete Liste zwänge zu einer falschen Angabe.
   */
  weightClass: z.string().max(20).default(''),
  /**
   * Biologisches Alter relativ zum Wachstumsschub (PHV).
   *
   * WARUM DAS NEBEN DEM GEBURTSDATUM STEHT: bei Jugendlichen verschiebt die
   * Reife das Ergebnis stärker als das Lebensalter. Eine Norm nach
   * Lebensalter ordnet spät entwickelte Jugendliche deshalb systematisch zu
   * schlecht ein — und genau die verlieren daraufhin die Lust.
   *
   * Die App LEITET DIESEN WERT NICHT AB. Verfahren dafür gibt es, sie
   * brauchen aber Sitzhöhe und Elterngrösse und haben eine Streuung von rund
   * einem Jahr. Ein geschätzter Reifegrad, der wie eine Messung aussieht,
   * wäre schlimmer als ein leeres Feld (§81). Wer ihn kennt, trägt ihn ein.
   */
  maturityStage: z.enum(['pre_phv', 'circa_phv', 'post_phv']).nullable().default(null),
  /**
   * Ausgewählter Cluster und Disziplin aus `src/data/sportProfiles.ts`.
   *
   * Bewusst zusätzlich zu `sport`/`position` und nicht an deren Stelle: die
   * Freitextfelder bleiben die Auffanglösung für alles, was die Liste nicht
   * kennt, und bereits erfasste Angaben gehen nicht verloren. Beide Felder
   * sind Kennungen, keine Anzeigetexte — die Benennung kommt aus der Liste,
   * damit eine Umbenennung dort nicht am gespeicherten Bestand vorbeiläuft.
   */
  sportCategoryId: z.string().max(40).nullable().default(null),
  disciplineId: z.string().max(40).nullable().default(null),
  /**
   * Weitere Sportarten (Konzept §27). Die Hauptsportart bestimmt die
   * Darstellung; diese bleiben verfügbar, ohne die Übersicht zu überladen.
   */
  additionalDisciplineIds: z.array(z.string().max(40)).max(10).default([]),
  goalKey: goalKeySchema.nullable().default(null),
  /**
   * Wann das Onboarding abgeschlossen wurde. Null heisst: die App führt
   * beim nächsten Start durch die Schritte. Ein Zeitpunkt statt eines
   * Schalters, damit erkennbar bleibt, wie alt die Angaben sind.
   */
  onboardingCompletedAt: isoDate.nullable().default(null),
  /** Erinnerungen an fällige Tests (Konzept §24). Standard aus, weil eine
   *  Erinnerung, die niemand bestellt hat, eine Störung ist. */
  remindersEnabled: z.boolean().default(false),
  /** Wiederholungsabstand je Test in Tagen. Fehlt ein Test, gilt die Vorgabe. */
  reminderIntervalDays: z.record(z.string(), finite.min(1).max(730)).default({}),
  /**
   * Selbst gesetzte Zielwerte je Test, in der Haupteinheit des Tests.
   *
   * Bewusst der eigene Zielwert und keine fremde Marke: ein Fortschrittsbalken
   * auf «Elite» ist für die meisten unerreichbar und bei Jugendlichen ein
   * Anreiz, den diese App nicht setzt. Ein selbst gesetztes Ziel ist
   * erreichbar, und es ist eine Entscheidung des Athleten.
   */
  testGoals: z.record(z.string(), finite).default({}),
  /**
   * Wie weit der Einstieg gekommen ist.
   *
   * Ohne diesen Stand verlöre jemand, der den Einstieg auf Schritt sechs
   * unterbricht, alles — und liefe beim nächsten Öffnen wieder von vorn los.
   * Beim Abschluss wird zurückgesetzt, damit ein erneuter Durchlauf wieder
   * am Anfang beginnt.
   */
  onboardingStep: z.number().int().min(0).max(20).default(0),
  performanceLevel: performanceLevelSchema.nullable().default(null),
  /** Jahre systematischen Trainings — nicht das Lebensalter. */
  trainingAgeYears: finite.min(0).max(70).nullable().default(null),
  /** Einheiten je Woche. */
  sessionsPerWeek: finite.min(0).max(21).nullable().default(null),
  dominantSide: dominantSideSchema.nullable().default(null),
  /** Trainingsziel in eigenen Worten. */
  goal: z.string().max(300).default(''),
  /**
   * Einschränkungen in eigenen Worten. Ausdrücklich ein Freitextfeld und
   * keine Liste von Diagnosen: KYDON bewertet keine Krankheitsbilder und
   * soll auch keine Gesundheitsdaten strukturiert sammeln (§50, §82).
   */
  constraints: z.string().max(300).default(''),
  /**
   * Der nächste Wettkampf — Name und Tag.
   *
   * Er ist der Rahmen, in den sich die Diagnostik einordnet: rückwärts vom
   * Tag entstehen drei Kontrollpunkte (seasonPlan.ts), und die Messungen
   * werden auf den Tag hochgerechnet (formProjection.ts). Ohne Datum gibt
   * es beides nicht — die App erfindet keinen Wettkampf.
   */
  competition: z
    .object({ name: z.string().max(80).default(''), on: dayString })
    .nullable()
    .default(null),
  /**
   * Wochenziel, das der Mensch SELBST festlegt (Einheiten und Last je Woche).
   * KYDON schlägt keines vor und bewertet es nicht: der Vergleich mit dem Ist
   * ist eine Gegenüberstellung (domain/weeklyPlan.ts). Leer = kein Ziel.
   */
  weeklyTarget: z
    .object({
      sessions: z.number().int().min(0).max(21).nullable().default(null),
      loadAU: z.number().min(0).max(5000).nullable().default(null),
    })
    .default({ sessions: null, loadAU: null }),
})

/**
 * Eine Aktivität aus einem Import (Strava, Garmin, …) — docs/laeufe.md.
 * Fehlend heisst fehlend: `null`, nie 0. Liegt nur auf dem Gerät: Puls und
 * Strecken gehen nicht in den Abgleich (stripSeries in src/lib/supabase/series.ts).
 */
const activitySchema = z.object({
  id: z.string().min(1).max(160),
  /** CSV-Export (strava, garmin, other) oder eine einzelne Uhrdatei (fit, gpx, tcx; ab Version 43). */
  source: z.enum(['strava', 'garmin', 'other', 'fit', 'gpx', 'tcx']),
  startedAt: isoDate,
  day: dayString,
  hour: z.number().int().min(0).max(23),
  sport: z.enum(['run', 'trail', 'bike', 'strength', 'hike', 'swim', 'other']),
  name: z.string().max(120).default(''),
  distanceM: finite.min(0).max(1_000_000).nullable().default(null),
  movingS: finite.min(0).max(1_000_000).nullable().default(null),
  elapsedS: finite.min(0).max(1_000_000).nullable().default(null),
  avgHr: finite.min(30).max(230).nullable().default(null),
  maxHr: finite.min(60).max(230).nullable().default(null),
  elevM: finite.min(-500).max(20000).nullable().default(null),
  gear: z.string().max(80).nullable().default(null),
  calories: finite.min(0).max(50000).nullable().default(null),
  cadence: finite.min(0).max(300).nullable().default(null),
})

const biometricSchema = z.object({
  eintrag: stampsSchema,
  id: z.string().min(1),
  measuredOn: dayString,
  bodyWeightKg: finite.min(20).max(400).nullable().default(null),
  bodyFatPercent: finite.min(0).max(70).nullable().default(null),
  restingHr: finite.min(20).max(120).nullable().default(null),
  createdAt: isoDate,
})

/**
 * Wie aus mehreren Versuchen ein Wert wird.
 *
 * Bewusst explizit gespeichert statt implizit „bester Versuch“: bei einem
 * Maximalkrafttest zählt der beste, bei einem Sprint-Wiederholungstest der
 * Mittelwert, und wer beides vergleicht, ohne zu wissen welches, vergleicht
 * nichts.
 */
export const attemptSelectionSchema = z.enum(['best', 'worst', 'mean', 'median'])

/**
 * Bedingungen, unter denen gemessen wurde (§27).
 *
 * Alles freiwillig. Der Zweck ist nicht, mehr Daten zu sammeln, sondern
 * später erklären zu können, warum ein Wert aus der Reihe fällt: ein Sprint
 * auf nassem Rasen und einer auf der Bahn sind zwei verschiedene Messungen,
 * und ohne diese Angabe sieht der Unterschied wie Formverlust aus.
 *
 * Bewusst KEINE Gesundheitsdaten: Schlaf, Stress und Ermüdung stehen im
 * Readiness-Block als Selbsteinschätzung auf einer Skala, nicht als
 * medizinische Messwerte, und werden nirgends klinisch gedeutet (§82).
 */
const contextSchema = z.object({
  /** Untergrund, Halle/Bahn/Rasen — freier Text, weil die Vielfalt gross ist. */
  surface: z.string().max(60).default(''),
  /** Temperatur in Grad Celsius. */
  temperatureC: temperatureSchema.nullable().default(null),
  /** Tageszeit als HH:MM. */
  timeOfDay: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Erwartet HH:MM')
    .nullable()
    .default(null),
  /** Schuhwerk oder Ausrüstung, sofern relevant. */
  equipment: z.string().max(80).default(''),
  /** Trainingsstand: ausgeruht, im Aufbau, im Wettkampf … */
  trainingStatus: z.string().max(60).default(''),
})

/**
 * Protokollangaben einer Messung (Standardisierte Testdokumentation v1.0).
 *
 * `version: null` heisst «Protokoll unbekannt» — so stehen alle Ergebnisse
 * von vor v1.0 da. Das ist keine Abwertung, nur die ehrliche Angabe, dass
 * die Durchführung nicht dokumentiert ist.
 *
 * Ungültige Versuche bleiben in `attempts` stehen (nichts wird gelöscht)
 * und werden hier mit Index und Grund markiert; gewertet werden sie nicht.
 */
export const protocolInfoSchema = z.object({
  version: z.string().max(10).nullable().default(null),
  method: z.string().max(40).nullable().default(null),
  tester: z.string().max(80).default(''),
  deviation: z.string().max(300).default(''),
  abortReason: z.string().max(300).default(''),
  invalidAttempts: z
    .array(z.object({ index: z.number().int().min(0).max(50), reason: z.string().max(120) }))
    .default([]),
})

/**
 * Selbsteinschätzung vor dem Test (§28).
 *
 * Skalen von 1 bis 10, ausdrücklich subjektiv. Der Readiness-Wert wird
 * daraus gebildet und nicht separat eingegeben — sonst stünden zwei Zahlen
 * nebeneinander, die sich widersprechen können.
 */
const readinessSchema = z.object({
  /** Schlafdauer in Minuten. */
  sleepMinutes: finite.min(0).max(1080).nullable().default(null),
  /** Schlafqualität 1–10. */
  sleepQuality: finite.min(1).max(10).nullable().default(null),
  fatigue: finite.min(1).max(10).nullable().default(null),
  stress: finite.min(1).max(10).nullable().default(null),
  soreness: finite.min(1).max(10).nullable().default(null),
  motivation: finite.min(1).max(10).nullable().default(null),
  recordedAt: isoDate,
})

/**
 * Obergrenze eines Belegbilds als Base64-Zeichen (~250 KB Bild). Passt
 * mehrfach in die Quote eines Browsers und reicht für ein lesbares Display.
 */
export const MAX_PHOTO_CHARS = 340_000

const resultSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  testSlug: z.string().min(1),
  performedAt: isoDate,
  values: z.record(z.string(), finite),
  metrics: z.record(z.string(), finite),
  score: finite.nullable(),
  bodyWeightKg: finite.min(20).max(400).nullable().default(null),
  ageYears: finite.min(0).max(120).nullable().default(null),
  sex: sexSchema.nullable().default(null),
  assessmentId: z.string().nullable().default(null),
  /** Alle Versuche im Rohzustand. Leer bei Tests mit nur einem Durchgang. */
  attempts: z.array(z.record(z.string(), finite)).default([]),
  /** Nach welcher Regel `values` aus `attempts` entstanden ist. */
  attemptSelection: attemptSelectionSchema.nullable().default(null),
  /** Bedingungen der Messung. Leer, solange nichts erfasst wurde. */
  context: contextSchema.default(() => contextSchema.parse({})),
  /** Protokollversion, Methode, Tester, Abweichung, Abbruch, ungültige Versuche. */
  protocol: protocolInfoSchema.default(() => protocolInfoSchema.parse({})),
  notes: z.string().max(2000).optional(),
  /**
   * Ein Beleg zur Messung (§14): das Display der Zeitmessung, die Anzeige der
   * Waage, der Zettel mit den Runden. Er beantwortet später die Frage «woher
   * kommt diese Zahl», die keine Notiz beantwortet.
   *
   * Absichtlich eng gefasst: genau ein Bild je Ergebnis, verkleinert und als
   * JPEG abgelegt. Der Grenzwert ist die Speicherquote des Geräts — ein
   * ungeprüftes Kamerabild von 4 MB würde den gesamten Bestand
   * unspeicherbar machen, und der Verlust träfe alle Messwerte, nicht nur
   * das Bild.
   */
  photo: z
    .object({ dataUrl: z.string().min(1).max(MAX_PHOTO_CHARS), addedAt: isoDate })
    .nullable()
    .default(null),
  /**
   * Fassung der Ableitungen, mit der `metrics` errechnet wurde
   * (`DERIVE_VERSION` in domain/metricContract.ts). Null bei Ergebnissen von
   * vor Schema 27 — deren Fassung ist nicht bekannt, nicht «die aktuelle».
   */
  deriveVersion: z.string().max(20).nullish(),
  /**
   * Regel und Referenzstand, nach denen beim Speichern eingeordnet wurde
   * (ab Version 50). Freiwillig: Altbestand hat keinen, und die Bewertung
   * wird ohnehin beim Lesen neu abgeleitet — der Stempel macht eine geänderte
   * Einordnung erklärbar.
   */
  reference: z.object({ ruleId: z.string().max(600), referenceVersion: z.string().max(20) }).nullish(),
  createdAt: isoDate,
})

const assessmentSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  title: z.string().max(120).nullable().default(null),
  batterySlug: z.string().nullable().default(null),
  performedOn: dayString,
  status: z.enum(['planned', 'in_progress', 'completed', 'abandoned']).default('in_progress'),
  plannedTestSlugs: z.array(z.string()).default([]),
  notes: z.string().max(4000).optional(),
  /** Selbsteinschätzung vor dem Termin. Null, wenn übersprungen. */
  readiness: readinessSchema.nullable().default(null),
  /**
   * Geplanter nächster Termin (§32).
   *
   * Gespeichert und nicht nur gerechnet: der Vorschlag der App ist eine
   * Voreinstellung, die Planung des Athleten ist eine Entscheidung. Wer den
   * Termin verschiebt, will das beim nächsten Öffnen wiederfinden und nicht
   * den neu gerechneten Vorschlag.
   */
  nextAssessmentOn: dayString.nullable().default(null),
  createdAt: isoDate,
  completedAt: isoDate.nullable().default(null),
})

/**
 * White-Label-Angaben für Berichte.
 *
 * Bewusst rein lokal und rein kosmetisch: ein Name, ein Logo, eine
 * Fusszeile. Nichts davon verlässt das Gerät, und nichts davon verändert
 * eine Zahl im Bericht — ein Bericht, dessen Werte vom Absender abhängen,
 * wäre wertlos.
 */
const brandingSchema = z.object({
  organisation: z.string().max(80).default(''),
  /** Data-URL. Begrenzt, weil sie mit dem Bestand gespeichert wird. */
  logoDataUrl: z.string().max(400_000).nullable().default(null),
  footer: z.string().max(200).default(''),
})

/**
 * Ein Athlet mit seinem gesamten Bestand.
 *
 * Im Einzelmodus gibt es genau einen; im Trainermodus mehrere. Beide Fälle
 * benutzen dieselbe Struktur — ein Trainer, der seinen eigenen Bestand in
 * einem anderen Format führen müsste als den seiner Kunden, hätte zwei
 * Wahrheiten zu pflegen.
 *
 * Kunden eines Trainers haben ausdrücklich kein Konto: `name` ist alles, was
 * KYDON über sie speichert, solange der Trainer nichts weiter einträgt.
 */
/**
 * Nachweis über Änderungen am Bestand (§57).
 *
 * Bewusst schlank: Zeitpunkt, Art, betroffener Datensatz. KEINE Kopie der
 * geänderten Werte — ein Verlaufsspeicher mit allen alten Ständen wäre ein
 * zweiter Datenbestand mit denselben personenbezogenen Daten, den niemand
 * angefordert hat (§50). Der Nachweis beantwortet «wann ist was passiert»,
 * nicht «was stand vorher drin».
 *
 * Die Liste ist begrenzt: sie soll nachvollziehbar machen, was zuletzt
 * geschah, und nicht unbegrenzt mitwachsen.
 */
export const AUDIT_LIMIT = 200

const auditSchema = z.object({
  id: z.string().min(1),
  at: isoDate,
  action: z.enum(['created', 'edited', 'deleted', 'imported', 'exported']),
  /** Worauf sich die Änderung bezieht. */
  entity: z.enum(['result', 'assessment', 'biometric', 'profile', 'athlete', 'data', 'focus']),
  /** Kennung des betroffenen Datensatzes, sofern es eine gibt. */
  entityId: z.string().max(80).nullable().default(null),
  /** Kurze Bezeichnung für die Anzeige, z. B. der Testname. */
  label: z.string().max(120).default(''),
})


/**
 * Trainingsschwerpunkt (§74).
 *
 * WAS DAS IST — UND WAS NICHT
 *
 * Ein Schwerpunkt verbindet einen BEFUND aus der Diagnostik mit einer
 * PRIORITÄT und EINEM SATZ DES TRAINERS in seinen eigenen Worten, plus einem
 * Datum, an dem nachgemessen wird. Mehr nicht.
 *
 * Es ist ausdrücklich KEIN Trainingsplan: es gibt keine Übungen, keine Sätze,
 * keine Wiederholungen, keine Videos und keine Vorschläge der App. Was hier
 * nicht im Modell steht, kann später auch nicht hineinrutschen — deshalb ist
 * die Liste der Felder kurz und bleibt es.
 *
 * DIE APP SCHREIBT KEINEN INHALT. `note` ist leer, bis der Trainer etwas
 * hineinschreibt, und wird von der App nie ausgewertet. Damit kann an dieser
 * Stelle auch keine scheinwissenschaftliche Aussage entstehen (§81): die App
 * behauptet nichts, sie hält fest, was ein Mensch entschieden hat.
 *
 * DER KREIS SCHLIESST SICH ÜBER DIE NÄCHSTE MESSUNG, nicht über ein Häkchen.
 * Ob ein Schwerpunkt gewirkt hat, sagt die gemessene Veränderung mit ihrem
 * typischen Fehler — dieselbe Rechnung wie überall sonst. Ein Abhaken wäre
 * Selbstauskunft, und Punkte oder Serien wären künstliche Gamification.
 */
const trainingFocusSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  /**
   * Profilachse, auf die sich der Befund bezieht. Kennung aus
   * `data/profileAxes.ts` — deckt allgemeine Fähigkeiten und
   * sportartspezifische Kennzahlachsen gleichermassen ab.
   */
  axisId: z.string().max(60),
  /** Die zugehörige der sechs allgemeinen Fähigkeiten, sofern es eine gibt. */
  dimension: z.enum(PERFORMANCE_DIMENSIONS).nullable().default(null),
  /**
   * Genau drei Stufen. Eine feinere Skala liesse sich nicht begründen, und
   * eine Liste mit zwölf Prioritäten hat keine.
   */
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Der Satz des Trainers. Kurz gehalten, damit er im Bericht ganz steht. */
  note: z.string().max(FOCUS_NOTE_MAX).default(''),
  /** Wann nachgemessen wird. Null heisst: noch nicht festgelegt. */
  reviewAt: dayString.nullable().default(null),
  createdAt: isoDate,
  /** Abgeschlossen. Der Eintrag bleibt erhalten — er ist Teil des Verlaufs. */
  closedAt: isoDate.nullable().default(null),
})

/**
 * Ein Testtag: mehrere Athleten, mehrere Stationen, ein Termin.
 *
 * Steht bewusst NEBEN den Athleten und nicht in einem von ihnen: ein Testtag
 * gehört keinem Einzelnen. Läge er im aktiven Athleten, verschwände er beim
 * Umschalten — und genau während des Testtags wird ständig umgeschaltet.
 *
 * Er speichert die Planung, nicht die Messwerte. Die Ergebnisse landen dort,
 * wo alle Ergebnisse landen: beim jeweiligen Athleten. Ein Testtag, der seine
 * eigenen Messwerte hielte, wäre eine zweite Wahrheit neben dem Bestand.
 */
const testDaySchema = z.object({
  id: z.string().min(1),
  title: z.string().max(120).default(''),
  /** YYYY-MM-DD. Der geplante Tag; die Messungen tragen ihren eigenen Zeitpunkt. */
  plannedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Aus welcher Batterie die Stationen stammen. Null bei freier Auswahl. */
  batterySlug: z.string().max(80).nullable().default(null),
  /** Die Stationen in ihrer Reihenfolge. */
  testSlugs: z.array(z.string().min(1)).max(20).default([]),
  /** Wer teilnimmt. Kennungen betreuter Athleten. */
  // Ein zu voll gespeicherter Testtag wird gekürzt, nicht verworfen (die Messwerte liegen beim Athleten).
  athleteIds: z.array(z.string().min(1)).default([]).transform((ids) => ids.slice(0, 250)),
  /** Eingeplant, aber nicht erschienen. */
  absentIds: z.array(z.string().min(1)).default([]).transform((ids) => ids.slice(0, 250)),
  /** Stationen, die eine Person ausgelassen hat. */
  skipped: z.array(z.object({ athleteId: z.string().min(1), testSlug: z.string().min(1) })).max(5000).default([]),
  /** Veranschlagte Minuten je Station und Gruppe. */
  stationMinutes: z.number().int().min(5).max(120).default(20),
  /** Beginn des Testtags, `HH:MM`. Ohne Angabe gibt es Minuten nach Start statt Uhrzeiten. */
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null),
  /** Pause zwischen zwei Runden, Minuten. */
  breakMinutes: z.number().int().min(0).max(60).default(0),
  /**
   * Die Bedingungen, die für ALLE an diesem Tag gelten.
   *
   * Untergrund, Temperatur und Ausrüstung sind an einem Testtag für jeden
   * dieselben — fünfzehnmal dasselbe einzutippen macht niemand, und deshalb
   * blieben diese Felder bisher leer. Genau sie entscheiden aber, ob zwei
   * Messungen vergleichbar sind. Die Tageszeit steht NICHT hier: sie
   * unterscheidet sich je Station und Runde.
   */
  conditions: z
    .object({
      surface: z.string().max(60).default(''),
      temperatureC: temperatureSchema.nullable().default(null),
      equipment: z.string().max(80).default(''),
    })
    .default(() => ({ surface: '', temperatureC: null, equipment: '' })),
  createdAt: isoDate,
  completedAt: isoDate.nullable().default(null),
})

/**
 * Ein Beobachtungswert: erfasst, im Verlauf gezeigt, nie bewertet.
 *
 * Steht bewusst NEBEN `results` und nicht darin: ein Ergebnis trägt einen
 * Score, eine Achse und eine Einordnung. Ein Beobachtungswert trägt nichts
 * davon — läge er im selben Topf, würde er früher oder später mitgerechnet.
 */
const observationSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  /** Kennung aus `src/data/observations.ts`. */
  key: z.string().min(1).max(60),
  observedAt: isoDate,
  value: finite,
  /**
   * Womit gemessen wurde. Bei Sensor- und Laborwerten entscheidend: zwei
   * Geräte liefern verschiedene Zahlen für dasselbe.
   */
  device: z.string().max(80).default(''),
  note: z.string().max(500).default(''),
  createdAt: isoDate,
})

/** Eine Stufe von 1 bis 5 — Selbstauskunft, keine Messung. */
const scale5 = z.number().int().min(1).max(5)

/**
 * Eine Trainingseinheit im Tagebuch.
 *
 * Bewusst KEINE Übungen, Sätze oder Gewichte — das ist das Trainingslog
 * (Schicht S2) und kommt eigens. Hier steht nur, was für die Belastung des
 * Tages zählt: wie lang, wie anstrengend. Daraus entsteht die Session-Last
 * nach der sRPE-Methode (Foster et al.), siehe `domain/diary.ts`.
 */
const diarySessionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['strength', 'endurance', 'sport', 'mobility', 'other']).default('other'),
  durationMin: z.number().int().min(1).max(600),
  /**
   * Session-RPE 1–10 (Borg CR-10). Ganze Zahlen — Zehntel wären Scheingenauigkeit.
   * Ab Version 48 null, wenn die Anstrengung ausdrücklich NICHT erfasst wurde
   * (`rpeNotRecorded`, etwa eine vergessene Einheit, die nach 3 h gesichert
   * wurde). Nie 0: eine fehlende Angabe ist keine leichte Einheit. Ohne RPE
   * gibt es keine Session-Last (`domain/diary.ts`).
   */
  rpe: z.number().int().min(1).max(10).nullable(),
  /** Kennzeichen «RPE nicht erfasst» (ab Version 48); nur zusammen mit `rpe: null`. */
  rpeNotRecorded: z.literal(true).optional(),
  note: z.string().max(200).default(''),
  /**
   * Fueling während der Einheit (Schicht S4, Ausbau 26.09.2026). Alles
   * freiwillig; leer heisst «nicht erfasst», nicht «nichts gegessen».
   */
  /** Kohlenhydrate während der Einheit, in Gramm. */
  carbsG: finite.min(0).max(1000).nullish(),
  /** Getrunken während der Einheit, in Millilitern. */
  fluidMl: finite.min(0).max(15000).nullish(),
  /** Magen-Darm-Beschwerden: 0 keine, 1 leicht, 2 deutlich, 3 stark. Selbstauskunft. */
  giScore: z.number().int().min(0).max(3).nullish(),
  /** Körpergewicht vor und nach der Einheit, für die Schweissrate. */
  massBeforeKg: finite.min(20).max(400).nullish(),
  massAfterKg: finite.min(20).max(400).nullish(),
  /** Energie in der Einheit: 1 leer … 5 voll. Selbstauskunft (Fuel Stufe 2). */
  energyFeel: z.number().int().min(1).max(5).nullish(),
  /**
   * Ergebnis der Einheit (ab Version 46, `domain/workoutResult.ts`): Runden
   * (Rundenuhr, AMRAP), Wiederholungen gesamt, Strecke in Metern. Gemessen
   * vorausgefüllt, im Abschluss korrigierbar. Leer = nicht erfasst.
   */
  rounds: z.number().int().min(0).max(1000).nullish(),
  reps: z.number().int().min(0).max(100000).nullish(),
  distanceM: finite.min(0).max(1_000_000).nullish(),
})

/**
 * Ein Tagebucheintrag: ein Tag, ein Eintrag (Schicht S1 aus docs/ausbau.md).
 *
 * WAS HIER STEHT UND WAS NICHT. Gewicht, Schlaf, Energie, Stress, Muskelkater,
 * Schritte, Einheiten, Adhärenz. Das ist der Client-Tracker ohne Ernährung —
 * die Zahlen, die den nächsten Testtag lesbar machen und die tägliche
 * Gewohnheit tragen.
 *
 * NICHT hier: Verletzung, Schmerzgrad, Zyklus, Libido, Körperbild, Blutdruck,
 * Ruhepuls, HRV. Das sind Gesundheitsdaten nach Art. 9 DSGVO und gehören in
 * die getrennte Gesundheitsschicht (S5) mit eigener Einwilligung — nie in
 * dieselbe Zeile wie ein Trainingstag.
 *
 * JEDES FELD IST FREIWILLIG. Ein leeres Feld heisst «nicht erfasst», nie
 * null Stunden Schlaf (§89: leer ist nicht 0). Der Eintrag existiert schon,
 * wenn nur ein Feld gefüllt ist.
 */
const diaryEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  weightKg: finite.min(20).max(400).nullable().default(null),
  sleepHours: finite.min(0).max(24).nullable().default(null),
  sleepQuality: scale5.nullable().default(null),
  energy: scale5.nullable().default(null),
  stress: scale5.nullable().default(null),
  soreness: scale5.nullable().default(null),
  steps: z.number().int().min(0).max(200000).nullable().default(null),
  /** Wie gut der Plan eingehalten wurde — Selbstauskunft, 1–5. */
  adherence: scale5.nullable().default(null),
  sessions: z.array(diarySessionSchema).max(6 * MERGE_ROOM).default([]),
  note: z.string().max(500).default(''),
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Die Tagesregel (ab Version 54): je Tag und Feld, welche Einträge gelten und welche abgelöst sind (`domain/syncDay.ts`).
 * `diary` zeigt, was daraus folgt. `null`: Dieses Gerät hat seine Tage aus der Zeit davor noch nicht mit dem Konto
 * verglichen; bis dahin entstehen keine Listen (`docs/sync/TAGESREGEL.md`).
 */
const dayListsSchema = z.record(
  z.string().max(120),
  z.object({
    live: z.array(z.object({ id: z.string().min(1).max(80), v: z.unknown().transform((v): unknown => v ?? null), fresh: z.literal(true).optional() })),
    over: z.array(z.string().max(80)),
  }),
)
const daysSchema = z.record(dayString, dayListsSchema)
/** Die Listen aus einer Zeile des Kontos; `null` = unlesbar. */
export const parseDayLists = (raw: unknown): z.infer<typeof dayListsSchema> | null => dayListsSchema.safeParse(raw).data ?? null
/** Ob der Bestand diesen Tagebuchtag annimmt. */
export const isDiaryDay = (raw: unknown): boolean => diaryEntrySchema.safeParse(raw).success

/**
 * Welche freiwilligen Felder dieser Athlet im Tagebuch sehen will.
 *
 * DER MECHANISMUS AUS ETAPPE 0: ein Einsteiger darf nie vierzig Felder sehen.
 * Der Kern (Gewicht, Schlaf, Energie, Einheiten) steht immer; alles andere
 * schaltet man einzeln dazu und sieht es sonst nicht. Wer nie mehr als
 * Gewicht und Schlaf einträgt, sieht nie mehr als zwei Felder.
 */
/**
 * Ein Arbeitssatz im Trainingslog (Schicht S2).
 *
 * Gewicht, Wiederholungen, RIR — mehr nicht. Kein Tempo, kein Pausenfeld,
 * keine «geplanten» Werte: das Log hält fest, was war. Ein Plan ist etwas
 * anderes und steht nicht im Bestand (§81).
 */
/**
 * Satzart: Aufwärmsatz oder Drop-Satz. Fehlt das Feld, ist es ein Arbeitssatz —
 * so bleiben alle Sätze vor Version 43 und alle Stellen, die Sätze bauen,
 * gültig, ohne dass jede ein «work» mitschreiben muss.
 */
const setKindSchema = z.enum(['warmup', 'drop']).optional()

/**
 * Bewegungsdaten eines Kamerasatzes (ab Version 49, R12.9,
 * `domain/motionRecord.ts`, Format in docs/r12/bewegungsdaten.md).
 *
 * NUR VERDICHTETE ZAHLEN: kein Video, kein Bild, keine Bild-für-Bild-Punkte.
 * Je Wiederholung eine Zeile (höchstens {@link MOTION_REP_DETAIL_MAX}), je
 * Satz die Kennzahlen. Ältere Sätze verlieren die Zeilen je Wiederholung
 * (`compactWorkoutsMotion`), die Satzkennzahlen bleiben. «Nicht gemessen» ist
 * null, nie 0. Kurze Schlüssel, weil jeder Satz im Gerätespeicher liegt.
 *
 * Kennungen von Merkmalen, Winkeln und Gründen sind bewusst freie Zeichen-
 * ketten: kommt ein neues Merkmal dazu, bleibt ein älterer Stand lesbar.
 */
const motionRepSchema = z.object({
  /** `Rep.index` des Zählers. */
  i: z.number().int().min(0).max(999),
  /** Beginn relativ zum Beginn der ersten Wiederholung, s. */
  t: finite.min(0).max(36000),
  /** Dauer Beginn → Zählung, erster Weg, Rückweg (s); null ohne belastbare Zeit. */
  d: finite.min(0).max(600).nullable().default(null),
  p1: finite.min(0).max(600).nullable().default(null),
  p2: finite.min(0).max(600).nullable().default(null),
  /** Bewegungsumfang, Ausgangs- und Umkehrwert der Zählgröße (Einheit des Satzes). */
  rom: finite.min(-1000).max(1000),
  top: finite.min(-1000).max(1000),
  bot: finite.min(-1000).max(1000),
  /** Weitere Winkel: kleinster und größter Wert in der Wiederholung. */
  ang: z.record(z.string().max(30), z.tuple([finite, finite])).optional(),
  /** Relatives Tempo im Rückweg (Einheit/s); null ohne belastbare Zeit. */
  v: finite.min(-100000).max(100000).nullable().default(null),
  /** Messqualität: Bilder, mittlere Sichtbarkeit, erkannte Ansicht und ihr Anteil. */
  q: z
    .object({
      f: z.number().int().min(0).max(100000),
      vis: finite.min(0).max(1).nullable(),
      /** «oblique» seit R12.2b, noch innerhalb von Version 49 (unveröffentlicht, main steht auf 42): nur erweitert, bestehende v49-Daten bleiben gültig. */
      view: z.enum(['side', 'front', 'oblique', 'unclear']),
      vs: finite.min(0).max(1),
      /**
       * Perspektivstufe der Wiederholung (R12.19a, `motionModels/types.PerspectiveStage`), noch
       * innerhalb von Version 49 (unveröffentlicht): optional, fehlt in älteren Daten. Bei
       * `eingeschraenkteZusatzwerte` (schräg gezählt) sind die Positionsmerkmale `ft` entfallen (null).
       */
      ps: z.enum(['zuverlaessig', 'eingeschraenkteZusatzwerte', 'eingeschraenktBeobachtbar', 'nichtBewertbar']).optional(),
    })
    .nullable()
    .default(null),
  /** Anteil erfüllter, messbarer Pflichtmerkmale (0..1); null ohne Bewegungsmodell. */
  ful: finite.min(0).max(1).nullable().default(null),
  /** Beobachtete Positionsmerkmale: 1 ja, 0 nein, null nicht messbar. */
  ft: z.record(z.string().max(30), z.union([z.literal(0), z.literal(1)]).nullable()).optional(),
  /** Erkennung unterbrochen: Lücke länger als die Glättung überbrückt. */
  gap: z.literal(true).optional(),
})

const motionStatSchema = z.object({ mean: finite, sd: finite.min(0).nullable(), min: finite, max: finite })

const motionSetSchema = z.object({
  /** Fassung des Formats. Eine neue Fassung bekommt eine Migration. */
  v: z.literal(1),
  id: z.string().min(1).max(60),
  /** Satzende (ISO). */
  at: isoDate,
  /** Kameraregel (`data/cameraExercises.ts`). */
  rule: z.string().min(1).max(60),
  unit: z.enum(['deg', 'percent']),
  /** Fassung von Zählung und Verdichtung (`MOTION_ALGO_VERSION`); verglichen wird nur Gleiches. */
  algo: z.string().min(1).max(20),
  /** Posenmodell mit Prüfsummenanfang, z. B. `pose_landmarker_lite/59929e1d`. */
  model: z.string().max(60).nullable().default(null),
  /** Entwicklungsstufe und Eignung des Bewegungsmodells zum Messzeitpunkt. */
  stage: z.number().int().min(0).max(6).nullable().default(null),
  suit: z.enum(['suitable', 'limited']).nullable().default(null),
  /** Tatsächliche Verarbeitungsrate (Bilder mit Winkel je s) und Rauschen des Rohwinkels. */
  fps: finite.min(0).max(1000).nullable().default(null),
  noise: finite.min(0).max(1000).nullable().default(null),
  /** Von der Kamera gezählt; Korrektur von Hand (−/+). */
  counted: z.number().int().min(0).max(1000),
  adjust: z.number().int().min(-1000).max(1000).default(0),
  /** Aufstellhilfe erfüllt. */
  setup: z.boolean().default(false),
  /** Was `p1`/`p2` sind: exzentrisch zuerst, konzentrisch zuerst, oder ohne Richtung (null). */
  order: z.enum(['ecc-con', 'con-ecc']).nullable().default(null),
  /** Wiederholungen und davon mit belastbarer Zeit. */
  n: z.number().int().min(0).max(1000),
  nt: z.number().int().min(0).max(1000),
  dur: motionStatSchema.nullable().default(null),
  vel: motionStatSchema.nullable().default(null),
  /** Schnellste und langsamste Wiederholung nach Tempo (`i`). */
  fast: z.number().int().min(0).max(999).nullable().default(null),
  slow: z.number().int().min(0).max(999).nullable().default(null),
  /** Tempoverlust gegen den Messfehler (`cameraVelocityLoss`). */
  loss: z.object({ pct: finite, band: finite.min(0).nullable(), noise: z.boolean() }).nullable().default(null),
  rom: motionStatSchema.nullable().default(null),
  /** Umfang zweite gegen erste Hälfte (je `k` Wiederholungen, mindestens drei), mit 95-%-Band aus der Streuung im Satz. */
  romCh: z.object({ d: finite, band: finite.min(0), beyond: z.boolean(), k: z.number().int().min(1).max(500) }).nullable().default(null),
  /** Variationskoeffizient (%) von Dauer und Umfang; null unter drei Werten. */
  cv: z.object({ dur: finite.min(0).nullable(), rom: finite.min(0).nullable() }).default(() => ({ dur: null, rom: null })),
  /** Messzuverlässigkeit des Satzes. */
  qual: z
    .object({
      vis: finite.min(0).max(1).nullable(),
      view: z.enum(['side', 'front', 'oblique', 'unclear']).nullable(),
      vs: finite.min(0).max(1).nullable(),
      frames: z.number().int().min(0).max(100000).nullable(),
    })
    .nullable()
    .default(null),
  /** Nicht gezählte Zyklen je Grund. */
  skip: z
    .object({ rej: z.record(z.string().max(40), z.number().int().min(0).max(1000)), una: z.record(z.string().max(40), z.number().int().min(0).max(1000)) })
    .default(() => ({ rej: {}, una: {} })),
  /** Links-rechts je Merkmal (R12.6), nur über der Unsicherheit beider Seiten «beyond». */
  lr: z
    .array(z.object({ id: z.string().max(60), unit: z.string().max(10), l: finite, r: finite, d: finite, u: finite.min(0), beyond: z.boolean() }))
    .max(MOTION_FEATURE_MAX)
    .default([]),
  /** Merkmale je Satz verdichtet: Mittel, Streuung, mittlere Unsicherheit und Qualität. */
  feat: z
    .array(
      z.object({
        id: z.string().max(60),
        unit: z.string().max(10),
        side: z.enum(['L', 'R']).optional(),
        n: z.number().int().min(1).max(1000),
        m: finite,
        sd: finite.min(0).nullable(),
        u: finite.min(0),
        q: finite.min(0).max(1),
      }),
    )
    .max(MOTION_FEATURE_MAX)
    .default([]),
  reps: z.array(motionRepSchema).max(MOTION_REP_DETAIL_MAX).default([]),
  /** Zeilen je Wiederholung wurden zugunsten des Speichers entfernt. */
  cmp: z.literal(true).optional(),
})

export const workoutSetSchema = z.object({
  id: z.string().min(1),
  /** Ab Version 50 null: kein Gewicht erfasst. Eine 0 ist eine eingetragene 0. */
  weightKg: finite.min(0).max(1000).nullable(),
  /**
   * Wiederholungen. Ab Version 45 null bei einem Satz auf Zeit oder Strecke
   * (Plank 60 s, Farmers Walk 40 m) — dann trägt `durationS` oder `distanceM`
   * den Satz. Ein Satz ohne alle drei entsteht nicht (`domain/setLog.ts`,
   * Import, Editor).
   */
  reps: z.number().int().min(1).max(300).nullable(),
  /** Dauer des Satzes in Sekunden (ab Version 45). */
  durationS: z.number().int().min(1).max(36000).nullable().optional(),
  /** Strecke des Satzes in Metern (ab Version 45). */
  distanceM: finite.min(1).max(100000).nullable().optional(),
  /** Reps in Reserve, 0–5. Null: nicht eingeschätzt — dann rechnet der e1RM mit 0. */
  rir: z.number().int().min(0).max(5).nullable().default(null),
  /**
   * Mehr als 5 Wiederholungen in Reserve (ab Version 52); `rir` bleibt dann
   * null. Ein eigenes Feld, damit eine ältere App den Satz nicht als ungültig
   * aussortiert. Solche Sätze bekommen keine e1RM-Schätzung.
   */
  rirOver5: z.boolean().optional().catch(undefined),
  /**
   * Satzart (ab Version 43). Aufwärmsätze zählen weder ins Volumen noch in den
   * e1RM; ein Drop-Satz ist ein Arbeitssatz mit reduzierter Last direkt danach.
   */
  kind: setKindSchema,
  /**
   * Bewegungsdaten, wenn die Kamera mitgezählt hat (ab Version 49). Eine
   * beschädigte Zusammenfassung fällt allein weg (`catch`) — sie darf nie den
   * Satz oder das Training kosten, das nur ganz oder gar nicht geladen wird.
   */
  motion: motionSetSchema.optional().catch(undefined),
})

const workoutExerciseSchema = z.object({
  id: z.string().min(1),
  /** Kennung aus `data/exercises.ts` oder 'custom' für eine freie Übung. */
  exerciseKey: z.string().min(1).max(60),
  customName: z.string().max(80).default(''),
  sets: z.array(workoutSetSchema).max(MAX_SETS_PER_EXERCISE).default([]),
})

/**
 * Eine Trainingseinheit mit Sätzen.
 *
 * Sie steht NEBEN den Tagebuch-Einheiten und ist mit ihnen über
 * `diarySessionId` verbunden: trägt sie Dauer und RPE, entsteht daraus die
 * Session-Last im Tagebuch — an genau einer Stelle, nicht an zweien.
 */
const workoutSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  day: dayString,
  title: z.string().max(60).default(''),
  exercises: z.array(workoutExerciseSchema).max(20).default([]),
  durationMin: z.number().int().min(1).max(600).nullable().default(null),
  rpe: z.number().int().min(1).max(10).nullable().default(null),
  diarySessionId: z.string().nullable().default(null),
  note: z.string().max(500).default(''),
  /** Woher die Einheit stammt: in der App erfasst oder aus Strong/Hevy übernommen (ab Version 43). */
  origin: z.enum(['strong', 'hevy']).optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Trainingsblock (Training Engine, docs/training-engine.md): ein übernommener
 * Plan mit Startdatum, den der Trainer ändern darf. Jede Änderung trägt einen
 * Grund. Die Dosierungen stammen aus Regeln des Registers (ruleId, Version);
 * der Block speichert sie als Momentaufnahme, damit eine spätere Regeländerung
 * einen laufenden Block nicht stillschweigend umschreibt.
 */
const planIntensitySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hr_percent_max'), min: finite, max: finite }),
  z.object({ type: z.literal('rpe'), min: finite, max: finite }),
  z.object({ type: z.literal('percent_1rm'), min: finite, max: finite }),
  z.object({ type: z.literal('max_effort') }),
])
/**
 * Supersatz (ab Version 44): Übungen derselben Gruppe wechseln sich Satz um
 * Satz ab, die Pause kommt erst nach der Runde. Fehlt das Feld, steht die
 * Übung für sich.
 */
const supersetSchema = z.enum(['A', 'B', 'C', 'D', 'E', 'F']).optional()

/** Auch die Plandatei prüft damit (`domain/planFile.ts`): sie trägt genau, was der Bestand trägt. */
export const planPartSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('interval'), modality: z.enum(['run', 'bike', 'row', 'ski', 'mixed']), repetitions: z.number().int().min(1).max(100), workSeconds: z.number().int().min(1).max(7200), recoverySeconds: z.number().int().min(0).max(7200), intensity: planIntensitySchema }),
  z.object({ type: z.literal('sprint_repeats'), sets: z.number().int().min(1).max(20), repetitions: z.number().int().min(1).max(50), distanceM: z.number().int().min(1).max(1000), maxRecoverySeconds: z.number().int().min(0).max(600) }),
  z.object({ type: z.literal('strength'), exerciseKey: z.string().nullable(), sets: z.number().int().min(1).max(20).nullable(), reps: z.number().int().min(1).max(100).nullable(), maxRepsPerSet: z.number().int().min(1).max(100).nullable(), loadTarget: planIntensitySchema }),
  z.object({ type: z.literal('jumps'), note: z.literal('plyometric') }),
  /** Eigene Übung einer eigenen Einheit: Name als Momentaufnahme, Last als Freitext des Menschen. */
  z.object({ type: z.literal('exercise'), exerciseKey: z.string().max(60).nullable().default(null), name: z.string().min(1).max(60), sets: z.number().int().min(1).max(20), reps: z.number().int().min(1).max(100).nullable().default(null), load: z.string().max(30).default(''), superset: supersetSchema }),
  /**
   * Position eines Bibliotheksplans (Programm-Seed v4): Übung der
   * Übungsdatenbank mit Dosis als Momentaufnahme. `ruleId` ist die
   * Methodenregel, in deren Grenzen die Dosis liegen muss (auch nach einer
   * Anpassung); `reps` bleibt Text, weil der Seed Spannen und Einheiten trägt.
   */
  z.object({
    type: z.literal('library_exercise'),
    exerciseId: z.string().min(1).max(60),
    name: z.string().min(1).max(120),
    sets: z.number().int().min(1).max(20).nullable(),
    reps: z.string().max(40).nullable(),
    rpe: finite.min(1).max(10).nullable(),
    restS: z.number().int().min(0).max(1200).nullable(),
    intensity: z.string().max(40).nullable().default(null),
    intent: z.string().max(40),
    role: z.enum(['primary', 'accessory']),
    ruleId: z.string().max(40).nullable(),
    note: z.string().max(200).default(''),
    superset: supersetSchema,
  }),
  z.object({
    type: z.literal('library_conditioning'),
    modality: z.string().max(40),
    description: z.string().max(200),
    durationMin: finite.min(0).max(600).nullable(),
    distance: z.string().max(40).nullable(),
    zone: z.string().max(80).nullable(),
    note: z.string().max(200).default(''),
  }),
])
const plannedSessionSchema = z.object({
  id: z.string().min(1).max(80),
  /** 1 = Montag … 7 = Sonntag. */
  day: z.number().int().min(1).max(7),
  /** Ab welcher Blockwoche die Einheit gilt (Vorlagen mit Phasen); bis `weekTo`, leer = bis zum Blockende. */
  weekFrom: z.number().int().min(1).max(26).default(1),
  weekTo: z.number().int().min(1).max(26).nullable().default(null),
  /** `rule` = Dosierung aus einer Regel des Registers; `open` = Vorlage nennt Absicht und Dauer, aber keine belegte Dosis. */
  kind: z.enum(['rule', 'open', 'own', 'library']).default('rule'),
  /** Eigene Einheiten (`own`): Name und Notiz stammen vom Menschen, nicht aus einer Regel. */
  title: z.string().max(60).default(''),
  note: z.string().max(200).default(''),
  ruleId: z.string().min(1).max(60).nullable().default(null),
  ruleVersion: z.string().min(1).max(20).nullable().default(null),
  primaryIntent: z.string().min(1).max(40),
  evidenceStrength: z.enum(['HIGH', 'MODERATE', 'LOW', 'EMERGING', 'INSUFFICIENT']).nullable().default(null),
  evidenceSpecificity: z.enum(['DIRECT', 'RELATED', 'GENERAL', 'EXTRAPOLATED']).nullable().default(null),
  plannedDurationMin: z.number().int().min(1).max(600).nullable().default(null),
  highIntensity: z.boolean().default(false),
  blocks: z.array(planPartSchema).max(12).default([]),
  retestMetric: z.string().max(80).default(''),
  coachModified: z.boolean().default(false),
  coachModificationReason: z.string().max(200).nullable().default(null),
  removed: z.boolean().default(false),
  /** Uhrzeit der Einheit (ab Version 47), gilt für alle ihre Termine; fehlt = Standard des Blocks bzw. ganztägig. */
  time: timeString.nullable().optional(),
})
/**
 * Ein erfasster Satz im Session Player. `part` ist die Position der Übung in
 * der Einheit; `exerciseId` die Übung, die wirklich gemacht wurde (nach einem
 * Ersatz die Ersatzübung). Welche Felder es gibt, sagt der Parametervertrag
 * der Übung (`parameters` der Übungsdatenbank).
 */
const planSetLogSchema = z.object({
  part: z.number().int().min(0).max(11),
  exerciseId: z.string().max(60).nullable(),
  name: z.string().min(1).max(120),
  set: z.number().int().min(1).max(MAX_SETS_PER_EXERCISE),
  reps: z.number().int().min(0).max(300).nullable().default(null),
  weightKg: finite.min(0).max(1000).nullable().default(null),
  rir: z.number().int().min(0).max(10).nullable().default(null),
  rpe: finite.min(1).max(10).nullable().default(null),
  durationS: z.number().int().min(0).max(36_000).nullable().default(null),
  distanceM: z.number().int().min(0).max(100_000).nullable().default(null),
  kind: setKindSchema,
})
const planSwapSchema = z.object({
  part: z.number().int().min(0).max(11),
  from: z.string().max(60),
  to: z.string().max(60),
  toName: z.string().min(1).max(120),
})
const planCompletionSchema = z.object({
  sessionId: z.string().min(1).max(80),
  day: dayString,
  durationMin: z.number().int().min(1).max(600),
  rpe: z.number().int().min(1).max(10),
  diarySessionId: z.string().nullable().default(null),
  /** Mittel und Höchstwert des Pulses der Einheit (Pulsgurt oder Handeingabe), nur lokal. */
  avgHr: z.number().int().min(30).max(230).nullable().default(null),
  maxHr: z.number().int().min(30).max(230).nullable().default(null),
  /** Rückmeldung nach der Einheit: 1 deutlich zu leicht … 3 passend … 5 deutlich zu schwer (Gesamtmaster v3 §11.1). */
  feedback: z.number().int().min(1).max(5).nullable().default(null),
  /** Schmerz während der Einheit: sperrt jede Steigerung (keine Diagnose, nur ein Halt). */
  pain: z.boolean().default(false),
  /**
   * Geplanter Termin der Einheit, wenn sie verschoben erledigt wurde (`day` ist
   * dann der Tag, an dem trainiert wurde). Leer: geplant und erledigt am selben Tag.
   */
  planDay: dayString.nullable().default(null),
  /** Satz-Log: was je Satz wirklich war. Leere Felder heißen «nicht erfasst», nie 0. */
  sets: z.array(planSetLogSchema).max(MAX_SETS_PER_SESSION).default([]),
  /** Übungen, die in dieser Einheit ersetzt wurden (nur heute). */
  swaps: z.array(planSwapSchema).max(12).default([]),
  /**
   * Ergebnis der Einheit (ab Version 47), gleiche Grenzen wie an der
   * Tagebuch-Einheit (Version 46, `domain/workoutResult.ts`): Runden,
   * Wiederholungen gesamt, Strecke in Metern. Leer = nicht erfasst.
   */
  rounds: z.number().int().min(0).max(1000).nullish(),
  reps: z.number().int().min(0).max(100000).nullish(),
  distanceM: finite.min(0).max(1_000_000).nullish(),
})
/**
 * Eine übernommene Anpassung eines Bibliotheksplans: was sich änderte, unter
 * welcher Regel, auf wessen Wunsch. Die Änderungen stehen als Liste, damit die
 * Vorversion rekonstruierbar bleibt — nichts wird stillschweigend überschrieben.
 */
const planAdjustmentSchema = z.object({
  id: z.string().min(1).max(80),
  at: isoDate,
  /** Ausgangsversion → neue Version. */
  fromVersion: z.number().int().min(1).max(999),
  toVersion: z.number().int().min(1).max(999),
  /** `substitution`: Übung im Training ersetzt, für die folgenden Einheiten übernommen. */
  source: z.enum(['feedback', 'manual', 'substitution']),
  /** Wunsch in Prozent (−30 … +30); bei Feedback die abgeleitete Richtung. */
  intentPct: z.number().int().min(-30).max(30),
  changes: z
    .array(z.object({ sessionId: z.string().max(80), part: z.number().int().min(0).max(12), field: z.enum(['sets', 'rpe', 'reps', 'durationMin', 'exercise']), from: z.string().max(120), to: z.string().max(120), ruleId: z.string().max(40).nullable() }))
    .max(400),
})
/**
 * Eigene Planvorlage (Trainingsbereich Etappe 12): ein Plan als Datei (`kydon-plan`,
 * siehe domain/planFile.ts), mit Versionen. Wer unter demselben Namen erneut
 * speichert, legt eine neue Version an; die letzten fünf bleiben.
 */
/** Eigene Übung der Übungsbibliothek (Trainingsbereich Etappe 15): Name und Muskelgruppe vom Menschen. */
const customExerciseSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(60),
  muscle: z.enum(['legs', 'glutes', 'calves', 'back', 'lower_back', 'chest', 'shoulders', 'neck', 'biceps', 'triceps', 'core', 'full_body', 'cardio']).nullable().default(null),
})
const planTemplateVersionSchema = z.object({
  version: z.number().int().min(1).max(9999),
  savedAt: isoDate,
  /** Ein Plan als Datei ist klein (60 Einheiten etwa 15 KB); die Grenze schützt den lokalen Speicher. */
  content: z.string().min(2).max(60_000),
})
const planTemplateSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(60),
  weeks: z.number().int().min(1).max(26),
  versions: z.array(planTemplateVersionSchema).min(1).max(5),
})
/** [von, bis] einer eigenen Grenze; die fachliche Prüfung macht `cleanBounds`. */
const ownRangeSchema = z.tuple([finite, finite])
const ownBoundEntrySchema = z.object({
  sets: ownRangeSchema.optional(),
  reps: ownRangeSchema.optional(),
  durationMin: ownRangeSchema.optional(),
})

const trainingBlockSchema = z.object({
  eintrag: stampsSchema,
  id: z.string().min(1),
  /** `null` bei eigenen Plänen einer Sportart ohne Pilotfamilie. */
  family: z.enum(['combat_grappling', 'combat_striking', 'hybrid']).nullable(),
  name: z.string().max(60).default(''),
  disciplineId: z.string().max(60).nullable().default(null),
  phase: z.enum(['GPP', 'BUILD', 'SPECIFIC', 'TAPER', 'TRANSITION']),
  startDay: dayString,
  weeks: z.number().int().min(1).max(26),
  retestMetrics: z.array(z.string().max(80)).max(8).default([]),
  /** Aus welcher Vorlage der Block stammt (`planTemplates`), sonst berechnet oder eigen. */
  templateId: z.string().max(60).nullable().default(null),
  /** Wettkampftermin, auf den der Block zuläuft; nur Orientierung für den Start. */
  eventDay: dayString.nullable().default(null),
  /** Zuweisung des Trainers, aus der der Block stammt (Server `plan_assignments`); sonst `null`. */
  assignmentId: z.string().uuid().nullable().default(null),
  sessions: z.array(plannedSessionSchema).max(100).default([]),
  completions: z.array(planCompletionSchema).max(600 * MERGE_ROOM).default([]),
  /** Bibliotheksplan, aus dem der Block stammt (`PLN_…`, Programm-Seed v4), mit Seed-Version. */
  libraryPlanId: z.string().max(60).nullable().default(null),
  libraryVersion: z.string().max(20).nullable().default(null),
  /** Planversion: 1 beim Übernehmen, +1 je übernommener Anpassung. */
  planVersion: z.number().int().min(1).max(999).default(1),
  adjustments: z.array(planAdjustmentSchema).max(40).default([]),
  /**
   * Verschobene Termine einzelner Einheiten (Kalender): die Einheit, die am
   * geplanten Tag `from` stand, liegt jetzt auf `to`. Gilt nur für diesen einen
   * Termin; die Serie bleibt. Ohne Grund — der Athlet plant seine Woche selbst.
   * Ab Version 47 kann ein Eintrag auch nur die Uhrzeit dieses Termins ändern
   * (`to` = `from`, `time` gesetzt); `time: null` heißt «an diesem Tag ohne Uhrzeit».
   */
  moves: z.array(z.object({ sessionId: z.string().min(1).max(80), from: dayString, to: dayString, at: isoDate, time: timeString.nullable().optional() })).max(400 * MERGE_ROOM).default([]),
  /**
   * `paused` (ab Version 51): läuft gerade nicht, ist aber nicht abgeschlossen.
   * Entsteht nur durch eine Wahl des Menschen, etwa wenn nach einem Abgleich
   * zwei Pläne laufen. Der Abgleich selbst schließt oder pausiert nie.
   */
  status: z.enum(['active', 'paused', 'closed']).default('active'),
  /**
   * Rotation statt Wochentage (ab Version 44): Die Einheiten folgen einander
   * in ihrer Reihenfolge (`day` ist dann die Stelle in der Reihe), egal an
   * welchem Wochentag trainiert wird. Fehlt das Feld, gelten die Wochentage.
   */
  rotation: z.boolean().optional(),
  /** Standard-Uhrzeit aller Einheiten des Blocks (ab Version 47); fehlt = ganztägig. */
  defaultTime: timeString.nullable().optional(),
  /**
   * Erinnerung am Trainingstag (ab Version 47): `leadMin` Minuten vor der
   * Uhrzeit des Termins; Termine ohne Uhrzeit um `dayAt`. Fehlt = keine
   * Erinnerung. Wie sie ankommt (Push oder nur bei offener App), steht in
   * docs/kalender-erinnerung.md.
   */
  reminder: z.object({ leadMin: z.number().int().min(0).max(720), dayAt: timeString }).nullable().optional(),
  /**
   * Eigene Grenzen je Position für die Anpassung eigener Pläne (ab Version 48,
   * `domain/ownAdaptation.ts`, bereinigt mit `cleanBounds`). Schlüssel
   * «Einheit:Position», je Feld [von, bis]. Fehlt = Kappung ohne Regel.
   * Bis Version 47 lag das auf dem Gerät (`kydon.ownBounds.v1`) und wird beim
   * ersten Laden übernommen (`lib/store/legacySettings.ts`).
   */
  ownBounds: z.record(z.string().max(100), ownBoundEntrySchema).optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Eine Entscheidung im Decision-Log (Schicht S3).
 *
 * Aus dem Coach-System v4: Anlass, Bereich, Beobachtung, Entscheidung,
 * Begründung, erwartete Wirkung, Überprüfungsdatum, tatsächliche Wirkung,
 * Status. Dazu — und das kann Excel nicht — die MESSGRÖSSE, an der sich die
 * Entscheidung messen lassen will: ein Tagebuchfeld, der e1RM einer Übung
 * oder ein Test. Daraus rechnet die App die Wirkung gegen die Schwankung.
 *
 * ALLE TEXTE KOMMEN VOM MENSCHEN. Die App füllt kein Feld vor, das eine
 * Aussage enthält; sie schlägt keinen Anlass vor, den es nicht als Signal
 * gab, und keine Entscheidung je (§81). Sie hält fest, was jemand
 * entschieden hat — und rechnet nach, was danach geschah.
 */
export const DECISION_TRIGGERS = [
  'sleep_below_baseline',
  'energy_below_baseline',
  'stress_above_baseline',
  'weight_change_fast',
  'adherence_low',
  'plateau',
  'data_thin',
  'test_result',
  'competition',
  'other',
] as const
export const DECISION_AREAS = ['nutrition', 'training', 'cardio', 'recovery', 'competition', 'organisation', 'other'] as const

const decisionMetricSchema = z.object({
  kind: z.enum(['diary', 'exercise', 'test']),
  key: z.string().min(1).max(80),
})

const decisionSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  decidedOn: dayString,
  trigger: z.enum(DECISION_TRIGGERS).default('other'),
  area: z.enum(DECISION_AREAS).default('other'),
  observation: z.string().max(600).default(''),
  decision: z.string().max(600),
  rationale: z.string().max(600).default(''),
  expected: z.string().max(600).default(''),
  reviewOn: dayString.nullable().default(null),
  actual: z.string().max(600).default(''),
  status: z.enum(['open', 'reviewed', 'discarded']).default('open'),
  metric: decisionMetricSchema.nullable().default(null),
  createdAt: isoDate,
  updatedAt: isoDate,
  reviewedAt: isoDate.nullable().default(null),
})

/** Schwellen des Cockpits — Parameter, die ein Mensch setzt (v4: Athleten-Profil). */
const cockpitThresholdsSchema = z.object({
  sleepDropPct: finite.min(1).max(60).default(15),
  energyDropPct: finite.min(1).max(60).default(15),
  stressRisePct: finite.min(1).max(100).default(25),
  weightChangePctWeek: finite.min(0.1).max(5).default(1),
  adherenceBelow: finite.min(1).max(5).default(4),
  minCompletenessPct: finite.min(0).max(100).default(70),
})

/**
 * Eine Position einer Mahlzeit (Schicht S4).
 *
 * Die Nährwerte je 100 g stehen IN der Position, nicht nur als Verweis: ein
 * Eintrag von Open Food Facts kann sich dort ändern oder verschwinden, und
 * ein Kern-Eintrag kann in einer späteren Version korrigiert werden. Was
 * jemand gegessen hat, darf sich rückwirkend nicht ändern (§89).
 */
const mealItemSchema = z.object({
  id: z.string().min(1),
  /** Kennung im Kern (data/foods.ts), null bei Open Food Facts oder frei. */
  foodKey: z.string().max(80).nullable().default(null),
  name: z.string().min(1).max(160),
  source: z.enum(['core', 'off', 'custom']).default('custom'),
  grams: finite.min(0).max(5000),
  per100: z.object({
    kcal: finite.min(0).max(1000),
    protein: finite.min(0).max(100),
    fat: finite.min(0).max(100),
    carbs: finite.min(0).max(100),
    fiber: finite.min(0).max(100).default(0),
  }),
  barcode: z.string().max(20).nullable().default(null),
})

const mealSchema = z.object({
  eintrag: stampSchema,
  id: z.string().min(1),
  day: dayString,
  /** Pre/Intra/Post: an Einheiten gebunden, wie im Client-Tracker v4. */
  slot: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'pre', 'intra', 'post']).default('snack'),
  items: z.array(mealItemSchema).max(40).default([]),
  note: z.string().max(300).default(''),
  createdAt: isoDate,
  updatedAt: isoDate,
})

/** Selbstauskunft zum Aktivitätsniveau (PAL) — Parameter der Referenz, kein Ziel. */
const nutritionSettingsSchema = z.object({
  pal: finite.min(1.2).max(1.9).default(1.55),
  /**
   * Zielband der Gewichtsrate in % des Körpergewichts je Woche, vom Menschen
   * gesetzt (z. B. −0,7 bis −0,3 in einer Diät). Null: kein Ziel. Die App
   * schlägt kein Band vor — sie zeigt nur, ob der Trend darin liegt.
   */
  weightRateBand: z
    .object({ minPctWeek: finite.min(-2).max(2), maxPctWeek: finite.min(-2).max(2) })
    .refine((b) => b.minPctWeek <= b.maxPctWeek, 'min ≤ max')
    .nullish(),
})

export const DIARY_OPTIONAL_FIELDS = ['sleepQuality', 'stress', 'soreness', 'steps', 'adherence', 'note'] as const
export type DiaryOptionalField = (typeof DIARY_OPTIONAL_FIELDS)[number]
const diaryFieldSchema = z.enum(DIARY_OPTIONAL_FIELDS)

// =============================================================================
// Schicht S5: Gesundheit und Peak Week (Art. 9 DSGVO)
// =============================================================================
//
// WAS HIER ANDERS IST ALS IM REST DES BESTANDS. Diese Daten sind besondere
// Kategorien nach Art. 9 DSGVO. Daraus folgen drei Regeln, die der Code
// durchhalten muss und die docs/rechtspruefung-art9-mdr.md begruendet:
//
//   1. EINWILLIGUNG JE KATEGORIE, nicht pauschal. Ohne Einwilligung ist die
//      Kategorie in der Oberflaeche nicht vorhanden — nicht ausgegraut. Der
//      Widerruf loescht die Kategorie sofort und vollstaendig.
//   2. DIESE DATEN VERLASSEN DAS GERAET NICHT. Die Synchronisierung traegt
//      sie nicht mit (siehe stripHealth in src/lib/supabase/series.ts); der
//      Export enthaelt sie, denn er gehoert dem Nutzer (§32). Eine
//      Zweitschrift auf dem Server kommt erst mit Ende-zu-Ende-
//      Verschluesselung, und die ist nicht gebaut.
//   3. DIE APP BEWERTET NICHTS. Kein Grenzwert, keine Ampel, keine Triage,
//      keine Vorhersage. Ein Laborreferenzbereich steht nur da, wenn der
//      Nutzer ihn aus seinem Befund abgeschrieben hat — die App bringt
//      keinen mit. Das ist zugleich die Linie zur MDR (MDCG 2019-11):
//      speichern und darstellen ja, erkennen und einstufen nein.

/** Die Kategorien, fuer die einzeln eingewilligt wird. */
export const HEALTH_CATEGORIES = ['lab', 'symptoms', 'cycle', 'selfImage', 'meds', 'photos'] as const
export type HealthCategory = (typeof HEALTH_CATEGORIES)[number]

/**
 * Fassung des Einwilligungstextes. Aendert sich der Text, aendert sich die
 * Fassung — und die App fragt erneut, statt eine alte Zustimmung
 * weiterzuverwenden.
 */
export const HEALTH_CONSENT_VERSION = '2026-09-22'

/** Ab diesem Alter ist die Gesundheitsschicht freigeschaltet. */
export const HEALTH_MIN_AGE = 18

export const healthConsentSchema = z.object({
  category: z.enum(HEALTH_CATEGORIES),
  /** Null = nie erteilt. */
  grantedAt: isoDate.nullable().default(null),
  /** Zurueckgezogen am. Beim Widerruf werden die Eintraege der Kategorie geloescht. */
  withdrawnAt: isoDate.nullable().default(null),
  /** Welche Fassung des Textes angenommen wurde. */
  version: z.string().max(20).default(''),
  /**
   * Jede Zusage und jeder Widerruf, den dieses Gerät kennt, mit Kennung
   * (`domain/healthConsent.ts`). `knew`: Widerrufe, von denen die Zusage wusste.
   * `doubts`: warum sonst unklar ist, ob sie gilt. Die Felder oben sagen
   * dasselbe für ältere Fassungen; fehlen die Listen, gilt, was dort steht.
   */
  grants: z
    .array(z.object({ at: isoDate, version: z.string().max(20).default(''), knew: z.array(z.string()).default([]), doubts: z.array(z.string()).default([]) }))
    .optional(),
  withdrawals: z.array(z.object({ at: isoDate, grants: z.array(z.string()).default([]) })).optional(),
})
/** Unter welcher Zusage ein Eintrag entstand: die Kennung aus `consents[].grants`. Fehlt sie, stammt er aus einer älteren Fassung. */
const underGrant = z.string().max(40).optional().catch(undefined)

/** Phase des Zyklus — Selbstangabe, nie berechnet und nie vorhergesagt. */
export const CYCLE_PHASES = ['menstruation', 'follicular', 'ovulation', 'luteal', 'unknown'] as const

/**
 * Ein Laborwert, wie er im Befund steht.
 *
 * Der Referenzbereich ist ABGESCHRIEBEN, nicht mitgeliefert: Er gehoert dem
 * Labor, das gemessen hat, und unterscheidet sich zwischen Laboren. Eine App,
 * die eigene Bereiche mitbrachte oder Werte als «auffaellig» markierte,
 * wuerde interpretieren — und waere damit ein Medizinprodukt.
 */
const labEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  /** Kennung aus data/labMarkers.ts oder freier Text. */
  marker: z.string().min(1).max(60),
  value: finite.min(0).max(1_000_000),
  unit: z.string().max(20).default(''),
  refLow: finite.min(0).max(1_000_000).nullable().default(null),
  refHigh: finite.min(0).max(1_000_000).nullable().default(null),
  lab: z.string().max(80).default(''),
  // --- Praeanalytik: was den Wert erklaert, ohne ihn zu deuten -------------
  time: z.string().max(5).default(''),
  fasting: z.boolean().nullable().default(null),
  trainingDayBefore: z.boolean().nullable().default(null),
  cyclePhase: z.enum(CYCLE_PHASES).nullable().default(null),
  infection: z.boolean().nullable().default(null),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

/** Was erfasst werden kann. Eine Liste von Namen — keine Bedeutung, keine Schwelle. */
export const SYMPTOM_KEYS = [
  'nausea',
  'reflux',
  'bloating',
  'cramps',
  'stoolUrgency',
  'headache',
  'dizziness',
  'palpitations',
  'fever',
  'injury',
] as const

const symptomEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  /** Je Symptom eine Staerke 0–3 als Selbstangabe. Was fehlt, wurde nicht erfasst. */
  items: z
    .array(z.object({ key: z.enum(SYMPTOM_KEYS), severity: z.number().int().min(0).max(3) }))
    .max(SYMPTOM_KEYS.length)
    .default([]),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

const cycleEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  phase: z.enum(CYCLE_PHASES).default('unknown'),
  /** Blutungsstaerke 0–3, Selbstangabe. */
  bleeding: z.number().int().min(0).max(3).nullable().default(null),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Koerperbild und Libido — Selbstangaben auf einer Skala.
 *
 * Erfasst, nie bewertet. Diese Werte liegen nahe an der Essstoerungs- und
 * Sexualdiagnostik; die App zeichnet sie auf und sagt kein Wort dazu.
 */
const selfImageEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  bodyImage: z.number().int().min(1).max(10).nullable().default(null),
  libido: z.number().int().min(1).max(10).nullable().default(null),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Supplement oder Medikament als LISTE — ohne Wechselwirkungs- oder
 * Dosishinweis. Ein Hinweis waere eine Bewertung und damit ein
 * Medizinprodukt; die Dosis steht als Text des Nutzers da.
 */
const medEntrySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['supplement', 'medication']).default('supplement'),
  name: z.string().min(1).max(120),
  dose: z.string().max(60).default(''),
  from: dayString,
  to: dayString.nullable().default(null),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Posen eines Vergleichsfotos. Eine Liste von NAMEN, damit zwei Fotos
 * ueberhaupt vergleichbar sind — dieselbe Pose, derselbe Abstand, dasselbe
 * Licht. Keine Pose bedeutet etwas, keine wird bewertet.
 */
export const PHOTO_POSES = ['frontRelaxed', 'frontPose', 'backPose', 'sidePose', 'other'] as const
export type PhotoPose = (typeof PHOTO_POSES)[number]

/**
 * Obergrenze fuer ein Gesundheitsfoto — kleiner als {@link MAX_PHOTO_CHARS}
 * beim Belegbild, und zwar aus einem Grund, der nichts mit dem Geraet zu tun
 * hat: Diese Bilder gehen VERSCHLUESSELT auf den Server, und `health_entries`
 * laesst 256 KB je Zeile zu. Ein Chiffrat ist in Base64 rund ein Drittel
 * groesser als sein Klartext, also muss der Klartext deutlich darunter
 * bleiben. 160 000 Zeichen Data-URL sind rund 120 KB Bild und werden
 * verschluesselt zu rund 213 KB.
 */
export const MAX_HEALTH_PHOTO_CHARS = 160_000

/**
 * Ein Vergleichsfoto.
 *
 * DAS EMPFINDLICHSTE, was diese App speichert. Ein Koerperfoto ist ein
 * Gesundheitsdatum nach Art. 9 (Koerperbild) und faellt zugleich in die Naehe
 * der Essstoerungsdiagnostik. Deshalb gelten hier drei Regeln, die sonst
 * nirgends gelten:
 *
 *   1. NIE UNVERSCHLUESSELT. Auf dem Server liegt nur ein Chiffrat, das mit
 *      der Phrase des Nutzers geoeffnet wird (docs/rechtspruefung-art9-mdr.md
 *      §6). Ohne Zweitschrift bleibt das Bild auf dem Geraet.
 *   2. KEINE ERKENNUNG. Die App vermisst nichts, vergleicht nichts und
 *      schaetzt keinen Koerperfettanteil. Sie legt zwei Bilder nebeneinander
 *      und sagt kein Wort dazu (§81, §82).
 *   3. KEIN GESICHT NOETIG. Der Hinweis im Bildschirm sagt es; die App
 *      erkennt keine Gesichter und erzeugt keine biometrischen Merkmale —
 *      damit bleibt es ausserhalb der biometrischen Identifizierung.
 */
const photoEntrySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  pose: z.enum(PHOTO_POSES).default('frontRelaxed'),
  dataUrl: z.string().min(1).max(MAX_HEALTH_PHOTO_CHARS),
  note: z.string().max(400).default(''),
  grant: underGrant,
  createdAt: isoDate,
  updatedAt: isoDate,
})

const healthSchema = z.object({
  consents: z.array(healthConsentSchema).max(HEALTH_CATEGORIES.length).default([]),
  labs: z.array(labEntrySchema).default([]),
  symptoms: z.array(symptomEntrySchema).default([]),
  cycle: z.array(cycleEntrySchema).default([]),
  selfImage: z.array(selfImageEntrySchema).default([]),
  meds: z.array(medEntrySchema).default([]),
  photos: z.array(photoEntrySchema).max(400).default([]),
  /**
   * Geschaetzter Trainingsumsatz je Tag in kcal — eine Selbstauskunft wie
   * PAL bei der Ernaehrung, keine Messung. Ohne sie gibt es keine
   * Energieverfuegbarkeit, denn die App misst keinen Trainingsumsatz.
   */
  trainingKcalPerDay: finite.min(0).max(5000).nullable().default(null),
  /**
   * Wann zuletzt etwas an dieser Schicht geaendert wurde — gesetzt vom
   * Provider bei jeder Aenderung. Der verschluesselte Abgleich braucht einen
   * Zeitstempel fuer Einwilligungen und Einstellungen; die Eintraege tragen
   * ihren eigenen.
   */
  updatedAt: isoDate.nullable().default(null),
})

/** Die Abschnitte einer Peak Week, in der Reihenfolge des Ablaufs. */
export const PEAK_STAGES = ['baseline', 'mock', 'peak', 'show', 'post'] as const

/**
 * Ein Tag im Protokoll. NUR Beobachtung: Gewicht, Selbsteinschaetzung,
 * Verdauungskomfort, Posing-Minuten. KEINE Vorgaben fuer Wasser, Natrium
 * oder Kohlenhydrate — die haetten ein echtes gesundheitliches Risiko und
 * waeren eine Empfehlung (§81).
 */
const peakDaySchema = z.object({
  id: z.string().min(1),
  day: dayString,
  stage: z.enum(PEAK_STAGES).default('peak'),
  weightKg: finite.min(20).max(400).nullable().default(null),
  /** «Look» als ausdrueckliche Heuristik, 1–10. Keine Korrelation, kein Urteil. */
  lookIndex: z.number().int().min(1).max(10).nullable().default(null),
  giComfort: z.number().int().min(0).max(3).nullable().default(null),
  posingMin: z.number().int().min(0).max(600).nullable().default(null),
  note: z.string().max(400).default(''),
  createdAt: isoDate,
  updatedAt: isoDate,
})

const peakWeekSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80).default(''),
  eventDate: dayString,
  days: z.array(peakDaySchema).max(60).default([]),
  note: z.string().max(600).default(''),
  createdAt: isoDate,
  updatedAt: isoDate,
})

/**
 * Zustand eines Hinweises aus der Insight Engine (domain/insightEngine.ts).
 *
 * Gespeichert wird NICHT der Hinweis selbst — der entsteht bei jedem Öffnen
 * neu aus den Daten —, sondern nur, was der Mensch damit getan hat: gesehen,
 * bestätigt, verworfen, und bis wann er Ruhe haben will. `key` ist Regel plus
 * Gegenstand (z. B. `stale_test:run_5k`), damit derselbe Befund nicht doppelt
 * erscheint.
 */
const insightStateSchema = z.object({
  key: z.string().min(1).max(160),
  ruleId: z.string().min(1).max(60),
  ruleVersion: z.string().max(20).default(''),
  firstSeenAt: isoDate,
  lastSeenAt: isoDate,
  acknowledgedAt: isoDate.nullable().default(null),
  dismissedAt: isoDate.nullable().default(null),
  /** Bis zu diesem Tag erscheint der Hinweis nicht erneut. */
  cooldownUntil: dayString.nullable().default(null),
})

/**
 * Gespeicherte Zusammenfassung einer Bewegungsanalyse aus Video (ab Version 48):
 * Laufanalyse (`domain/gait.ts`) oder Hantelweg (`domain/barPath.ts`).
 *
 * NUR KENNZAHLEN: kein Video, kein Bild, keine Körper- oder Bahnpunkte. Jeder
 * Eintrag trägt fest `unvalidated: true` — die Verfahren sind nur künstlich
 * geprüft, nicht gegen ein Messgerät — und die Fassung der Auswertung, damit
 * ein Wert später seiner Rechnung zugeordnet werden kann. Gezeigt wird er nur
 * mit Datum; es gibt keinen Vergleich zwischen Einträgen (Regel 7), solange
 * kein Messfehler aus echten Videos vorliegt.
 */
const bandValue = z.object({ value: finite, band: finite.min(0) })
/**
 * Erweiterte Laufanalyse (ab Version 49, optional; `domain/gaitProfile.ts`,
 * R12.10): Perspektive, Umgebung, wirksame Bildrate, je Kennzahl Wert mit
 * Band oder «nicht bestimmbar» mit Grund, Seitenunterschied der Schrittzeit,
 * erste gegen zweite Hälfte. Keine Winkelkurven, keine Zeitreihen.
 * Kennungen und Gründe als Zeichenketten: neue Kennzahlen bleiben lesbar.
 */
const gaitProSchema = z.object({
  view: z.enum(['side', 'front', 'back', 'oblique', 'unknown']),
  setting: z.enum(['treadmill', 'outdoor']).nullable().default(null),
  fps: finite.min(0).max(2000),
  metrics: z
    .array(
      z.object({
        id: z.string().min(1).max(30),
        unit: z.string().max(10),
        value: finite.nullable().default(null),
        band: finite.min(0).nullable().default(null),
        n: z.number().int().min(0).max(100000).nullable().default(null),
        /** Wert unter der Messgrenze (nur Streuung). */
        floor: z.literal(true).optional(),
        /** Grund für «nicht bestimmbar»; null, wenn ein Wert steht. */
        reason: z.string().max(30).nullable().default(null),
      }),
    )
    .max(30)
    .default([]),
  sides: z.object({ lMs: finite, rMs: finite, asymPct: finite, bandPct: finite.min(0), beyond: z.boolean() }).nullable().default(null),
  sections: z
    .array(
      z.object({
        metric: z.string().min(1).max(30),
        unit: z.string().max(10),
        first: z.object({ mean: finite, n: z.number().int().min(0).max(100000) }),
        second: z.object({ mean: finite, n: z.number().int().min(0).max(100000) }),
        diff: finite,
        threshold: finite.min(0),
        beyond: z.boolean(),
      }),
    )
    .max(10)
    .default([]),
})
/** Eine Wiederholung der Hantelanalyse (ab Version 49), s. `barPathSummarySchema.repDetail`. */
const barRepDetailSchema = z.object({
  i: z.number().int().min(0).max(999),
  /** Warum die Geschwindigkeit fehlt: Lücke, geringe Abdeckung, abgeschnitten; null = gemessen. */
  omit: z.enum(['gap', 'coverage', 'truncated']).nullable().default(null),
  /** Tempo relativ zur schnellsten (%); m/s (nur mit Freigabe). */
  rel: finite.min(0).max(1000).nullable().default(null),
  mv: finite.min(0).max(20).nullable().default(null),
  /** Phasen (s): Exzentrik, Pause unten, Konzentrik, Dauer. */
  ecc: finite.min(0).max(60).nullable().default(null),
  pause: finite.min(0).max(60).nullable().default(null),
  con: finite.min(0).max(60).nullable().default(null),
  dur: finite.min(0).max(120).nullable().default(null),
  /** Geschwindigkeitsminimum: Lage im Weg (0..1 von unten) und Einbruch (%). */
  dip: z.object({ pos: finite.min(0).max(1), drop: finite.min(0).max(100) }).nullable().default(null),
  /** Seitliche Abweichung in % des senkrechten Wegs. */
  lat: finite.min(0).max(1000).nullable().default(null),
})
const gaitSummarySchema = z.object({
  frameRate: finite.min(0).max(2000),
  durationS: finite.min(0).max(600),
  /** Eingegebene Geschwindigkeit (Laufband, GPS), sonst null. */
  speedKmh: finite.min(0).max(60).nullable().default(null),
  cadence: bandValue.extend({ contacts: z.number().int().min(0).max(10000) }).nullable().default(null),
  contactTimeMs: bandValue.extend({ n: z.number().int().min(0).max(10000) }).nullable().default(null),
  footStrike: bandValue
    .extend({
      n: z.number().int().min(0).max(10000),
      cls: z.enum(['forefoot', 'midfoot', 'rearfoot']).nullable().default(null),
      between: z.tuple([z.enum(['forefoot', 'midfoot', 'rearfoot']), z.enum(['forefoot', 'midfoot', 'rearfoot'])]).nullable().default(null),
    })
    .nullable()
    .default(null),
  stepLengthM: bandValue.nullable().default(null),
  warnings: z.array(z.string().max(40)).max(10).default([]),
  /** Ab Version 49, optional. */
  pro: gaitProSchema.optional(),
})
const barPathSummarySchema = z.object({
  /** Übung aus der Bibliothek, wenn der Bildschirm von einer Übung aus geöffnet wurde. */
  exerciseId: z.string().max(60).nullable().default(null),
  fps: finite.min(0).max(2000),
  reps: z.number().int().min(0).max(100),
  /** Tempo je Wiederholung relativ zur schnellsten (%), skalenfrei. */
  relativePct: z.array(finite.min(0).max(1000)).max(100).default([]),
  velocityLoss: z.object({ percent: finite, bandPct: finite.min(0), withinNoise: z.boolean() }).nullable().default(null),
  /**
   * Mittlere konzentrische Geschwindigkeit je Wiederholung (m/s) — nur, wenn
   * absolute Werte überhaupt gezeigt werden durften (Vorschau oder geprüft),
   * sonst leer. Ungeprüft wie der ganze Eintrag.
   */
  meanVelocity: z.array(finite.min(0).max(20)).max(100).default([]),
  plateCm: finite.min(20).max(60).nullable().default(null),
  /**
   * Ab Version 49 (Wunsch aus docs/r12/hantelanalyse.md §12), optional: je
   * Wiederholung eine Zeile mit Grund, wenn etwas fehlt — anders als
   * `relativePct`/`meanVelocity`, die bei einer Lücke ganz leer bleiben.
   * Skalenfrei bis auf `mv` (m/s nur, wenn absolute Werte gezeigt werden
   * durften). Keine Bahn, keine Zeitreihe.
   */
  repDetail: z.array(barRepDetailSchema).max(100).optional(),
  /** Last in kg, wenn eingegeben (ab Version 49). */
  loadKg: finite.min(0).max(1000).nullable().optional(),
  /** Entwicklungsstufe der Auswertung zum Messzeitpunkt (`barPathRelease().stage`, ab Version 49). */
  stage: z.number().int().min(0).max(6).optional(),
})
/**
 * Sprungauswertung (ab Version 49, Vorschlag docs/r12/sprungdiagnostik.md §8,
 * unverändert übernommen): nur gezeigte Werte mit Band, verweigerte als null.
 */
const bandedSchema = z.object({ value: finite, lo: finite, hi: finite })
const jumpSummarySchema = z.object({
  test: z.enum(['cmj', 'sj', 'dj', 'rj', 'single', 'slj']),
  realFps: finite.min(0).max(2000),
  slowFactor: z.number().int().min(1).max(16),
  /** Mindestens ein Ereignis von Hand gesetzt. */
  manual: z.boolean(),
  timebase: z.enum(['consistent', 'inconsistent', 'unchecked']),
  dropHeightCm: finite.min(0).max(150).nullable().default(null),
  reps: z
    .array(
      z.object({
        flightMs: bandedSchema.nullable(),
        heightCm: bandedSchema.nullable(),
        contactMs: bandedSchema.nullable(),
        rsi: bandedSchema.nullable(),
      }),
    )
    .max(60),
  distanceCm: bandedSchema.nullable().default(null),
  jumpSide: z.enum(['L', 'R']).nullable().default(null),
  warnings: z.array(z.string().max(40)).max(20).default([]),
})
const motionEntryBase = {
  eintrag: stampSchema,
  id: z.string().min(1),
  /** Zeitpunkt der Auswertung. */
  measuredAt: isoDate,
  /** Fest: das Verfahren ist nicht gegen ein Messgerät geprüft. */
  unvalidated: z.literal(true),
  /** Fassung der Auswertung (`GAIT_ANALYSIS_VERSION`, `BAR_PATH_ANALYSIS_VERSION`). */
  analysisVersion: z.string().min(1).max(20),
  createdAt: isoDate,
}
const motionEntrySchema = z.discriminatedUnion('kind', [
  z.object({ ...motionEntryBase, kind: z.literal('gait'), gait: gaitSummarySchema }),
  z.object({ ...motionEntryBase, kind: z.literal('bar_path'), barPath: barPathSummarySchema }),
  z.object({ ...motionEntryBase, kind: z.literal('jump'), jump: jumpSummarySchema }),
])

/**
 * Individuelle Kalibrierung (R12.7, `CalibrationRecordV1` in
 * `domain/biomech/types.ts`; ab Version 49). Wenige Einträge, je Ansicht die
 * neuesten (`keepCalibrations`). Schlüssel sind Merkmals- und
 * Segmentkennungen; höchstens {@link CALIBRATION_KEYS_MAX} je Tabelle.
 */
const calibrationTable = <T extends z.ZodTypeAny>(value: T) =>
  z.record(z.string().max(60), value).refine((o) => Object.keys(o).length <= CALIBRATION_KEYS_MAX, { message: `höchstens ${CALIBRATION_KEYS_MAX} Einträge` })
const calibrationSchema = z.object({
  eintrag: stampSchema,
  v: z.literal(1),
  id: z.string().min(1).max(60),
  createdAt: isoDate,
  algo: z.string().min(1).max(20),
  view: z.enum(['side', 'front', 'oblique']),
  distance: finite.min(0).max(10).nullable(),
  segments: calibrationTable(finite),
  neutral: calibrationTable(finite),
  rom: calibrationTable(z.object({ min: finite, max: finite })),
  sideDiff: calibrationTable(finite),
  tempo: calibrationTable(finite.min(0).max(600)),
  quality: finite.min(0).max(1),
})

/**
 * Eigene Referenzwiederholungen der Kalibrierung (R12.19c,
 * `ReferenceRepsV1` in `domain/referenceReps.ts`). Optionales Feld INNERHALB
 * von Version 49 (unveröffentlicht, main steht auf 42): bestehende
 * v49-Daten ohne das Feld bekommen die leere Liste, keine Umformung, darum
 * keine neue Version. Je Übung, Ansicht und Modell nur die jüngste
 * (`keepReferences`). Nur verdichtete Zahlen, keine Bilder, keine Punktfolgen.
 */
const referenceStatSchema = z.object({ mean: finite, u: finite.min(0) })
const referenceRepsSchema = z.object({
  eintrag: stampSchema,
  v: z.literal(1),
  id: z.string().min(1).max(60),
  createdAt: isoDate,
  algo: z.string().min(1).max(30),
  rule: z.string().min(1).max(60),
  view: z.enum(['side', 'front']),
  model: z.string().max(80).nullable(),
  unit: z.enum(['deg', 'percent']),
  n: z.number().int().min(1).max(REFERENCE_LIMITS.maxReps),
  rejected: z.number().int().min(0).max(100),
  roms: z.array(finite).max(REFERENCE_LIMITS.maxReps),
  rom: referenceStatSchema,
  top: referenceStatSchema,
  bottom: referenceStatSchema,
  firstShare: referenceStatSchema.nullable(),
  concentricS: referenceStatSchema.nullable(),
  eccentricS: referenceStatSchema.nullable(),
  totalS: referenceStatSchema.nullable(),
  fps: finite.min(0).max(1000).nullable(),
  noise: finite.min(0).max(1000).nullable(),
})

/**
 * Höchstalter je Test für den KYDON-Coach (ab Version 48,
 * `domain/testMaxAge.ts`, bereinigt mit `cleanMaxAgeSettings`). Bis Version 47
 * auf dem Gerät (`kydon.coachMaxAge.v1`), beim ersten Laden übernommen.
 */
const coachMaxAgeSchema = z.object({
  defaultDays: z.number().int().min(1).max(3650).nullable().default(null),
  perTest: z.record(z.string().max(80), z.number().int().min(1).max(3650)).default({}),
})

/**
 * Löschmarke (ab Version 51). Ein gelöschter Eintrag hinterlässt seine
 * Kennung, sonst nichts: damit ihn weder ein anderes Gerät noch eine alte
 * Sicherung unbemerkt zurückbringt.
 *
 * `n` zählt jede Löschung und jedes ausdrückliche Zurückholen; die höhere Zahl
 * gilt. Eine Uhr entscheidet hier nicht. `gone: false` heißt: zurückgeholt.
 */
const deletionMarkSchema = z.object({
  /** Bereich aus `domain/syncRecords.ts`. */
  area: z.string().min(1).max(40),
  id: z.string().min(1).max(200),
  at: isoDate,
  n: z.number().int().min(1).max(1_000_000),
  gone: z.boolean(),
})
const deletionsSchema = z.array(deletionMarkSchema).max(5000)

const athleteSchema = z.object({
  /** Für die Angaben am Athleten selbst; Profil, Körperwerte und Pläne tragen ihre eigenen. */
  eintrag: stampsSchema,
  id: z.string().min(1),
  name: z.string().max(120).default(''),
  /** Das Eigenprofil des Geräts — zählt in keiner Teamzahl, solange es namenlos ist. */
  isSelf: z.boolean().default(false),
  profile: profileSchema,
  biometrics: z.array(biometricSchema).default([]),
  assessments: z.array(assessmentSchema).default([]),
  results: z.array(resultSchema).default([]),
  /**
   * Beobachtungswerte (Erholung, Umgebung, Sensorik, Körper, Screening).
   * Zahlen mit Datum — ohne Einordnung, ohne Achse, ohne Score.
   */
  observations: z.array(observationSchema).default([]),
  /** Tagebuch, ein Eintrag je Tag. Zeitlich sortiert wird beim Lesen, nie beim Schreiben. */
  diary: z.array(diaryEntrySchema).default([]),
  /** Dieselben Tage mit ihren Listen, je Tag. Verlässt das Gerät nur in den Zeilen des Tagebuchs. */
  tage: daysSchema.nullable().default(null),
  /** Freiwillige Tagebuchfelder, die dieser Athlet eingeschaltet hat. */
  diaryFields: z.array(diaryFieldSchema).default([]),
  /** Importierte Aktivitäten (Strava, Garmin …) für den Bereich «Läufe». Nur auf dem Gerät. */
  activities: z.array(activitySchema).max(20000).default([]),
  /**
   * Ob der Athlet seine Check-in-Werte (Energie, Muskelkater, Stress) dem
   * verbundenen Trainer zeigt. Aus, bis er es einschaltet; ausschalten löscht
   * die geteilten Zeilen auf dem Server. Eine Selbsteinschätzung, keine Messung.
   */
  shareCheckins: z.boolean().default(false),
  /** Trainingslog: Einheiten mit Sätzen (Schicht S2). */
  workouts: z.array(workoutSchema).default([]),
  trainingBlocks: z.array(trainingBlockSchema).default([]),
  planTemplates: z.array(planTemplateSchema).max(20 * MERGE_ROOM).default([]),
  customExercises: z.array(customExerciseSchema).max(50 * MERGE_ROOM).default([]),
  /** Decision-Log (Schicht S3): was entschieden wurde, und was danach geschah. */
  decisions: z.array(decisionSchema).default([]),
  /** Schwellen des Cockpits für diesen Athleten. */
  cockpit: cockpitThresholdsSchema.default(() => cockpitThresholdsSchema.parse({})),
  /** Mahlzeiten (Schicht S4), mehrere je Tag. */
  meals: z.array(mealSchema).default([]),
  nutrition: nutritionSettingsSchema.default(() => nutritionSettingsSchema.parse({})),
  /** Gesundheitsschicht (S5, Art. 9). Verlaesst das Geraet nicht. */
  health: healthSchema.default(() => healthSchema.parse({})),
  /** Peak Week: Protokolle je Wettkampf (S5). */
  peakWeeks: z.array(peakWeekSchema).max(50).default([]),
  /** Archiviert: bleibt vollständig erhalten, taucht nur nicht mehr auf. */
  archived: z.boolean().default(false),
  /** Notizen des Trainers zu dieser Person (§74). */
  notes: z.string().max(4000).default(''),
  /**
   * Einwilligung in die Verarbeitung — bei Minderjährigen die der
   * Erziehungsberechtigten.
   *
   * WARUM DAS IM PRODUKT STEHT UND NICHT NUR IM VERTRAG: ein Trainer, der
   * fremde Messwerte führt, verarbeitet personenbezogene Daten anderer
   * Menschen. Bei Minderjährigen genügt deren eigenes Einverständnis nicht.
   * Solange das nur in den Nutzungsbedingungen steht, hakt es niemand ab —
   * und ein Verein, der es ernst nimmt, kann die App nicht einsetzen.
   *
   * Die App speichert AUSDRÜCKLICH nur, DASS und WANN eingewilligt wurde,
   * und von wem dem Namen nach. Keine Unterschrift, kein Dokument, keine
   * Anschrift der Eltern (§50): der Nachweis liegt beim Trainer, hier steht
   * nur der Haken.
   */
  consent: z
    .object({
      /** Null = nicht erteilt. Sonst der Zeitpunkt. */
      grantedAt: isoDate.nullable().default(null),
      /** Wer eingewilligt hat — der Athlet selbst oder eine benannte Person. */
      grantedBy: z.string().max(120).default(''),
      /** Ob die Einwilligung für eine minderjährige Person erteilt wurde. */
      forMinor: z.boolean().default(false),
      /** Zurückgezogen am. Der Eintrag bleibt — ein Widerruf ist Teil der Geschichte. */
      withdrawnAt: isoDate.nullable().default(null),
    })
    .default(() => ({ grantedAt: null, grantedBy: '', forMinor: false, withdrawnAt: null })),
  /**
   * Trainingsschwerpunkte. Bewusst neben `notes` und nicht an deren Stelle:
   * die Notiz ist unstrukturierter Freitext über den Menschen, ein
   * Schwerpunkt ist eine strukturierte Zuordnung zu einem gemessenen Bereich.
   */
  focuses: z.array(trainingFocusSchema).max(FOCUS_HARD_LIMIT * MERGE_ROOM).default([]),
  /** Änderungsnachweis, neueste zuerst. */
  audit: z.array(auditSchema).default([]),
  /** Was mit den Hinweisen der Insight Engine geschehen ist (bestätigt, verworfen, Sperrfrist). */
  insightState: z.array(insightStateSchema).max(500).default([]),
  /** Gespeicherte Zusammenfassungen von Lauf- und Hantelanalysen (ab Version 48). */
  motionEntries: z.array(motionEntrySchema).max(200 * MERGE_ROOM).default([]),
  /** Eingestelltes Höchstalter je Test für den KYDON-Coach (ab Version 48). */
  coachMaxAge: coachMaxAgeSchema.default(() => ({ defaultDays: null, perTest: {} })),
  /** Individuelle Kalibrierungen der Kamera (ab Version 49), höchstens {@link CALIBRATION_MAX}. */
  calibrations: z.array(calibrationSchema).max(CALIBRATION_MAX * MERGE_ROOM).default([]),
  /** Referenzwiederholungen je Übung, Ansicht und Modell (innerhalb Version 49, optional), höchstens {@link REFERENCE_MAX}. */
  referenceReps: z.array(referenceRepsSchema).max(REFERENCE_MAX * MERGE_ROOM).default([]),
  /** Löschmarken der Einträge dieses Athleten (ab Version 51). */
  deletions: deletionsSchema.default([]),
  createdAt: isoDate,
  /** Weitere Anlagezeitpunkte derselben Person aus zusammengeführten Geräten (ab Version 57, `domain/birth.ts`). Fehlt, solange es nur einen gibt. */
  origins: z.array(isoDate).optional(),
  /** Personenkennung, wie sie am Server steht (ab Version 58, `domain/birth.ts`). Fehlt, bis die Person im Konto ist, und bei Zeilen von früher. */
  uid: z.string().min(1).max(80).optional().catch(undefined),
})

export const storedDataSchema = z.object({
  version: z.literal(CURRENT_SCHEMA_VERSION),
  branding: brandingSchema.default(() => brandingSchema.parse({})),
  /**
   * Wann zuletzt exportiert wurde. Grundlage der Sicherungserinnerung — die
   * Daten liegen auf einem Gerät, und ein Gerät geht verloren. Der Export ist
   * die einzige Sicherung, die dem Nutzer selbst gehört (§32), deshalb steht
   * hier ein Datum und keine Zählung von Klicks.
   */
  lastExportAt: isoDate.nullable().default(null),
  /** 'solo' = nur der eigene Bestand, 'coach' = mehrere betreute Athleten. */
  role: z.enum(['solo', 'coach']).default('solo'),
  athletes: z.array(athleteSchema).min(1),
  activeAthleteId: z.string().min(1),
  /** Geplante und durchgeführte Testtage. Gehören dem Gerät, nicht einem Athleten. */
  testDays: z.array(testDaySchema).default([]),
  /** Löschmarken für Athleten und Testtage (ab Version 51). */
  deletions: deletionsSchema.default([]),
})

export type ValidatedData = z.infer<typeof storedDataSchema>
export type ValidatedAthlete = z.infer<typeof athleteSchema>
export type ValidatedTestDay = z.infer<typeof testDaySchema>
export type ValidatedObservation = z.infer<typeof observationSchema>
export type ValidatedDiaryEntry = z.infer<typeof diaryEntrySchema>
export type ValidatedDiarySession = z.infer<typeof diarySessionSchema>
export type ValidatedWorkout = z.infer<typeof workoutSchema>
export type ValidatedTrainingBlock = z.infer<typeof trainingBlockSchema>
export type ValidatedPlanTemplate = z.infer<typeof planTemplateSchema>
export type ValidatedCustomExercise = z.infer<typeof customExerciseSchema>
export type ValidatedPlannedSession = z.infer<typeof plannedSessionSchema>
export type ValidatedPlanAdjustment = z.infer<typeof planAdjustmentSchema>
export type ValidatedPlanCompletion = z.infer<typeof planCompletionSchema>
export type ValidatedActivity = z.infer<typeof activitySchema>
export type ValidatedHealth = z.infer<typeof healthSchema>
export type ValidatedHealthConsent = z.infer<typeof healthConsentSchema>
export type ValidatedLabEntry = z.infer<typeof labEntrySchema>
export type ValidatedSymptomEntry = z.infer<typeof symptomEntrySchema>
export type ValidatedCycleEntry = z.infer<typeof cycleEntrySchema>
export type ValidatedSelfImageEntry = z.infer<typeof selfImageEntrySchema>
export type ValidatedMedEntry = z.infer<typeof medEntrySchema>
export type ValidatedPhotoEntry = z.infer<typeof photoEntrySchema>
export type ValidatedPeakWeek = z.infer<typeof peakWeekSchema>
export type ValidatedPeakDay = z.infer<typeof peakDaySchema>
export type ValidatedWorkoutExercise = z.infer<typeof workoutExerciseSchema>
export type ValidatedWorkoutSet = z.infer<typeof workoutSetSchema>
export type ValidatedDecision = z.infer<typeof decisionSchema>
export type ValidatedInsightState = z.infer<typeof insightStateSchema>
export type ValidatedMotionEntry = z.infer<typeof motionEntrySchema>
export type ValidatedMotionSet = z.infer<typeof motionSetSchema>
export type ValidatedMotionRep = z.infer<typeof motionRepSchema>
export type ValidatedCalibration = z.infer<typeof calibrationSchema>
export type ValidatedReferenceReps = z.infer<typeof referenceRepsSchema>
export type ValidatedCoachMaxAge = z.infer<typeof coachMaxAgeSchema>
export type ValidatedCockpit = z.infer<typeof cockpitThresholdsSchema>
export type ValidatedMeal = z.infer<typeof mealSchema>
export type ValidatedMealItem = z.infer<typeof mealItemSchema>
export type ValidatedNutrition = z.infer<typeof nutritionSettingsSchema>
export type DecisionTrigger = (typeof DECISION_TRIGGERS)[number]
export type DecisionArea = (typeof DECISION_AREAS)[number]

/**
 * Sicht auf einen einzelnen Athleten in der Form, die alle Auswertungen
 * erwarten. Damit bleibt jede Rechenfunktion athletenblind: sie bekommt einen
 * Bestand, nicht einen Bestand plus die Frage, wessen er ist.
 */
export interface AthleteView {
  branding: ValidatedBranding
  profile: ValidatedProfile
  biometrics: ValidatedBiometric[]
  assessments: ValidatedAssessment[]
  results: ValidatedResult[]
}
export type ValidatedResult = z.infer<typeof resultSchema>
export type ValidatedAssessment = z.infer<typeof assessmentSchema>
export type ValidatedBiometric = z.infer<typeof biometricSchema>
export type ValidatedProfile = z.infer<typeof profileSchema>
export type ValidatedBranding = z.infer<typeof brandingSchema>
export type AttemptSelection = z.infer<typeof attemptSelectionSchema>
export type ProtocolInfo = z.infer<typeof protocolInfoSchema>
export type ValidatedContext = z.infer<typeof contextSchema>
export type ValidatedReadiness = z.infer<typeof readinessSchema>
export type ValidatedAudit = z.infer<typeof auditSchema>
export type ValidatedFocus = z.infer<typeof trainingFocusSchema>
export type GoalKey = z.infer<typeof goalKeySchema>

// --- Migrationen -------------------------------------------------------------

type Migration = { from: number; to: number; describe: string; run: (data: any) => any }

/**
 * Migrationskette. Jeder Schritt hebt genau eine Version an; `migrate` läuft
 * sie der Reihe nach durch. Neue Schritte werden hinten angehängt, alte nie
 * verändert — sonst brechen Dateien, die ein Nutzer vor Monaten exportiert hat.
 */
/** Siehe Migration 49 → 50. Unvollständige Datensätze bleiben unberührt. */
function correctEnduranceKind(athlete: any): any {
  if (!Array.isArray(athlete?.diary) || !Array.isArray(athlete?.trainingBlocks)) return athlete
  const whole = athlete.trainingBlocks.every((b: any) => Array.isArray(b?.sessions) && Array.isArray(b?.completions))
  if (!whole || !athlete.diary.every((e: any) => Array.isArray(e?.sessions))) return athlete
  const ids = new Set(mislabelledEnduranceIds(athlete))
  if (ids.size === 0) return athlete
  return {
    ...athlete,
    diary: athlete.diary.map((e: any) => ({
      ...e,
      sessions: e.sessions.map((s: any) => (ids.has(s.id) ? { ...s, kind: 'endurance' } : s)),
    })),
  }
}

export const MIGRATIONS: Migration[] = [
  {
    from: 1,
    to: 2,
    describe: 'Assessments eingeführt; Ergebnisse können einem Termin zugeordnet werden',
    run: (data) => ({
      ...data,
      version: 2,
      assessments: [],
      results: (data.results ?? []).map((r: any) => ({ ...r, assessmentId: null })),
    }),
  },
  {
    from: 2,
    to: 3,
    describe: 'Mehrfachversuche je Test werden im Rohzustand mitgespeichert',
    run: (data) => ({
      ...data,
      version: 3,
      results: (data.results ?? []).map((r: any) => ({
        ...r,
        attempts: [],
        attemptSelection: null,
      })),
    }),
  },
  {
    from: 3,
    to: 4,
    describe: 'Berichte können mit eigenem Namen und Logo versehen werden',
    run: (data) => ({
      ...data,
      version: 4,
      branding: { organisation: '', logoDataUrl: null, footer: '' },
    }),
  },
  {
    from: 4,
    to: 5,
    describe: 'Mehrere Athleten je Gerät; der bisherige Bestand wird der erste',
    run: (data) => {
      // Der vorhandene Bestand wird unverändert zum ersten Athleten. Der Name
      // bleibt leer statt geraten — die UI zeigt dann den Vornamen aus dem
      // Profil oder eine neutrale Bezeichnung.
      const id = 'athlete-1'
      return {
        version: 5,
        branding: data.branding ?? { organisation: '', logoDataUrl: null, footer: '' },
        role: 'solo',
        activeAthleteId: id,
        athletes: [
          {
            id,
            name: '',
            profile: data.profile ?? {},
            biometrics: data.biometrics ?? [],
            assessments: data.assessments ?? [],
            results: data.results ?? [],
            archived: false,
            createdAt: new Date().toISOString(),
          },
        ],
      }
    },
  },
  {
    from: 5,
    to: 6,
    describe: 'Athletenprofil um sportlichen Kontext erweitert',
    run: (data) => ({
      ...data,
      version: 6,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        profile: {
          ...athlete.profile,
          // Leer statt geraten: aus Alter und Geschlecht lässt sich weder
          // Sportart noch Leistungsniveau ableiten.
          sport: '',
          position: '',
          performanceLevel: null,
          trainingAgeYears: null,
          sessionsPerWeek: null,
          dominantSide: null,
          goal: '',
          constraints: '',
        },
      })),
    }),
  },
  {
    from: 6,
    to: 7,
    describe: 'Messbedingungen je Ergebnis und Selbsteinschätzung je Termin',
    run: (data) => ({
      ...data,
      version: 7,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        results: (athlete.results ?? []).map((r: any) => ({
          ...r,
          // Leer, nicht geraten: rückwirkend ist nicht bekannt, unter welchen
          // Bedingungen gemessen wurde.
          context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        })),
        assessments: (athlete.assessments ?? []).map((a: any) => ({ ...a, readiness: null })),
      })),
    }),
  },
  {
    from: 7,
    to: 8,
    describe: 'Der nächste Termin kann festgelegt statt nur vorgeschlagen werden',
    run: (data) => ({
      ...data,
      version: 8,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        assessments: (athlete.assessments ?? []).map((a: any) => ({
          ...a,
          // Leer: bisher hat niemand einen Termin festgelegt, und der
          // gerechnete Vorschlag ist keine Entscheidung.
          nextAssessmentOn: null,
        })),
      })),
    }),
  },
  {
    from: 8,
    to: 9,
    describe: 'Notizen je Athlet und Änderungsnachweis',
    run: (data) => ({
      ...data,
      version: 9,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        notes: '',
        // Leer: rückwirkend lässt sich nicht rekonstruieren, wann was
        // geändert wurde, und ein erfundener Nachweis wäre wertlos.
        audit: [],
        insightState: [],
      })),
    }),
  },
  {
    from: 9,
    to: 10,
    describe: 'Cluster und Disziplin als Auswahl statt nur als Freitext',
    run: (data) => ({
      ...data,
      version: 10,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        profile: {
          ...athlete.profile,
          // Leer statt geraten: aus einem Freitext wie «Kampfsport» eine
          // Disziplin abzuleiten hiesse, eine Angabe zu erfinden, die
          // anschliessend die Testempfehlung steuert. Der Freitext bleibt
          // erhalten und steht in der Oberfläche weiterhin da.
          sportCategoryId: null,
          disciplineId: null,
        },
      })),
    }),
  },
  {
    from: 10,
    to: 11,
    describe: 'Weitere Sportarten, Ziel, Onboarding-Stand und Erinnerungen im Profil',
    run: (data) => ({
      ...data,
      version: 11,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        profile: {
          ...athlete.profile,
          additionalDisciplineIds: [],
          goalKey: null,
          // Wer schon eine Sportart gewählt oder gemessen hat, wird nicht
          // noch einmal durch den Einstieg geführt: der Bestand IST der
          // Nachweis, dass die App eingerichtet war.
          onboardingCompletedAt:
            athlete.profile?.disciplineId || (athlete.results ?? []).length > 0
              ? (athlete.createdAt ?? new Date().toISOString())
              : null,
          remindersEnabled: false,
          reminderIntervalDays: {},
          testGoals: {},
          onboardingStep: 0,
        },
      })),
    }),
  },
  {
    from: 11,
    to: 12,
    describe: 'Zeitpunkt des letzten Exports für die Sicherungserinnerung',
    run: (data) => ({
      ...data,
      version: 12,
      // Kein erfundenes Datum: wer noch nie exportiert hat, wird beim
      // nächsten Mal erinnert, und das ist richtig so.
      lastExportAt: null,
    }),
  },
  {
    from: 12,
    to: 13,
    describe: 'Trainingsschwerpunkte je Athlet',
    run: (data) => ({
      ...data,
      version: 13,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        // Leer, nicht erfunden: ein Schwerpunkt ist die Entscheidung eines
        // Trainers, und die kann eine Migration nicht nachholen.
        focuses: [],
      })),
    }),
  },
  {
    from: 13,
    to: 14,
    describe: 'Testtage als eigene Einheit neben den Athleten',
    run: (data) => ({
      ...data,
      version: 14,
      // Leer: rückwirkend lässt sich aus einzelnen Ergebnissen nicht
      // rekonstruieren, ob sie an einem gemeinsamen Testtag entstanden sind.
      // Ein erfundener Testtag würde eine Planung behaupten, die es nie gab.
      testDays: [],
    }),
  },
  {
    from: 14,
    to: 15,
    describe: 'Bedingungen einmal je Testtag statt je Messwert',
    run: (data) => ({
      ...data,
      version: 15,
      testDays: (data.testDays ?? []).map((day: any) => ({
        ...day,
        // Leer: welche Bedingungen an einem vergangenen Testtag herrschten,
        // weiss niemand mehr. Ein geratener Untergrund wäre schlimmer als
        // ein leeres Feld, weil er die Vergleichbarkeitsprüfung fütterte.
        conditions: { surface: '', temperatureC: null, equipment: '' },
      })),
    }),
  },
  {
    from: 15,
    to: 16,
    describe: 'Einwilligung je Athlet, besonders für Minderjährige',
    run: (data) => ({
      ...data,
      version: 16,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        // Nicht erteilt, nicht geraten: eine rückwirkend gesetzte Einwilligung
        // wäre eine erfundene Rechtsgrundlage — der gefährlichste denkbare
        // Standardwert an dieser Stelle.
        consent: { grantedAt: null, grantedBy: '', forMinor: false, withdrawnAt: null },
      })),
    }),
  },
  {
    from: 16,
    to: 17,
    describe: 'Gewichtsklasse und biologisches Alter am Profil',
    run: (data) => ({
      ...data,
      version: 17,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        profile: {
          ...athlete.profile,
          // Leer statt geschätzt: ein abgeleiteter Reifegrad sähe aus wie
          // eine Messung und flösse unsichtbar in jede Einordnung ein.
          weightClass: '',
          maturityStage: null,
        },
      })),
    }),
  },
  {
    from: 17,
    to: 18,
    describe: 'Beobachtungswerte neben den Messergebnissen',
    run: (data) => ({
      ...data,
      version: 18,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        observations: [],
      })),
    }),
  },
  {
    from: 18,
    to: 19,
    describe: 'Wettkampfdatum am Profil',
    run: (data) => ({
      ...data,
      version: 19,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        // Kein Wettkampf, solange keiner eingetragen ist: ein geratenes
        // Datum wuerde einen Saisonplan erzeugen, den niemand bestellt hat.
        profile: { ...athlete.profile, competition: null },
      })),
    }),
  },
  {
    from: 19,
    to: 20,
    describe: 'Tagebuch je Athlet (Schicht S1), leer; Feldsatz auf dem Kern',
    run: (data) => ({
      ...data,
      version: 20,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        // Leer, nicht zurückgerechnet: aus Beobachtungswerten liesse sich
        // ein Tagebuch zusammensetzen, aber ein Eintrag, den niemand an
        // diesem Tag gemacht hat, wäre eine erfundene Gewohnheit.
        diary: [],
        diaryFields: [],
      })),
    }),
  },
  {
    from: 20,
    to: 21,
    describe: 'Trainingslog je Athlet (Schicht S2), leer',
    run: (data) => ({
      ...data,
      version: 21,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, workouts: [] })),
    }),
  },
  {
    from: 21,
    to: 22,
    describe: 'Decision-Log und Cockpit-Schwellen je Athlet (Schicht S3)',
    run: (data) => ({
      ...data,
      version: 22,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        decisions: [],
        // Die Vorgaben aus v4 — Startwerte. Wer sie nie anfasst, hat sie
        // nicht «gesetzt», und das Cockpit sagt das auch.
        cockpit: { sleepDropPct: 15, energyDropPct: 15, stressRisePct: 25, weightChangePctWeek: 1, adherenceBelow: 4, minCompletenessPct: 70 },
      })),
    }),
  },
  {
    from: 22,
    to: 23,
    describe: 'Mahlzeiten und Aktivitätsniveau je Athlet (Schicht S4)',
    run: (data) => ({
      ...data,
      version: 23,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, meals: [], nutrition: { pal: 1.55 } })),
    }),
  },
  {
    from: 23,
    to: 24,
    describe: 'Gesundheitsschicht und Peak Week (S5, Art. 9)',
    // Die Gesundheitsschicht beginnt leer und OHNE Einwilligung. Ein Bestand
    // von vorher kann keine Art.-9-Daten tragen, und eine Einwilligung
    // vorwegzunehmen waere das Gegenteil ihres Zwecks.
    run: (data: any) => ({
      ...data,
      version: 24,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        health: { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
        peakWeeks: [],
      })),
    }),
  },
  {
    from: 24,
    to: 25,
    describe: 'Zeitstempel an der Gesundheitsschicht fuer den verschluesselten Abgleich',
    run: (data: any) => ({
      ...data,
      version: 25,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        health: { ...athlete.health, updatedAt: null },
      })),
    }),
  },
  {
    from: 25,
    to: 26,
    describe: 'Vergleichsfotos als sechste Kategorie der Gesundheitsschicht',
    run: (data: any) => ({
      ...data,
      version: 26,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        health: { ...athlete.health, photos: [] },
      })),
    }),
  },
  {
    from: 26,
    to: 27,
    describe:
      'Metric Contract und Insight Engine: Fassung der Ableitungen am Ergebnis, Hinweiszustand, Fueling je Einheit, Zielband der Gewichtsrate',
    run: (data: any) => ({
      ...data,
      version: 27,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        // Bestehende Ergebnisse: Fassung unbekannt — ausdrücklich null.
        results: (athlete.results ?? []).map((r: any) => ({ ...r, deriveVersion: r.deriveVersion ?? null })),
        insightState: athlete.insightState ?? [],
        nutrition: { ...(athlete.nutrition ?? {}), weightRateBand: athlete.nutrition?.weightRateBand ?? null },
      })),
    }),
  },
  {
    from: 27,
    to: 28,
    describe: 'Fuel Stufe 2: Energie in der Einheit am Tagebuchtermin (optional, nichts zu füllen)',
    run: (data: any) => ({ ...data, version: 28 }),
  },
  {
    from: 28,
    to: 29,
    describe: 'Läufe: importierte Aktivitäten je Athlet (leer, nur auf dem Gerät)',
    run: (data: any) => ({
      ...data,
      version: 29,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, activities: athlete.activities ?? [] })),
    }),
  },
  {
    from: 29,
    to: 30,
    describe: 'Check-in: Freigabe an den Trainer je Athlet (aus)',
    run: (data: any) => ({
      ...data,
      version: 30,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, shareCheckins: false })),
    }),
  },
  {
    from: 30,
    to: 31,
    describe: 'Testtag: Startzeit und Pause zwischen den Runden (leer)',
    run: (data: any) => ({
      ...data,
      version: 31,
      testDays: (data.testDays ?? []).map((d: any) => ({ ...d, startTime: d.startTime ?? null, breakMinutes: d.breakMinutes ?? 0 })),
    }),
  },
  {
    from: 31,
    to: 32,
    describe: 'Profil: Wochenziel (Einheiten und Last, leer)',
    run: (data: any) => ({
      ...data,
      version: 32,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        profile: { ...athlete.profile, weeklyTarget: athlete.profile?.weeklyTarget ?? { sessions: null, loadAU: null } },
      })),
    }),
  },  {
    from: 32,
    to: 33,
    describe: 'Trainingsblöcke je Athlet (Training Engine), leer',
    run: (data: any) => ({
      ...data,
      version: 33,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, trainingBlocks: athlete.trainingBlocks ?? [] })),
    }),
  },
  {
    from: 33,
    to: 34,
    describe: 'Trainingsblöcke: Vorlage, Termin; Einheiten mit Wochenspanne und Art',
    run: (data: any) => ({
      ...data,
      version: 34,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({
          ...b,
          templateId: b.templateId ?? null,
          eventDay: b.eventDay ?? null,
          sessions: (b.sessions ?? []).map((x: any) => ({ ...x, weekFrom: x.weekFrom ?? 1, weekTo: x.weekTo ?? null, kind: x.kind ?? 'rule' })),
        })),
      })),
    }),
  },
  {
    from: 34,
    to: 35,
    describe: 'Trainingsblöcke: Name; Einheiten mit Titel und Notiz (eigene Pläne)',
    run: (data: any) => ({
      ...data,
      version: 35,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({
          ...b,
          name: b.name ?? '',
          sessions: (b.sessions ?? []).map((x: any) => ({ ...x, title: x.title ?? '', note: x.note ?? '' })),
        })),
      })),
    }),
  },
  {
    from: 35,
    to: 36,
    describe: 'Trainingsblöcke: eigene Übungen als Teil einer Einheit (nur neue Teilart, Bestand unverändert)',
    run: (data: any) => ({ ...data, version: 36 }),
  },
  {
    from: 36,
    to: 37,
    describe: 'Erledigte Einheiten: Puls (Mittel, Höchstwert), leer',
    run: (data: any) => ({
      ...data,
      version: 37,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({ ...b, completions: (b.completions ?? []).map((c: any) => ({ ...c, avgHr: c.avgHr ?? null, maxHr: c.maxHr ?? null })) })),
      })),
    }),
  },
  {
    from: 37,
    to: 38,
    describe: 'Trainingsblöcke: Zuweisung des Trainers (leer)',
    run: (data: any) => ({
      ...data,
      version: 38,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({ ...b, assignmentId: b.assignmentId ?? null })),
      })),
    }),
  },
  {
    from: 38,
    to: 39,
    describe: 'Eigene Planvorlagen mit Versionen, leer',
    run: (data: any) => ({
      ...data,
      version: 39,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, planTemplates: athlete.planTemplates ?? [] })),
    }),
  },
  {
    from: 39,
    to: 40,
    describe: 'Eigene Übungen der Übungsbibliothek, leer',
    run: (data: any) => ({
      ...data,
      version: 40,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, customExercises: athlete.customExercises ?? [] })),
    }),
  },
  {
    from: 40,
    to: 41,
    describe: 'Bibliothekspläne: Herkunft, Planversion, Anpassungen; Rückmeldung und Schmerz je erledigter Einheit',
    run: (data: any) => ({
      ...data,
      version: 41,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({
          ...b,
          libraryPlanId: b.libraryPlanId ?? null,
          libraryVersion: b.libraryVersion ?? null,
          planVersion: b.planVersion ?? 1,
          adjustments: b.adjustments ?? [],
          completions: (b.completions ?? []).map((c: any) => ({ ...c, feedback: c.feedback ?? null, pain: c.pain ?? false })),
        })),
      })),
    }),
  },
  {
    from: 41,
    to: 42,
    describe: 'Kalender: verschobene Termine; Satz-Log, Ersatz und geplanter Tag je erledigter Einheit',
    run: (data: any) => ({
      ...data,
      version: 42,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        trainingBlocks: (athlete.trainingBlocks ?? []).map((b: any) => ({
          ...b,
          moves: b.moves ?? [],
          completions: (b.completions ?? []).map((c: any) => ({ ...c, planDay: c.planDay ?? null, sets: c.sets ?? [], swaps: c.swaps ?? [] })),
        })),
      })),
    }),
  },
  {
    from: 42,
    to: 43,
    describe: 'Satzart je Satz (Aufwärmen, Drop; fehlt = Arbeitssatz), Herkunft je Trainingseinheit (Strong, Hevy; fehlt = App), Uhrdateien (fit, gpx, tcx) als Aktivitätsquelle',
    // Alle drei Felder sind neu und optional bzw. nur erweitert: Bestehende
    // Einträge bleiben, was sie waren. Die Migration hebt nur den Stand an.
    run: (data: any) => ({ ...data, version: 43 }),
  },
  {
    from: 43,
    to: 44,
    describe: 'Supersatz je Übung einer Einheit (fehlt = für sich), Rotation statt Wochentage je Block (fehlt = Wochentage)',
    // Beide Felder sind neu und optional; bestehende Pläne bleiben unverändert.
    run: (data: any) => ({ ...data, version: 44 }),
  },
  {
    from: 44,
    to: 45,
    describe: 'Sätze auf Zeit oder Strecke im Trainingslog: Wiederholungen dürfen fehlen, dafür Dauer (s) oder Strecke (m)',
    // Bestehende Sätze haben alle Wiederholungen; die neuen Felder sind optional.
    run: (data: any) => ({ ...data, version: 45 }),
  },
  {
    from: 45,
    to: 46,
    describe: 'Ergebnis an der Tagebuch-Einheit: Runden, Wiederholungen, Strecke (Abschluss nach Uhr, Lauf, Kamera)',
    // Bestehende Einheiten haben kein Ergebnis; die neuen Felder sind optional.
    run: (data: any) => ({ ...data, version: 46 }),
  },
  {
    from: 46,
    to: 47,
    describe: 'Uhrzeit je Block, Einheit und Termin, Erinnerung am Trainingstag; Ergebnis (Runden, Wiederholungen, Strecke) an der Plan-Erledigung',
    // Alle Felder sind neu und optional: bestehende Termine bleiben ganztägig, ohne Erinnerung, ohne Ergebnis.
    run: (data: any) => ({ ...data, version: 47 }),
  },
  {
    from: 47,
    to: 48,
    describe: 'Gespeicherte Bewegungsanalysen (Lauf, Hantelweg; nur Kennzahlen, «nicht validiert»), eigene Grenzen am Block, Höchstalter des Coachs am Athleten, RPE «nicht erfasst» an der Tagebuch-Einheit',
    // Neue Listen und Einstellungen beginnen leer; bestehende Tagebuch-Einheiten
    // behalten ihre RPE. Die Werte, die bis Version 47 auf dem Gerät lagen
    // (`kydon.ownBounds.v1`, `kydon.coachMaxAge.v1`), übernimmt der Ladeweg
    // (`lib/store/legacySettings.ts`): eine Migration sieht nur den Bestand,
    // nicht den übrigen Gerätespeicher, und eine Importdatei hat ihn nicht.
    run: (data: any) => ({
      ...data,
      version: 48,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...athlete,
        motionEntries: athlete.motionEntries ?? [],
        coachMaxAge: athlete.coachMaxAge ?? { defaultDays: null, perTest: {} },
      })),
    }),
  },
  {
    from: 48,
    to: 49,
    describe: 'Bewegungsdaten je Kamerasatz am Trainingssatz, Kalibrierungen der Kamera am Athleten, Sprungauswertung als Bewegungsanalyse; erweiterte Lauf- und Hantelzusammenfassung (alles optional, nur verdichtete Zahlen)',
    // Nur die neue Liste beginnt leer. Bestehende Sätze und Bewegungsanalysen
    // bleiben, wie sie sind: alle neuen Felder sind optional.
    run: (data: any) => ({
      ...data,
      version: 49,
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, calibrations: athlete.calibrations ?? [] })),
    }),
  },
  {
    from: 49,
    to: 50,
    describe:
      'Referenzstempel am Ergebnis, Satzgewicht darf leer sein, bis 300 Wiederholungen, bis 250 Teilnehmende je Testtag, Abwesende und Ausgelassene, Markierung des Eigenprofils; eindeutig als Plan-Ausdauer erkennbare «Kraft»-Einträge im Tagebuch berichtigt',
    // Werte bleiben, wie sie sind: eine alte 0 kg ist von «leer» nicht zu
    // unterscheiden. Berichtigt wird nur die Art, und nur bei eindeutiger Herkunft.
    run: (data: any) => ({
      ...data,
      version: 50,
      athletes: (data.athletes ?? []).map((athlete: any) => ({
        ...correctEnduranceKind(athlete),
        isSelf: athlete?.id === 'athlete-1' && !String(athlete?.name ?? '').trim(),
      })),
    }),
  },
  {
    from: 50,
    to: 51,
    describe: 'Löschmarken je Athlet und für den Bestand (aus dem Änderungsnachweis übernommen, soweit er sie kennt), Plan-Status «pausiert», mehr Platz in Listen für das Zusammenführen',
    // Bestehende Einträge bleiben, wie sie sind; kein Plan wechselt den Status.
    run: (data: any) => ({
      ...data,
      version: 51,
      deletions: data.deletions ?? [],
      athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, deletions: athlete?.deletions ?? deletionsFromAudit(athlete) })),
    }),
  },
  {
    from: 51,
    to: 52,
    describe: 'Sätze im Trainingslog können «mehr als 5 in Reserve» tragen',
    // Das Feld ist optional; bestehende Sätze bleiben, wie sie sind.
    run: (data: any) => ({ ...data, version: 52 }),
  },
  {
    from: 52,
    to: 53,
    describe: 'Einwilligungen der Gesundheitsschicht mit Kennung je Zusage: die Listen entstehen aus den bisherigen zwei Zeitpunkten (domain/healthConsent.ts)',
    run: (data: any) => ({
      ...data,
      version: 53,
      athletes: (data.athletes ?? []).map((athlete: any) => (Array.isArray(athlete?.health?.consents) ? { ...athlete, health: { ...athlete.health, consents: athlete.health.consents.map((c: any) => regranted(athlete.health, c)) } } : athlete)),
    }),
  },
  {
    from: 53,
    to: 54,
    describe: 'Tagesregel: Platz für die Listen je Tag. Sie entstehen beim ersten Vergleich mit dem Konto, nicht hier (domain/syncDays.ts)',
    run: (data: any) => ({ ...data, version: 54, athletes: (data.athletes ?? []).map((athlete: any) => ({ ...athlete, tage: athlete?.tage ?? null })) }),
  },
  {
    from: 54,
    to: 55,
    describe: 'Kennung je Eintrag an Körperwerten, Profil, Athlet und Plänen. Bestehendes trägt keine und bleibt, wie es ist (domain/entryStamps.ts)',
    run: (data: any) => ({ ...data, version: 55 }),
  },
  {
    from: 55,
    to: 56,
    describe: 'Eine Kennung je Messergebnis, Einheit, Termin und allem Übrigen, das als Ganzes verglichen wird. Bestehendes trägt keine und bleibt, wie es ist (domain/entryStamps.ts)',
    run: (data: any) => ({ ...data, version: 56 }),
  },
  {
    from: 56,
    to: 57,
    describe: 'Eine Person behält alle Anlagezeitpunkte ihrer zusammengeführten Geräte (domain/birth.ts)',
    // Das Feld ist optional; bestehende Personen haben den einen, den sie tragen.
    run: (data: any) => ({ ...data, version: 57 }),
  },
  {
    from: 57,
    to: 58,
    describe: 'Eine Person trägt ihre feste Kennung vom Server (domain/birth.ts)',
    // Bestehende bekommen hier keine: Welche es ist, weiss nur das Konto. Sie kommt mit dem nächsten Abgleich.
    run: (data: any) => ({ ...data, version: 58 }),
  },
]

/**
 * Stand der Widerruf VOR der Einwilligung und gibt es Einträge, dann galt sie:
 * das Löschen beim Widerruf hatte die Liste geleert, erfasst wurde danach. Ab
 * 53 sagt das die Schreibweise von `withdrawnAt`. Ohne Einträge bleibt offen, ob
 * nur die Uhr nachging: das ist dann unklar, und es wird gefragt.
 */
function regranted(health: any, c: any): unknown {
  const list = health[({ lab: 'labs', symptoms: 'symptoms', cycle: 'cycle', selfImage: 'selfImage', meds: 'meds', photos: 'photos' } as Record<string, string>)[c?.category] ?? '']
  // Mehr als drei Stellen schrieb schon die neue Fassung: dort steht es richtig.
  const ms = (at: unknown) => (typeof at === 'string' ? Date.parse(at.replace(/(\.\d{3})\d+Z$/, '$1Z')) : NaN)
  const again = !/\.\d{4,}Z$/.test(String(c?.withdrawnAt)) && ms(c?.grantedAt) > ms(c?.withdrawnAt)
  return again && Array.isArray(list) && list.length > 0 ? { ...c, withdrawnAt: new Date(ms(c.withdrawnAt)).toISOString().replace('Z', '000000Z') } : c
}

/** Was der Änderungsnachweis als gelöscht führt und was nicht wieder da ist. */
function deletionsFromAudit(athlete: any): unknown[] {
  const areas: Record<string, string> = { result: 'results', assessment: 'assessments', focus: 'focuses' }
  const marks = new Map<string, unknown>()
  for (const e of Array.isArray(athlete?.audit) ? athlete.audit : []) {
    const area = areas[e?.entity]
    if (e?.action !== 'deleted' || !area || typeof e.entityId !== 'string' || !e.entityId || typeof e.at !== 'string') continue
    if (Array.isArray(athlete[area]) && athlete[area].some((x: any) => x?.id === e.entityId)) continue
    if (!marks.has(`${area}/${e.entityId}`)) marks.set(`${area}/${e.entityId}`, { area, id: e.entityId, at: e.at, n: 1, gone: true })
  }
  return [...marks.values()]
}

export interface LoadReport {
  /** Wurde der Bestand von einer älteren Version angehoben? */
  migratedFrom: number | null
  /** Der Bestand stammt aus einer neueren App-Version. */
  fromNewerVersion: boolean
  /** Abgewiesene Datensätze mit Begründung. */
  rejected: { kind: string; id: string; reason: string }[]
  /**
   * Dieselben Datensätze mit ihrem Rohwert. Der Ladeweg legt sie auf dem
   * Gerät ab (`localStore.ts`), damit ein Fehler im Schema keine Daten
   * kostet: nach einer Korrektur lassen sie sich wieder einlesen.
   */
  quarantine: QuarantineEntry[]
  /**
   * Übernommen, aber ohne einen unmöglichen Nebenwert (`repairSideValues`),
   * mit dem ursprünglichen Rohwert. Der Eintrag selbst ist vollständig lesbar
   * und zählt deshalb nicht als abgewiesen.
   */
  repaired: QuarantineEntry[]
}

/** Begründung ausgebesserter Einträge. */
export const REPAIRED = 'side_value_removed'

export interface QuarantineEntry {
  kind: string
  id: string
  reason: string
  raw: unknown
  /** Nur bei Ausgebessertem: die geleerten Angaben, etwa `sessions.0.fluidMl`. */
  removed?: string[]
}

export interface ParseOutcome {
  data: ValidatedData | null
  report: LoadReport
}

const emptyReport = (): LoadReport => ({ migratedFrom: null, fromNewerVersion: false, rejected: [], quarantine: [], repaired: [] })

/**
 * Einen einzelnen Athleten aus fremder Quelle pruefen — etwa ein Dokument vom
 * Server. Fehlende Felder bekommen ihre Vorgaben (ein Dokument von vor der
 * Tabellentrennung traegt keine `meals`), Unbekanntes faellt weg. Null,
 * wenn der Kern nicht stimmt.
 */
export function parseAthlete(raw: unknown): ValidatedAthlete | null {
  const parsed = athleteSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export function emptyAthlete(id = 'athlete-1'): ValidatedAthlete {
  return {
    id,
    name: '',
    // Nur der erste Athlet eines Bestands ist das Eigenprofil; Angelegte tragen neue IDs.
    isSelf: id === 'athlete-1',
    profile: profileSchema.parse({}),
    biometrics: [],
    assessments: [],
    results: [],
    observations: [],
    diary: [],
    tage: {},
    diaryFields: [],
    workouts: [],
    trainingBlocks: [],
    planTemplates: [],
    customExercises: [],
    activities: [],
    shareCheckins: false,
    decisions: [],
    cockpit: { sleepDropPct: 15, energyDropPct: 15, stressRisePct: 25, weightChangePctWeek: 1, adherenceBelow: 4, minCompletenessPct: 70 },
    meals: [],
    nutrition: { pal: 1.55 },
    health: { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
    peakWeeks: [],
    archived: false,
    notes: '',
    consent: { grantedAt: null, grantedBy: '', forMinor: false, withdrawnAt: null },
    focuses: [],
    audit: [],
    insightState: [],
    motionEntries: [],
    coachMaxAge: { defaultDays: null, perTest: {} },
    calibrations: [],
    referenceReps: [],
    deletions: [],
    createdAt: new Date().toISOString(),
  }
}

export function emptyData(): ValidatedData {
  const athlete = emptyAthlete()
  return {
    version: CURRENT_SCHEMA_VERSION,
    testDays: [],
    deletions: [],
    branding: brandingSchema.parse({}),
    lastExportAt: null,
    role: 'solo',
    athletes: [athlete],
    activeAthleteId: athlete.id,
  }
}

/**
 * Rohdaten in einen gültigen Bestand überführen.
 *
 * Einzelne beschädigte Datensätze führen nicht zum Verwerfen des Ganzen: was
 * gültig ist, wird übernommen, der Rest wird im Bericht benannt. Ein Nutzer,
 * dem ein Eintrag kaputtgeht, verliert nicht seine ganze Historie.
 */
export function parseStoredData(raw: unknown): ParseOutcome {
  const report = emptyReport()
  if (!raw || typeof raw !== 'object') return { data: null, report }

  let working = raw as any
  const version = Number(working.version)

  if (!Number.isFinite(version) || version < 1) return { data: null, report }

  if (version > CURRENT_SCHEMA_VERSION) {
    // Nichts anfassen: eine neuere App hat das geschrieben, wir würden beim
    // Speichern Felder verlieren, die wir nicht kennen.
    report.fromNewerVersion = true
    return { data: null, report }
  }

  if (version < CURRENT_SCHEMA_VERSION) {
    report.migratedFrom = version
    for (const migration of MIGRATIONS) {
      if (working.version === migration.from) working = migration.run(working)
    }
  }

  // Im Gerätespeicher stehen die Listen der Tagesregel kurz (`dayPack.ts`).
  working = { ...working, athletes: unpackAthletes(working.athletes) }

  // Bewegungsdaten an Trainingssätzen (ab Version 49) vorab prüfen: eine
  // beschädigte Zusammenfassung kommt mit Rohwert in den Bericht und fällt
  // allein weg, statt das ganze Training mitzunehmen.
  working = quarantineSetMotion(working, report)
  quarantineOverfullDays(working, report)
  // Erst das Ganze versuchen; scheitert es, Datensatz für Datensatz retten.
  let whole = storedDataSchema.safeParse(working)
  if (!whole.success) {
    const repaired = repairSideValues(working, report)
    if (repaired !== working) {
      working = repaired
      whole = storedDataSchema.safeParse(working)
    }
  }
  if (whole.success) return { data: whole.data, report }

  // Ab hier: Bereich für Bereich retten. Jedes Feld des Bestands und jedes
  // Feld eines Athleten wird einzeln geprüft, Listen Eintrag für Eintrag.
  // Was nicht passt, landet mit Rohwert im Bericht (`quarantine`) — der
  // Ladeweg legt es auf dem Gerät ab, statt es beim nächsten Speichern zu
  // verlieren. Ein kaputter Eintrag im Tagebuch kostet so genau diesen
  // Eintrag, nicht den Trainingsplan daneben.
  const source: Record<string, unknown> = isPlainObject(working) ? working : {}

  // Athletenweise retten. Ein beschädigter Datensatz bei einem Kunden darf
  // weder dessen übrige Historie noch die der anderen Kunden kosten.
  const rawAthletes: unknown[] = Array.isArray(source.athletes) ? source.athletes : []
  const athletes: ValidatedAthlete[] = []
  /** Personen, deren Kennung nicht zu lesen war und die eine neue bekommen. */
  const renamed: string[] = []

  for (const [index, raw] of rawAthletes.entries()) {
    const entry: Record<string, unknown> = isPlainObject(raw) ? raw : {}
    const readable = typeof entry.id === 'string' && entry.id !== ''
    const id = readable ? (entry.id as string) : `athlete-${index + 1}`
    if (!readable) {
      renamed.push(id)
      reject(report, 'athlete', id, 'id_unreadable', { id: entry.id ?? null })
    }
    const fields: Record<string, unknown> = { id }
    for (const [key, field] of Object.entries(athleteSchema.shape) as [string, z.ZodTypeAny][]) {
      if (key === 'id' || !(key in entry)) continue
      // Ein zu langer Name wird gekürzt statt verworfen: ihn zu verlieren
      // hiesse, den Athleten nicht wiederzuerkennen.
      const value = key === 'name' && typeof entry.name === 'string' ? entry.name.slice(0, 120) : entry[key]
      const part = salvage(field, value, key, id, report)
      if (part.ok) fields[key] = part.value
    }
    if (!('profile' in fields)) fields.profile = profileSchema.parse({})
    if (typeof fields.createdAt !== 'string') fields.createdAt = new Date().toISOString()
    // Über das Schema geparst statt zusammengesetzt: nur so greifen die
    // Vorgabewerte der einzelnen Felder, und der Typ ist wirklich erfüllt.
    const athlete = athleteSchema.safeParse(fields)
    if (athlete.success) athletes.push(athlete.data)
    else {
      reject(report, 'athlete', id, firstIssue(athlete.error), raw)
      athletes.push({ ...emptyAthlete(id), name: typeof fields.name === 'string' ? fields.name : '' })
    }
  }

  // Ein Bestand ohne Athleten wäre nicht darstellbar — lieber ein leerer
  // Athlet als eine App, die auf einer weissen Seite stehen bleibt.
  if (athletes.length === 0) athletes.push(emptyAthlete())

  // Passt die gewählte Kennung zu niemandem und war genau eine unlesbar, dann war es
  // diese Person. Sonst stünde still die erste der Liste da.
  const activeId =
    typeof source.activeAthleteId === 'string' && athletes.some((a) => a.id === source.activeAthleteId)
      ? source.activeAthleteId
      : renamed.length === 1
        ? renamed[0]
        : athletes[0].id

  // Die übrigen Felder des Bestands (Testtage, Branding, Rolle, Exportdatum)
  // auf dieselbe Weise; fällt eines ganz aus, gilt seine Vorgabe.
  const top: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(storedDataSchema.shape) as [string, z.ZodTypeAny][]) {
    if (key === 'version' || key === 'athletes' || key === 'activeAthleteId' || !(key in source)) continue
    const part = salvage(field, source[key], key, '-', report)
    if (part.ok) top[key] = part.value
  }

  const salvaged = storedDataSchema.safeParse({
    ...top,
    version: CURRENT_SCHEMA_VERSION,
    athletes,
    activeAthleteId: activeId,
  })
  if (salvaged.success) return { data: salvaged.data, report }

  // Bleibt der Bestand trotz allem ungültig (eine Regel über mehrere Felder),
  // dann nur mit den Athleten — die Felder oben sind im Bericht benannt.
  reject(report, 'store', '-', firstIssue(salvaged.error), top)
  return { data: { ...emptyData(), athletes, activeAthleteId: activeId }, report }
}

/**
 * Ein übervoller Testtag wird vom Schema auf 250 gekürzt: der Rohwert kommt
 * vorher in den Bericht, damit die Zuordnung nicht stillschweigend fehlt.
 */
function quarantineOverfullDays(working: any, report: LoadReport): void {
  if (!Array.isArray(working?.testDays)) return
  for (const [index, day] of working.testDays.entries()) {
    if ([day?.athleteIds, day?.absentIds].some((ids) => Array.isArray(ids) && ids.length > 250)) {
      reject(report, 'testDays', entryId(day, index), 'participants_trimmed', day)
    }
  }
}

/**
 * Freiwillige Nebenwerte je Liste, die ein Eintrag entbehren kann. Alles andere
 * (Messwert, Dauer, Datum) wird nicht geleert: ein halbes Ergebnis wäre
 * schlimmer als ein fehlendes (siehe `salvage`).
 */
const SIDE_VALUES: Record<string, { schema: z.ZodTypeAny; paths: readonly string[] }> = {
  testDays: { schema: testDaySchema, paths: ['conditions.temperatureC'] },
  results: { schema: resultSchema, paths: ['context.temperatureC', 'photo'] },
  diary: { schema: diaryEntrySchema, paths: ['weightKg', 'sleepHours', 'steps', 'sessions.*.carbsG', 'sessions.*.fluidMl', 'sessions.*.massBeforeKg', 'sessions.*.massAfterKg'] },
  peakWeeks: { schema: peakWeekSchema, paths: ['days.*.weightKg', 'days.*.posingMin'] },
  'health.labs': { schema: labEntrySchema, paths: ['refLow', 'refHigh'] },
  activities: { schema: activitySchema, paths: ['elevM', 'calories', 'cadence'] },
}

/** Ein Belegfoto entfällt ganz: Angeschnittene Bilddaten wären kein Beleg. */
const sidePath = <T extends PropertyKey>(kind: string, path: T[]): T[] => (kind === 'results' && path[0] === 'photo' ? path.slice(0, 1) : path)

export const isSideValue = (kind: string, path: string): boolean => SIDE_VALUES[kind]?.paths.includes(sidePath(kind, path.split('.')).join('.').replace(/\.\d+\./g, '.*.')) ?? false

/** Kopie mit `null` an der Stelle `path`. */
function cleared(value: unknown, path: readonly PropertyKey[]): unknown {
  if (path.length === 0) return null
  const [key, ...rest] = path
  if (Array.isArray(value)) return value.map((v, i) => (i === key ? cleared(v, rest) : v))
  return isPlainObject(value) ? { ...value, [key]: cleared(value[String(key)], rest) } : value
}

/**
 * Ein unmöglicher Nebenwert kostet nicht mehr den ganzen Eintrag.
 *
 * Das frühere Zahlenfeld las «21.5» je nach Browser als 215. Mit 215 °C fielen
 * beim nächsten Laden der Testtag weg und jedes Ergebnis, das seine Bedingungen
 * übernommen hatte, samt Messwert; mit zwei Millionen Schritten der ganze
 * Tagebuchtag. Die Angabe wird hier leer, der Rohwert steht im Bericht. Nur,
 * wenn der Eintrag sonst gültig ist.
 */
function repairSideValues(working: any, report: LoadReport): any {
  if (!isPlainObject(working)) return working
  const repair = (list: unknown, kind: string, owner: string): unknown => {
    if (!Array.isArray(list)) return list
    const { schema } = SIDE_VALUES[kind]
    let hit = false
    const next = list.map((entry: unknown, index) => {
      const parsed = schema.safeParse(entry)
      if (parsed.success) return entry
      const paths = parsed.error.issues.map((issue) => sidePath(kind, issue.path))
      if (!paths.every((path) => isSideValue(kind, path.join('.')))) return entry
      const fixed = paths.reduce((e: unknown, path) => cleared(e, path), entry)
      if (!schema.safeParse(fixed).success) return entry
      hit = true
      report.repaired.push({ kind, id: `${owner}/${entryId(entry, index)}`, reason: REPAIRED, raw: entry, removed: paths.map((path) => path.join('.')) })
      return fixed
    })
    return hit ? next : list
  }
  const testDays = repair(working.testDays, 'testDays', '-')
  let touched = testDays !== working.testDays
  const athletes = !Array.isArray(working.athletes)
    ? working.athletes
    : working.athletes.map((athlete: unknown, index) => {
        if (!isPlainObject(athlete)) return athlete
        const owner = typeof athlete.id === 'string' && athlete.id ? athlete.id : `athlete-${index + 1}`
        let next = athlete
        for (const kind of ['results', 'diary', 'peakWeeks', 'activities']) {
          const list = repair(athlete[kind], kind, owner)
          if (list !== athlete[kind]) next = { ...next, [kind]: list }
        }
        if (isPlainObject(athlete.health)) {
          const labs = repair(athlete.health.labs, 'health.labs', owner)
          if (labs !== athlete.health.labs) next = { ...next, health: { ...athlete.health, labs } }
        }
        if (next !== athlete) touched = true
        return next
      })
  return touched ? { ...working, testDays, athletes } : working
}

/**
 * Bewegungsdaten an Trainingssätzen prüfen, bevor der Bestand geprüft wird.
 * Ungültige Zusammenfassungen landen mit Rohwert in der Quarantäne und werden
 * entfernt; alles andere bleibt unberührt (dieselben Objekte, wo nichts
 * fehlte). Ohne diesen Schritt würde `motion.catch` sie still verwerfen.
 */
function quarantineSetMotion(working: any, report: LoadReport): any {
  if (!isPlainObject(working) || !Array.isArray(working.athletes)) return working
  let changed = false
  const athletes = working.athletes.map((athlete: unknown) => {
    if (!isPlainObject(athlete) || !Array.isArray(athlete.workouts)) return athlete
    let touched = false
    const workouts = athlete.workouts.map((workout: unknown) => {
      if (!isPlainObject(workout) || !Array.isArray(workout.exercises)) return workout
      let hit = false
      const exercises = workout.exercises.map((exercise: unknown) => {
        if (!isPlainObject(exercise) || !Array.isArray(exercise.sets)) return exercise
        let bad = false
        const sets = exercise.sets.map((set: unknown) => {
          if (!isPlainObject(set) || set.motion === undefined) return set
          const parsed = motionSetSchema.safeParse(set.motion)
          if (parsed.success) return set
          bad = true
          reject(report, 'workout.motion', `${String(athlete.id ?? '-')}/${String(workout.id ?? '-')}/${String(set.id ?? '-')}`, firstIssue(parsed.error), set.motion)
          const { motion: _motion, ...rest } = set
          return rest
        })
        if (!bad) return exercise
        hit = true
        return { ...exercise, sets }
      })
      if (!hit) return workout
      touched = true
      return { ...workout, exercises }
    })
    if (!touched) return athlete
    changed = true
    return { ...athlete, workouts }
  })
  return changed ? { ...working, athletes } : working
}

/** Die Form hinter `.default()`, `.optional()` und `.nullable()`. */
function core(schema: z.ZodTypeAny): z.ZodTypeAny {
  let s = schema
  while (s instanceof z.ZodDefault || s instanceof z.ZodOptional || s instanceof z.ZodNullable) {
    s = s._def.innerType as z.ZodTypeAny
  }
  return s
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function entryId(entry: unknown, index: number): string {
  const id = isPlainObject(entry) ? entry.id : undefined
  return typeof id === 'string' && id ? id : `#${index + 1}`
}

function reject(report: LoadReport, kind: string, id: string, reason: string, raw: unknown) {
  report.rejected.push({ kind, id, reason })
  report.quarantine.push({ kind, id, reason, raw })
}

/**
 * Einen Wert so weit retten, wie er sich retten lässt.
 *
 * Listen werden Eintrag für Eintrag geprüft, Objekte Feld für Feld (eine
 * Ebene je Aufruf, rekursiv). Ein Listeneintrag wird dagegen nur ganz oder
 * gar nicht übernommen: ein halbes Ergebnis — Wert da, Einheit weg — wäre
 * schlimmer als ein fehlendes, weil es aussieht wie ein gültiges.
 *
 * `ok: false` heisst: nichts Brauchbares, der Aufrufer nimmt die Vorgabe.
 * Alles Verworfene steht mit Rohwert im Bericht.
 */
function salvage(
  schema: z.ZodTypeAny,
  value: unknown,
  kind: string,
  owner: string,
  report: LoadReport,
): { ok: true; value: unknown } | { ok: false } {
  const whole = schema.safeParse(value)
  if (whole.success) return { ok: true, value: whole.data }

  const shape = core(schema)
  if (shape instanceof z.ZodArray && Array.isArray(value)) {
    const element = shape.element as z.ZodTypeAny
    const kept: unknown[] = []
    value.forEach((entry, index) => {
      const parsed = element.safeParse(entry)
      const doubtful = !parsed.success && element === healthConsentSchema ? doubtfulConsent(entry) : null
      if (parsed.success) kept.push(parsed.data)
      else if (doubtful) {
        kept.push(doubtful)
        reject(report, kind, `${owner}/${entryId(entry, index)}`, firstIssue(parsed.error), entry)
      } else reject(report, kind, `${owner}/${entryId(entry, index)}`, firstIssue(parsed.error), entry)
    })
    // zod 4: die Höchstzahl steht als Prüfung «max_length» am Schema.
    const maxCheck = (shape._zod.def.checks ?? []).map((c) => c._zod.def as { check?: string; maximum?: number }).find((d) => d.check === 'max_length')
    const max: number | undefined = maxCheck?.maximum
    if (max != null && kept.length > max) {
      for (const [index, entry] of kept.slice(max).entries()) {
        reject(report, kind, `${owner}/${entryId(entry, max + index)}`, `mehr als ${max} Einträge`, entry)
      }
      kept.length = max
    }
    const again = schema.safeParse(kept)
    if (again.success) return { ok: true, value: again.data }
    reject(report, kind, owner, firstIssue(again.error), kept)
    return { ok: false }
  }

  // Eine Einwilligung gilt ganz oder gar nicht: Fiele nur ihr unlesbares Ende weg, stünde sie als gültig da.
  if (shape instanceof z.ZodObject && isPlainObject(value) && kind !== 'consent') {
    const out: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(shape.shape as Record<string, z.ZodTypeAny>)) {
      if (!(key in value)) continue
      const part = salvage(field, value[key], `${kind}.${key}`, owner, report)
      if (part.ok) out[key] = part.value
    }
    const again = schema.safeParse(out)
    if (again.success) return { ok: true, value: again.data }
    reject(report, kind, owner, firstIssue(again.error), out)
    return { ok: false }
  }

  reject(report, kind, owner, firstIssue(whole.error), value)
  return { ok: false }
}

/**
 * Eine unlesbare Einwilligung der Gesundheitsschicht könnte widerrufen sein. Fiele sie einfach weg, brächte der nächste
 * Abgleich die alte Zusage vom Server als gültig zurück. Darum bleibt sie als unklar stehen (`domain/healthConsent.ts`):
 * Nichts wird gesendet, freigegeben oder gelöscht, bis der Mensch antwortet. `null`: Auch die Kategorie ist nicht zu lesen.
 */
function doubtfulConsent(entry: unknown): z.infer<typeof healthConsentSchema> | null {
  if (!isPlainObject(entry)) return null
  const { grantedAt } = healthConsentSchema.shape
  const at = grantedAt.safeParse(entry.grantedAt).data ?? null
  const doubt = {
    category: entry.category,
    grantedAt: at,
    withdrawnAt: null,
    version: typeof entry.version === 'string' ? entry.version.slice(0, 20) : '',
    // Ein Widerruf, der keine Zusage nennt: Jede, die von ihm nichts wusste, ist unklar, auch eine von einem anderen Gerät.
    withdrawals: [{ at: UNREADABLE_AT, grants: [] }],
    grants: at ? [{ at, version: typeof entry.version === 'string' ? entry.version.slice(0, 20) : '', knew: [], doubts: ['unlesbar'] }] : [],
  }
  return healthConsentSchema.safeParse(doubt).data ?? null
}
/** Trägt mehr als drei Stellen, also die Kennung einer neuen Fassung: Die Zeit entscheidet dann nichts. */
const UNREADABLE_AT = '1970-01-01T00:00:00.0000001Z'

function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0]
  return issue ? `${issue.path.join('.') || '(Wurzel)'}: ${issue.message}` : 'unbekannt'
}
