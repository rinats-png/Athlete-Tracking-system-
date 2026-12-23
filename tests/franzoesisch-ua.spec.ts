import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('Französisch nennt die Lasteinheit überall «UA»', () => {
  for (const file of ['fr.json', 'fr.extra.json', 'content/fr.json']) {
    expect(readFileSync(`src/i18n/${file}`, 'utf8'), file).not.toMatch(/\bAU\b/)
  }
})

test('kein Bildschirm schreibt die Einheit «AU» fest in den Code', () => {
  const fest = (readdirSync('src', { recursive: true }) as string[])
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) => readFileSync(`src/${f}`, 'utf8').split('\n')
      .flatMap((line, i) => (/\bAU\b/.test(line) && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line) && !/unit === 'AU'/.test(line) ? [`${f}:${i + 1}`] : [])))
  expect(fest).toEqual([])
})

test('französische Bildschirme zeigen «UA», nirgends «AU»', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    const day = new Date().toLocaleDateString('sv')
    const at = new Date().toISOString()
    a.diary = [...a.diary.filter((e: { day: string }) => e.day !== day),
      { id: 'ua', day, sessions: [{ id: 'uas', kind: 'strength', durationMin: 60, rpe: 5, note: '' }], note: '', createdAt: at, updatedAt: at }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.locale', 'fr')
  })
  for (const pfad of ['/belastung', '/tagebuch', '/woche', '/cockpit', '/profil']) {
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    const main = page.locator('main')
    await expect(main, pfad).toContainText('UA', { useInnerText: true })
    // «DU … AU …» (bis) ist Französisch, keine Einheit: dort steht eine Jahreszahl davor.
    await expect(main, pfad).not.toContainText(/(?<!\d{4}\s)\bAU\b/, { useInnerText: true })
  }
})
