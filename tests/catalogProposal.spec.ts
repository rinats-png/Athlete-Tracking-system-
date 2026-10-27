import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { focusFit, sportFocusRoles } from '../src/domain/search'

/** Katalog-Vorschlag A1–A3, B1–B3 (freigegeben 27.10.2026) und Einordnung in der Suche. */

test.describe('Katalog-Vorschlag', () => {
  test('A1: Feldtest F-v-Profil gehört zu Fussball, Basketball, Sprint, Karate (Zusatz)', () => {
    for (const id of ['football', 'basketball', 'sprint_athletics', 'karate']) {
      const d = DISCIPLINES.find((x) => x.id === id)!
      expect(d.tests.find((t) => t.slug === 'fv_profile_jump')?.role, id).toBe('optional')
    }
  })

  test('A2: der Labortest heisst «(Messsystem)», der Feldtest behält seinen Namen', () => {
    expect(getTest('force_velocity_jump_profile')?.name.de).toBe('Kraft-Geschwindigkeits-Sprungprofil (Messsystem)')
    expect(getTest('force_velocity_jump_profile')?.name.en).toBe('Force-velocity jump profile (measurement system)')
    expect(getTest('fv_profile_jump')?.name.de).not.toContain('Messsystem')
  })

  test('B1/B2: Körpergewicht nötig nur, wo eine Kennzahl es braucht', () => {
    expect(getTest('casualty_drag_20m')?.requiresBodyWeight).toBe(true)
    expect(getTest('sandbag_lunges_100m')?.requiresBodyWeight).toBe(true)
    expect(getTest('sandbag_lunges_100m')?.derivedMetrics).toContain('load_relative')
    for (const slug of ['drop_jump_rsi', 'bosco_jump_60s', 'plyo_push_up_10s', 'pistol_squat_test', 'dips_max_reps', 'inverted_row_max_reps', 'seated_med_ball_throw', 'force_velocity_jump_profile']) {
      expect(getTest(slug)?.requiresBodyWeight, slug).toBe(false)
    }
  })
})

test.describe('Suche: Ziel und Sportart', () => {
  test('Judo misst Griffkraft im Kerntest; eine Sportart ohne Grifftest nicht', () => {
    const judo = sportFocusRoles(DISCIPLINES.find((d) => d.id === 'judo'), TEST_CATALOG)
    expect(judo.grip).toBe('core')
    expect(focusFit(['grip', 'mobility'], judo)).toEqual({ core: ['grip'], optional: [], none: ['mobility'] })
    expect(sportFocusRoles(null, TEST_CATALOG)).toEqual({})
  })

  test('Bildschirm: bei «Griffkraft» steht je Übung das Ziel und, mit Sportart, was das Profil misst', async ({ page }) => {
    test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Übungen nur mit Trainingsbereich')
    await openDemo(page)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].profile.disciplineId = 'judo'
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await page.goto('/suche?q=Griffkraft', { waitUntil: 'domcontentloaded' })
    const fit = page.getByTestId('search-fit-EX_KB_085_FARMERS_WALK')
    await expect(fit).toContainText('Griffkraft')
    await expect(fit).toContainText('Judo misst das im Kerntest')
  })

  test('Impressum nennt die Open-Source-Bausteine und verlinkt die Hinweise', async ({ page }) => {
    await openDemo(page)
    await page.goto('/impressum', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('imprint-opensource')).toContainText('MuscleMap')
    await expect(page.getByTestId('imprint-opensource').getByRole('link')).toHaveAttribute('href', '/third-party-notices.txt')
    const res = await page.request.get('/third-party-notices.txt')
    expect(res.ok()).toBe(true)
    expect(await res.text()).toContain('GymCoach contributors')
  })
})
