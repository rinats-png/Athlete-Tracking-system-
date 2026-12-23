import { expect, test } from '@playwright/test'
import { FakeServer, blankStore, device, filledStore, syncRun } from './syncServer'

/**
 * Unabhängige Abnahme: Auf einem neuen Gerät beginnt jemand einzutragen, während der
 * Bestand noch lädt. Das Eingetragene darf danach nicht still fehlen: entweder steht es
 * noch im Feld, oder die App sagt, wo es liegt. Geprüft an der Testeingabe; das Tagebuch
 * speichert beim Tippen und ist hier nicht betroffen.
 */
const FAELLE = [
  { name: 'Athlet mit Konto, eine Person', role: 'solo' as const, personen: 1 },
  { name: 'Trainer, zwei Personen', role: 'coach' as const, personen: 2 },
]
const SEITEN = [
  { pfad: '/tests/cooper_12min', feld: /^Distanz/, wert: '3000' },
]

for (const { name, role, personen } of FAELLE)
  for (const { pfad, feld, wert } of SEITEN)
    test(`Neues Gerät, ${name}, ${pfad}: die angefangene Eingabe geht nicht still verloren`, async ({ browser }) => {
      test.fail(true, 'Mangel PW-5: trifft der Bestand ein, beginnt der Bildschirm neu und das Eingetippte ist ohne Hinweis weg')
      const bestand = filledStore()
      bestand.role = role
      const erste = { ...bestand.athletes[0], id: 'ada', name: 'Ada', isSelf: role === 'solo' }
      bestand.athletes = [erste, { ...erste, id: 'bea', name: 'Bea' }].slice(0, personen)
      bestand.activeAthleteId = bestand.athletes[personen - 1].id
      const server = new FakeServer()
      await syncRun((await device(browser, server, bestand)).page)

      const { page } = await device(browser, server, { ...blankStore(), role })
      const halt = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
      await page.goto(pfad, { waitUntil: 'domcontentloaded' })
      const eingabe = page.getByLabel(feld).first()
      await eingabe.fill(wert)
      await halt.reached
      await expect(eingabe, 'vor dem Eintreffen').toHaveValue(wert)
      halt.release()
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map((a: { id: string }) => a.id).sort()), { timeout: 20_000 }).toEqual(['ada', 'bea'].slice(0, personen))
      await page.waitForTimeout(1500)
      const imFeld = await eingabe.inputValue()
      const hinweis = await page.getByTestId('gone-next').count()
      expect(imFeld === wert || hinweis > 0, `Feld: «${imFeld}», Hinweise: ${hinweis}`).toBe(true)
    })
