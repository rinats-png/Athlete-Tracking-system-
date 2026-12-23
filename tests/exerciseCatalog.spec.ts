import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import type { ExerciseText, LibraryExercise } from '../src/domain/libraryTypes'
import { textKey } from '../src/domain/libraryI18n'
import { isVariantOf, plannedDose, resolveByName, setFieldsFor, substituteOptions, substitutes } from '../src/domain/library'
import { targetRepsOf } from '../src/domain/progression'

/**
 * R11.2 — fachliche Prüfung des Übungskatalogs (128 Übungen, seither 4 eigene dazu) als
 * automatische Prüffälle: was bei der Durchsicht von Hand aufgefallen ist,
 * soll beim nächsten Import nicht unbemerkt zurückkommen. Befund und
 * Begründungen: docs/r11/uebungskatalog-pruefung.md; Korrekturen:
 * content/library/kydon_exercise_registry_korrekturen.json.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T>(p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8')) as T
const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const byId = (prefix: string) => {
  const e = exercises.find((x) => x.id.startsWith(prefix))
  if (!e) throw new Error(prefix)
  return e
}
const textsOf = (cat: string) => read<Record<string, ExerciseText>>(`exerciseTexts/${cat}.json`)
const LANGS = ['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as const

test.describe('Übungskatalog: Konsistenz', () => {
  test('Kennung: Präfix = Kategorie, laufende Nummer 001–132 in Reihenfolge', () => {
    exercises.forEach((e, i) => {
      const m = e.id.match(/^EX_([A-Z_]+?)_(\d{3})_/)
      expect(m, e.id).not.toBeNull()
      expect(m![1], e.id).toBe(e.category)
      expect(Number(m![2]), e.id).toBe(i + 1)
    })
  })

  test('Name nennt ein Gerät → das Gerät steht in der Geräteliste', () => {
    const rules: [RegExp, string][] = [
      [/Langhantel/, 'eq_barbell'],
      [/Kurzhantel/, 'eq_dumbbell'],
      [/Kettlebell/, 'eq_kettlebell'],
      [/Kabel/, 'eq_cable'],
      [/Medizinball/, 'eq_medicine_ball'],
      [/Schlitten|Sled|Prowler/, 'eq_sled'],
      [/Sandbag|Sandsack/, 'eq_sandbag'],
      [/Landmine/, 'eq_landmine'],
      [/\bBand\b/, 'eq_resistance_band'],
      [/Kasten|\bBox\b/, 'eq_box'],
    ]
    for (const e of exercises) for (const [rx, q] of rules) if (rx.test(e.name)) expect(e.equipment, `${e.id}: ${e.name}`).toContain(q)
  })

  test('Varianten: jeder Name aufgelöst, nie die Übung selbst, keine Richtung widerspricht sich', () => {
    for (const e of exercises) {
      for (const n of [...e.regressions, ...e.progressions]) {
        const r = resolveByName(n, exercises)
        expect(r, `${e.id}: ${n}`).not.toBeNull()
        expect(r!.id, `${e.id}: ${n}`).not.toBe(e.id)
      }
      // A nennt B als Progression ⇒ B nennt A nicht ebenfalls als Progression (und umgekehrt).
      for (const n of e.progressions) expect(resolveByName(n, exercises)!.progressions.map((x) => resolveByName(x, exercises)?.id), `${e.id} ↔ ${n}`).not.toContain(e.id)
      for (const n of e.regressions) expect(resolveByName(n, exercises)!.regressions.map((x) => resolveByName(x, exercises)?.id), `${e.id} ↔ ${n}`).not.toContain(e.id)
    }
  })

  test('Variante bleibt in derselben Bewegungsfamilie: Liegestütz ↛ Rudern, Hängendes Knieheben ↛ Toes-to-Bar-Zirkel', () => {
    // Ziehen bleibt Ziehen, Drücken bleibt Drücken (Klimmzug → Inverted Row ist eine übliche Vorstufe);
    // geplanter und reaktiver Richtungswechsel sind eine Familie (Shuttle Run → reaktive Agilität).
    const family = (p: string) => (p === 'REACTIVE_AGILITY' ? 'COD_DECELERATION' : p.replace(/^(HORIZONTAL|VERTICAL)_/, ''))
    for (const e of exercises)
      for (const n of [...e.regressions, ...e.progressions]) {
        const r = resolveByName(n, exercises)!
        const shared = r.patterns.some((p) => e.patterns.map(family).includes(family(p)))
        // Ausnahmen mit Begründung: Landungstraining ↔ Sprünge (Vorstufe), Turkish Get-up → Plank (Rumpfstütz als Vorstufe),
        // Kettlebell Swing ↔ Snatch/Clean & Press (übliche Progression der Kettlebell-Ballistik).
        const known = ['EX_PLYO_065', 'EX_KB_081', 'EX_KB_078'].some((p) => e.id.startsWith(p) || r.id.startsWith(p))
        if (!known) expect(shared, `${e.id} → ${r.id}`).toBe(true)
      }
  })

  test('einseitige Übungen tragen den Seitenparameter', () => {
    const one = /einbeinig|einarmig|Einbein|Single-Leg|Single-Arm|Bulgar|Pistol|Ausfallschritt mit|Step-Up|Copenhagen|Seitstütz|Suitcase/i
    // Split Jerk: Standbein frei gewählt, keine Dosis je Seite; Hürden-Hops: ein- ODER beidbeinig.
    const exempt = ['EX_OLY_074', 'EX_PLYO_057']
    for (const e of exercises) if (one.test(e.name) && !exempt.some((p) => e.id.startsWith(p))) expect(e.parameters, `${e.id}: ${e.name}`).toContain('side')
  })

  test('Tragen wird über Strecke dosiert, nicht über Wiederholungen', () => {
    for (const e of exercises.filter((x) => x.patterns.includes('CARRY'))) {
      expect(e.parameters, e.id).toContain('distance_m')
      expect(e.parameters, e.id).not.toContain('reps')
      expect(setFieldsFor(e.parameters), e.id).toContain('distanceM')
    }
    expect(setFieldsFor(byId('EX_KB_085').parameters)).toEqual(['weightKg', 'distanceM', 'rpe'])
  })

  test('Ausführung: jeder Schritt ist ein Satz, keine Reste der Nummerierung («1–»)', () => {
    for (const e of exercises) for (const s of textsOf(e.category)[e.id].steps) expect(s.match(/\p{L}/gu)?.length ?? 0, `${e.id}: «${s}»`).toBeGreaterThanOrEqual(3)
    expect(textsOf('STR_BAR')[byId('EX_STR_BAR_014').id].steps[0]).toBe('Wie Back Squat.')
  })

  test('Muster passt zur Bewegung: Pike Push-up vertikal, Hurdle Hops Sprung, Push Press vertikal', () => {
    expect(byId('EX_BW_040').patterns).toEqual(['VERTICAL_PUSH'])
    expect(byId('EX_PLYO_057').patterns).toEqual(['JUMP_PLYOMETRIC'])
    expect(byId('EX_KB_080').patterns).toContain('VERTICAL_PUSH')
    // Keine Mobilisationsübung ohne MOBILITY_ROM, kein Sprung ohne Sprungmuster.
    for (const e of exercises.filter((x) => x.category === 'MOB')) expect(e.patterns, e.id).toContain('MOBILITY_ROM')
    for (const e of exercises.filter((x) => /Jump|sprung(?!gelenk)|\bHops?\b|Bound/i.test(x.name) && !/Seil|Rope|Landing/i.test(x.name))) expect(e.patterns, e.id).toContain('JUMP_PLYOMETRIC')
  })
})

test.describe('Übungskatalog: Sonderfälle', () => {
  test('EX_STR_ACC_033: Kennung bleibt, Inhalt = Beinbeuger stehend am Kabel', () => {
    const e = byId('EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ')
    expect(e.name).toBe('Beinbeuger stehend am Kabel (Standing Cable Leg Curl)')
    expect(e.name).not.toMatch(/Hip-Thrust|Sissy|nordic/i)
    expect(e.equipment).toEqual(['eq_cable'])
    expect(e.patterns).toEqual(['ACCESSORY_ISOLATION'])
    expect(e.parameters).toContain('side')
    expect(resolveByName(e.progressions[0], exercises)?.id).toBe('EX_BW_042_NORDIC_HAMSTRING_CURL')
    const t = textsOf('STR_ACC')[e.id]
    expect(t.steps[0]).toMatch(/mit Blick zur niedrigen Seilrolle/)
    expect(t.muscles).toMatch(/Kniebeuger-Funktion/)
    // Bild der Übung (R10) zeigt dieselbe Übung — die Zuordnung bleibt.
    expect(readFileSync(new URL('../src/data/exerciseImages.ts', import.meta.url), 'utf8')).toContain('EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ')
    for (const l of LANGS) {
      const tr = read<Record<string, string>>(`i18n/${l}/exercises.json`)[textKey(e.name)]
      expect(tr, l).toMatch(/Cable Leg Curl/)
    }
  })

  test('Wall Balls mit Medizinball, Step-Overs ohne erfundene HYROX-Station', () => {
    const wb = byId('EX_COND_123')
    expect(wb.name).toMatch(/Medizinball/)
    expect(wb.equipment).toEqual(['eq_medicine_ball'])
    const so = textsOf('COND')[byId('EX_COND_126').id]
    expect([so.cues, so.abilities, so.sportsNote, so.transfer].join(' ')).not.toMatch(/HYROX-Station|Wettkampfstation|50 Wdh/)
  })

  test('IMTP: ein zu langer Maximalversuch wird nicht «aerob»', () => {
    const imtp = textsOf('COND')[byId('EX_COND_128').id]
    expect(imtp.errors).not.toMatch(/aerob/)
    expect(imtp.errors).toMatch(/> 6 s/)
  })
})

test.describe('Übungskatalog: Übersetzungen', () => {
  const de = exercises.flatMap((e) => {
    const t = textsOf(e.category)[e.id]
    return [...t.steps, t.cues, t.errors, t.muscles, t.abilities, t.sportsNote, t.transfer].map((s) => ({ area: `texts_${e.category}`, s, id: e.id }))
  })
  const names = exercises.map((e) => ({ area: 'exercises', s: e.name, id: e.id }))
  const german = /(?<!\p{L})(und|nicht|oder|wird|durch|Kniebeuge|Langhantel|Kurzhantel|Wiederholung\p{L}*|Übung\p{L}*|Schulter\p{L}*)(?!\p{L})|ß/u

  for (const l of LANGS)
    test(`${l}: jeder Name und Text übersetzt, ohne deutsche Reste, Texte nie wörtlich deutsch`, () => {
      const tables: Record<string, Record<string, string>> = {}
      const table = (a: string) => (tables[a] ??= read<Record<string, string>>(`i18n/${l}/${a}.json`))
      for (const { area, s, id } of [...names, ...de]) {
        const tr = table(area)[textKey(s)]
        expect(tr, `${l} ${id}: ${s}`).toBeTruthy()
        expect(tr.match(german)?.[0] ?? null, `${l} ${id}: ${tr}`).toBeNull()
        // Namen dürfen international gleich lauten (Sled Push, 5-10-5 Shuttle Run); Texte nicht.
        if (area !== 'exercises' && s.split(/\s+/).length >= 4) expect(tr, `${l} ${id}`).not.toBe(s)
      }
    })

  test('alle Tabellen haben dieselben Schlüssel und kein Tabellenformat-Drift', () => {
    const areas = readdirSync(new URL('i18n/en/', dir)).sort()
    for (const l of LANGS) {
      expect(readdirSync(new URL(`i18n/${l}/`, dir)).sort(), l).toEqual(areas)
      for (const a of areas) expect(Object.keys(read<object>(`i18n/${l}/${a}`)).sort(), `${l}/${a}`).toEqual(Object.keys(read<object>(`i18n/en/${a}`)).sort())
    }
  })
})

test.describe('Übungskatalog: Ersatz', () => {
  const ids = (target: LibraryExercise, available: string[] = []) => substitutes(target, exercises, available, 8).map((e) => e.id)

  test('Sammelmuster «Isolation» macht keinen Ersatz: Beinbeuger → Nordic, nie Bizepscurl oder Bear Crawl', () => {
    const curl = byId('EX_STR_ACC_023')
    expect(ids(curl)).toContain('EX_BW_042_NORDIC_HAMSTRING_CURL')
    expect(ids(curl)).toContain(byId('EX_STR_ACC_033').id)
    expect(ids(curl)).not.toContain(byId('EX_STR_ACC_030').id)
    expect(ids(curl)).not.toContain(byId('EX_BW_050').id)
    expect(ids(byId('EX_STR_ACC_030'))).toEqual([])
    expect(isVariantOf(curl, byId('EX_BW_042'), exercises)).toBe(true)
    expect(isVariantOf(byId('EX_BW_042'), curl, exercises)).toBe(true)
  })

  test('Mobilisation und Kraft ersetzen einander nie', () => {
    for (const e of exercises) {
      const subs = substitutes(e, exercises, [], 8)
      for (const s of subs) expect(s.category === 'MOB', `${e.id} → ${s.id}`).toBe(e.category === 'MOB')
    }
    expect(ids(byId('EX_STR_BAR_010'))).not.toContain(byId('EX_MOB_106').id)
    expect(ids(byId('EX_CORE_109'))).not.toContain(byId('EX_MOB_099').id)
  })

  test('jeder Ersatz teilt ein bestimmtes Muster oder ist verknüpfte Variante', () => {
    const catchAll = new Set(['ACCESSORY_ISOLATION', 'MOBILITY_ROM'])
    for (const e of exercises)
      for (const s of substitutes(e, exercises, [], 8)) {
        const specific = s.patterns.some((p) => e.patterns.includes(p) && !catchAll.has(p))
        expect(specific || isVariantOf(e, s, exercises), `${e.id} → ${s.id}`).toBe(true)
      }
  })

  test('Varianten stehen vorn: Kniebeuge → Pausen-Kniebeuge und Frontkniebeuge unter den ersten drei', () => {
    const top = ids(byId('EX_STR_BAR_001')).slice(0, 3)
    expect(top).toContain(byId('EX_STR_BAR_002').id)
    expect(top.some((id) => id.startsWith('EX_STR_BAR_014'))).toBe(true)
    // Im Training (Plan-Ersatz zuerst) bleibt die Kette dieselbe.
    expect(substituteOptions(byId('EX_STR_BAR_001'), exercises).map((o) => o.exercise.id).slice(0, 3)).toEqual(top)
  })
})

test.describe('Übungskatalog: geplante Dosis', () => {
  test('Strecke, Dauer und Wiederholungen werden getrennt vorbelegt', () => {
    expect(plannedDose('8–10')).toEqual({ reps: 8, durationS: null, distanceM: null })
    expect(plannedDose('10 pro Seite')).toEqual({ reps: 10, durationS: null, distanceM: null })
    expect(plannedDose('30 s')).toEqual({ reps: null, durationS: 30, distanceM: null })
    expect(plannedDose('2 min')).toEqual({ reps: null, durationS: 120, distanceM: null })
    expect(plannedDose('45 m')).toEqual({ reps: null, durationS: null, distanceM: 45 })
    expect(plannedDose('20 m pro Seite')).toEqual({ reps: null, durationS: null, distanceM: 20 })
    expect(plannedDose(null)).toEqual({ reps: null, durationS: null, distanceM: null })
    expect(plannedDose('locker')).toEqual({ reps: null, durationS: null, distanceM: null })
    // Progressionsziel: eine Strecke ist kein Wiederholungsziel.
    expect(targetRepsOf('45 m')).toBeNull()
    expect(targetRepsOf('6–8')).toBe(8)
  })

  test('jede Dosisangabe der Pläne für Carries ist eine Strecke', () => {
    const carries = new Set(exercises.filter((e) => e.patterns.includes('CARRY')).map((e) => e.id))
    const plans = readdirSync(new URL('plans/', dir))
    let seen = 0
    for (const f of plans)
      for (const w of read<{ sessions: { items: { exercise_id?: string; reps?: string | null }[] }[] }[]>(`plans/${f}`))
        for (const s of w.sessions)
          for (const it of s.items)
            if (it.exercise_id && carries.has(it.exercise_id) && it.reps) {
              seen++
              expect(plannedDose(it.reps).distanceM, `${f} ${it.exercise_id} ${it.reps}`).not.toBeNull()
            }
    expect(seen).toBeGreaterThan(0)
  })
})

test('M-D04: «AMRAP−2» belegt keine Wiederholungszahl vor', () => {
  for (const dose of ['AMRAP−2', 'AMRAP −2', 'AMRAP-2']) expect(plannedDose(dose), dose).toEqual({ reps: null, durationS: null, distanceM: null })
})
