import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { AUSLIEFERBAR, BEREICH_MOTIV, BEWEGUNG_MOTIV, MOTIVE, PLATZHALTER, SPORT_MOTIV, motivFuer, type MotivEintrag } from '../src/data/motive'
import { APP_LOCALES } from '../src/i18n/locales'
import { AREAS } from '../src/domain/areas'
import { DISCIPLINES } from '../src/data/sportProfiles'

/** Bildregister: Zuordnung, Rechte, Alternativtexte. Keine Seite nötig. */

const datei = (pfad: string) => existsSync(new URL(`../public${pfad.split('?')[0]}`, import.meta.url))
const alle = Object.entries(MOTIVE) as [string, MotivEintrag][]

test('jede Disziplin und jeder Bereich ist zugeordnet', () => {
  for (const d of DISCIPLINES) expect(SPORT_MOTIV[d.id], d.id).toBeDefined()
  expect(Object.keys(BEREICH_MOTIV).sort()).toEqual([...AREAS].sort())
})

test('Alternativtext in allen Sprachen, jede Kennung einmal im Register', () => {
  const register = readFileSync(new URL('../docs/design/BILDREGISTER.md', import.meta.url), 'utf8')
  for (const lang of APP_LOCALES) {
    const { motiv } = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.extra.json`, import.meta.url), 'utf8'))
    for (const [key] of alle) expect(motiv.alt[key], `${lang}: ${key}`).toBeTruthy()
    expect(motiv.uebung).toContain('{{name}}')
  }
  expect(new Set(alle.map(([, m]) => m.nr)).size).toBe(alle.length)
  for (const [key, m] of alle) expect(register).toContain(`| MB-${String(m.nr).padStart(2, '0')} \`${key}\` |`)
})

test('Breiten nur für auslieferbare Motive, jede Datei liegt vor', () => {
  for (const [key, m] of alle) {
    if (m.breiten.length) expect(AUSLIEFERBAR.has(m.rechte), key).toBe(true)
    for (const w of m.breiten) expect(datei(`/motive/${key}-${w}.webp`), `${key}-${w}`).toBe(true)
  }
})

test('ohne freigegebenes Motiv: neutraler Platzhalter, nie ein fremdes Bild', () => {
  expect(datei(PLATZHALTER)).toBe(true)
  const judo = motivFuer({ sport: 'judo', ansicht: 'held' })
  expect(judo).toMatchObject({ art: 'platzhalter', src: PLATZHALTER, altKey: null })
  // Cooper hat noch kein Foto und keine gleiche Übung.
  expect(motivFuer({ bewegung: 'cooper_12min', sport: 'judo', ansicht: 'held' }).art).toBe('platzhalter')
  // Unbekanntes und Objektschlüssel führen nicht ins Leere.
  expect(motivFuer({ sport: 'toString', ansicht: 'zeile' }).art).toBe('platzhalter')
  expect(motivFuer({ bewegung: 'constructor', ansicht: 'zeile' }).art).toBe('platzhalter')
})

test('Freisteller nur für dieselbe Übung, mit passendem Alternativtext', () => {
  const klimm = motivFuer({ bewegung: 'pull_up_max_reps', ansicht: 'zeile' })
  expect(klimm).toMatchObject({ art: 'freisteller', altKey: 'motiv.uebung' })
  expect(klimm.src).toContain('/uebungen/pull_up')
  expect(datei(klimm.src)).toBe(true)
  for (const bereich of AREAS) {
    const b = motivFuer({ bereich, ansicht: 'kachel' })
    expect(b.art, bereich).toBe('freisteller')
    expect(datei(b.src), b.src).toBe(true)
  }
  expect(new Set(AREAS.map((bereich) => motivFuer({ bereich, ansicht: 'kachel' }).src)).size).toBe(AREAS.length)
  for (const bewegung of Object.keys(BEWEGUNG_MOTIV)) expect(datei(motivFuer({ bewegung, ansicht: 'held' }).src), bewegung).toBe(true)
})
