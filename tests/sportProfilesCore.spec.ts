import { expect, test } from '@playwright/test'
import { DISCIPLINES, coreSlugs, disciplineById } from '../src/data/sportProfiles'
import { PROMOTED_CORE, masterV2Role } from '../src/data/sportProfilesMasterV2'
import { MAX_REQUIRED_TESTS } from '../src/data/coachSettings'
import { getTest } from '../src/data/testCatalog'

/**
 * Pflichttests (Entscheidung des Auftraggebers, 28.10.2026): Profile mit
 * weniger als sechs Kerntests sind ergänzt — nur mit Tests, die die
 * Mastertabelle v2 für genau diese Disziplin als «Kern» nennt, höchstens bis
 * sechs, in Tabellenreihenfolge. Nichts erfunden: wo kein solcher Beleg
 * existiert, bleibt das Profil kleiner (Liste in docs/trainingsbibliothek.md).
 */

const V2_KERN = 'Mastertabelle v2 (Kern)'

test.describe('Kerntests: Ergänzung aus der Mastertabelle v2', () => {
  test('jede Hochstufung ist in der Tabelle als «Kern» dieser Disziplin belegt, ein Feldtest und jetzt Kerntest', () => {
    for (const [id, slugs] of Object.entries(PROMOTED_CORE)) {
      const d = disciplineById(id)
      expect(d, id).toBeTruthy()
      for (const slug of slugs) {
        expect(masterV2Role(id, slug), `${id} → ${slug}`).toBe('Kern')
        const entry = d!.tests.find((t) => t.slug === slug)
        expect(entry, `${id} → ${slug}`).toMatchObject({ role: 'core', provenance: 'master_table', documentLabel: V2_KERN })
        expect(getTest(slug)?.setting ?? 'field', `${id} → ${slug}`).toBe('field')
      }
    }
  })

  test('ergänzt wurde nur, wo vorher weniger als sechs Kerntests standen, und höchstens bis sechs', () => {
    for (const [id, slugs] of Object.entries(PROMOTED_CORE)) {
      const core = coreSlugs(disciplineById(id)!)
      expect(core.length - slugs.length, `${id}: vorher`).toBeLessThan(MAX_REQUIRED_TESTS)
      expect(core.length, `${id}: nachher`).toBeLessThanOrEqual(MAX_REQUIRED_TESTS)
      // Die Ergänzungen stehen hinter den bisherigen Kerntests: die Reihenfolge der alten bleibt.
      expect(core.slice(-slugs.length), id).toEqual(slugs)
    }
  })

  test('keine «Zusatz»-Nennung und keine Ergänzung mit eigenem Grund trägt ein Profil', () => {
    for (const d of DISCIPLINES) {
      for (const t of d.tests.filter((x) => x.role === 'core')) {
        expect(t.provenance, `${d.id} → ${t.slug}`).not.toBe('addition')
        if (t.documentLabel?.startsWith('Mastertabelle v2')) expect(t.documentLabel, `${d.id} → ${t.slug}`).toBe(V2_KERN)
      }
    }
  })

  test('Regel vollständig angewandt: unter sechs bleibt kein belegter «Kern»-Kandidat übrig', () => {
    const kept: string[] = []
    for (const d of DISCIPLINES) {
      const core = coreSlugs(d)
      const left = d.tests.filter((t) => t.role === 'optional' && t.documentLabel === V2_KERN && (getTest(t.slug)?.setting ?? 'field') === 'field')
      if (core.length < MAX_REQUIRED_TESTS && left.length > 0) kept.push(d.id)
    }
    expect(kept).toEqual([])
    // Mehr Kandidaten als Plätze: die Tabellenreihenfolge entscheidet, der Rest bleibt Zusatztest.
    expect(coreSlugs(disciplineById('football')!)).toEqual(['sprint_20m', 'countermovement_jump', 'illinois_agility', 'run_5min_mas', 'ift_30_15', 'copenhagen_adductor_hold'])
    expect(disciplineById('football')!.tests.find((t) => t.slug === 'single_leg_hamstring_bridge')?.role).toBe('optional')
    expect(coreSlugs(disciplineById('general_fitness')!).slice(-2)).toEqual(['gpp_circuit', 'pistol_squat_test'])
    expect(disciplineById('boxing')!.tests.find((t) => t.slug === 'plyo_push_up_10s')?.role).toBe('optional')
  })

  test('Verteilung der Kerntests ist gezählt (darf sich ändern, aber nie unbemerkt)', () => {
    const hist: Record<number, number> = {}
    for (const d of DISCIPLINES) hist[coreSlugs(d).length] = (hist[coreSlugs(d).length] ?? 0) + 1
    expect(hist).toEqual({ 2: 7, 3: 5, 4: 7, 5: 11, 6: 23 })
  })

  test('800 m und 1500 m: Kernsatz aus dem Gesamtmaster v3 vorn, dahinter die «Kern»-Nennungen der Tabelle', () => {
    const gesamt = /^Gesamtmaster v3, 8\.\d/
    const expected: Record<string, [string[], string[]]> = {
      run_800m: [['sprint_30m', 'run_1000m', 'cooper_12min', 'repeated_sprint_ability'], ['run_3min_all_out', 'flying_sprint_20m']],
      run_1500m: [['cooper_12min', 'threshold_run_30min', 'run_1000m', 'sprint_30m'], ['critical_speed_run', 'run_5min_mas']],
    }
    for (const [id, [old, added]] of Object.entries(expected)) {
      const d = disciplineById(id)!
      expect(coreSlugs(d), id).toEqual([...old, ...added])
      for (const slug of old) expect(d.tests.find((t) => t.slug === slug)?.documentLabel, `${id} → ${slug}`).toMatch(gesamt)
      for (const slug of added) expect(masterV2Role(id, slug), `${id} → ${slug}`).toBe('Kern')
      // «Zusatz»-Nennungen der Tabelle bleiben Zusatztests.
      for (const t of d.tests.filter((x) => x.documentLabel === 'Mastertabelle v2 (Zusatz)')) expect(t.role, `${id} → ${t.slug}`).toBe('optional')
    }
    // Einen eigenen 800-m- oder 1500-m-Zeitlauf nennt die Tabelle nicht: es gibt keinen, und keiner wurde erfunden.
    for (const slug of ['run_800m', 'run_1500m']) expect(getTest(slug), slug).toBeUndefined()
  })
})
