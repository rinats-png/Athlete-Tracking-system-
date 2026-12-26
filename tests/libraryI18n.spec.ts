import { expect, test } from '@playwright/test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import type { ExerciseText, LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { idsOf, mapExercise, mapExerciseText, mapPlanWeeks, mapProgramIndex, numbersOf, textKey, translator, visibleTexts, type LibraryTable } from '../src/domain/libraryI18n'
import { auditPlan, resolveByName } from '../src/domain/library'
import { parseConditioning } from '../src/domain/sessionStart'

/**
 * Übersetzung der Trainingsbibliothek (132 Übungen, 16 Pläne, 37 Regeln):
 * jeder sichtbare Text hat in jeder der acht Sprachen eine Übersetzung,
 * Zahlen und Kennungen bleiben gleich, und was die Fachlogik aus den Texten
 * liest (Varianten-Namen, Mengen, Pausen, Prozent des 1RM), liest sie in
 * jeder Sprache gleich. Deutsch ist die Quelle (`scripts/buildLibrary.mjs`).
 */
const dir = new URL('../src/data/library/', import.meta.url)
const read = <T>(p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8')) as T
const LANGS = ['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as const

const exercises = read<LibraryExercise[]>('exerciseRegistry.json')
const index = read<ProgramIndex>('programIndex.json')
const categories = readdirSync(new URL('exerciseTexts/', dir)).map((f) => f.replace('.json', '')).sort()
const textsOf = (cat: string) => read<Record<string, ExerciseText>>(`exerciseTexts/${cat}.json`)
const planIds = readdirSync(new URL('plans/', dir)).map((f) => f.replace('.json', '')).sort()
const weeksOf = (id: string) => read<PlanWeek[]>(`plans/${id}.json`)

/** Bereich → sichtbare deutsche Texte (dieselbe Einteilung wie `scripts/libraryI18n.mjs`). */
const areas: Record<string, string[]> = {
  exercises: visibleTexts(exercises, (l, f) => l.map((e) => mapExercise(e, f))),
  index: visibleTexts(index, mapProgramIndex),
  plans: visibleTexts(planIds.flatMap(weeksOf), mapPlanWeeks),
  ...Object.fromEntries(categories.map((c) => [`texts_${c}`, visibleTexts(Object.values(textsOf(c)), (xs, f) => xs.map((x) => mapExerciseText(x, f)))])),
}
const table = (lang: string, area: string): LibraryTable => {
  const p = new URL(`i18n/${lang}/${area}.json`, dir)
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as LibraryTable) : {}
}

test.describe('Bibliothek in acht Sprachen: Tabellen', () => {
  test('Umfang: 132 Übungen, 16 Pläne, 37 Regeln — und kein Schlüssel doppelt vergeben', () => {
    expect(exercises).toHaveLength(132)
    expect(planIds).toHaveLength(16)
    expect(index.methodRules).toHaveLength(37)
    const all = new Map<string, string>()
    for (const s of Object.values(areas).flat()) {
      const k = textKey(s)
      expect(all.get(k) ?? s, `Schlüssel ${k} doppelt`).toBe(s)
      all.set(k, s)
    }
    expect(all.size).toBeGreaterThan(1500)
  })

  for (const lang of LANGS) {
    test(`${lang}: jeder sichtbare Text übersetzt, Zahlen und Kennungen gleich, keine verwaisten Einträge`, () => {
      const missing: string[] = []
      const changed: string[] = []
      for (const [area, texts] of Object.entries(areas)) {
        const t = table(lang, area)
        const keys = new Set(texts.map(textKey))
        expect(Object.keys(t).filter((k) => !keys.has(k)), `${lang}/${area}: verwaiste Schlüssel`).toEqual([])
        for (const de of texts) {
          const tr = t[textKey(de)]
          if (typeof tr !== 'string' || !tr.trim()) {
            missing.push(`${area}: ${de.slice(0, 80)}`)
            continue
          }
          if (JSON.stringify(numbersOf(tr)) !== JSON.stringify(numbersOf(de))) changed.push(`${area} Zahlen: ${de.slice(0, 60)} → ${tr.slice(0, 60)}`)
          if (JSON.stringify(idsOf(tr)) !== JSON.stringify(idsOf(de))) changed.push(`${area} Kennungen: ${de.slice(0, 60)} → ${tr.slice(0, 60)}`)
          if ((de.match(/et al\./g) ?? []).length !== (tr.match(/et al\./g) ?? []).length) changed.push(`${area} Quelle: ${de.slice(0, 60)}`)
        }
      }
      expect(changed.slice(0, 20), `${lang}: ${changed.length} verändert`).toEqual([])
      expect(missing.slice(0, 20), `${lang}: ${missing.length} fehlen`).toEqual([])
    })

    test(`${lang}: die Fachlogik liest die übersetzten Texte wie die deutschen`, () => {
      const exTr = exercises.map((e) => mapExercise(e, translator(table(lang, 'exercises'))))
      const idxTr = mapProgramIndex(index, translator(table(lang, 'index')))
      // Varianten-Namen zeigen auf dieselbe Übung.
      exercises.forEach((e, i) => {
        const de = [...e.regressions, ...e.progressions].map((n) => resolveByName(n, exercises)?.id ?? null)
        const tr = [...exTr[i].regressions, ...exTr[i].progressions].map((n) => resolveByName(n, exTr)?.id ?? null)
        expect(tr, `${lang} ${e.id}`).toEqual(de)
      })
      // Kennungen und Quellen der Regeln bleiben, Zahlengrenzen ebenso.
      idxTr.methodRules.forEach((r, i) => {
        const o = index.methodRules[i]
        expect([r.rule_id, r.review_status, r.evidence_refs]).toEqual([o.rule_id, o.review_status, o.evidence_refs])
        for (const [k, v] of Object.entries(o.dose_bounds)) if (Array.isArray(v)) expect(r.dose_bounds[k]).toEqual(v)
      })
      const strip = (a: ReturnType<typeof auditPlan>) => ({
        ...a,
        violations: a.violations.map(({ session: _s, ...v }) => v),
        findings: a.findings.map(({ session: _s, ...f }) => f),
        templateMismatches: a.templateMismatches.map(({ session: _s, ...m }) => m),
      })
      for (const id of planIds) {
        const de = weeksOf(id)
        const tr = mapPlanWeeks(de, translator(table(lang, 'plans')))
        const head = index.plans.find((p) => p.plan_id === id)!
        const headTr = idxTr.plans.find((p) => p.plan_id === id)!
        // Mengen, Prozent des 1RM, Pausen: dieselben Befunde in jeder Sprache.
        expect(strip(auditPlan(headTr, tr, idxTr, exTr)), `${lang} ${id}`).toEqual(strip(auditPlan(head, de, index, exercises)))
        de.forEach((w, wi) =>
          w.sessions.forEach((s, si) =>
            s.items.forEach((it, ii) => {
              const t = tr[wi].sessions[si].items[ii]
              if (it.kind !== 'conditioning' || t.kind !== 'conditioning') return
              const a = parseConditioning(it.description, it.modality, it.duration_min)
              const b = parseConditioning(t.description, t.modality, t.duration_min)
              expect(b && { ...b, planText: '' }, `${lang} ${id}: ${it.description} → ${t.description}`).toEqual(a && { ...a, planText: '' })
            }),
          ),
        )
      }
    })
  }
})

test.describe('Bibliothek in acht Sprachen: Bildschirm', () => {
  const openEnglish = async (page: import('@playwright/test').Page) => {
    const { openDemo } = await import('./helpers')
    await openDemo(page)
    await page.evaluate(() => localStorage.setItem('kydon.locale', 'en'))
    await page.reload({ waitUntil: 'domcontentloaded' })
  }
  const en = (area: string, de: string) => table('en', area)[textKey(de)]

  test('Übungsdetail auf Englisch: Name, Abschnitt, Ausführung, Transfer englisch; Quellen unverändert', async ({ page }) => {
    await openEnglish(page)
    const e = exercises.find((x) => x.id === 'EX_STR_BAR_001_KNIEBEUGE')!
    const x = textsOf(e.category)[e.id]
    await page.goto(`/plan/uebungen/${e.id}`, { waitUntil: 'domcontentloaded' })
    const detail = page.getByTestId('exercise-detail')
    await expect(detail.getByRole('heading', { level: 1 })).toHaveText(en('exercises', e.name))
    await page.getByTestId('ex-steps-toggle').click()
    await expect(page.getByTestId('ex-steps')).toContainText(en(`texts_${e.category}`, x.steps[0]))
    await expect(page.getByTestId('ex-steps')).not.toContainText(x.steps[0])
    await expect(page.getByTestId('ex-transfer')).toContainText(en(`texts_${e.category}`, x.transfer).slice(0, 60))
    for (const s of x.sources) await expect(page.getByTestId('ex-transfer')).toContainText(s.label)
  })

  test('Plandetail auf Englisch: Titel, Einheiten, Regeln englisch', async ({ page }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bibliothekspläne sind ungeprüft und nur in der Vorschau offen (Regel 11)')
    await openEnglish(page)
    const plan = index.plans.find((p) => p.plan_id === 'PLN_RUN5K_BASE_8W')!
    const w1 = weeksOf(plan.plan_id)[0]
    await page.goto(`/plan/programme/${plan.plan_id}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(en('index', plan.title))
    await expect(page.getByTestId('prog-session-0')).toContainText(en('plans', w1.sessions[0].name))
    await expect(page.getByTestId('prog-session-0')).not.toContainText(w1.sessions[0].name)
    await page.getByTestId('prog-background').locator('summary').click()
    const rule = index.methodRules.find((r) => r.rule_id === plan.method_rule_ids[0])!
    await expect(page.getByTestId(`prog-rule-${rule.rule_id}`)).toContainText(en('index', rule.name))
    await expect(page.getByTestId('prog-about')).toContainText(en('index', plan.prerequisites))
  })
})
