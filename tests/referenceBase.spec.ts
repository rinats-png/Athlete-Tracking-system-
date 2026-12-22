import { expect, test } from '@playwright/test'
import { KENNZAHLEN, pruefeReferenzbasis } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import type { ReferenzEintrag, Referenzbasis } from '../src/data/referenceBase/schema'
import { getTest } from '../src/data/testCatalog'

/**
 * Die Referenzbasis wird beim Bau geprüft. Diese Fälle halten fest, dass die
 * Prüfung kaputte Bestände wirklich ablehnt — jeder Fall beschädigt eine
 * Kopie des echten Bestands an genau einer Stelle.
 */

const META_JUNIOR = 'sjft-meta-sjft_index-male-junior'
const META_SENIOR = 'sjft-meta-sjft_index-male-senior'
const BAND = 'grip-intl-male-25-29'
const STUETZ = 'grip-dodds-male-25'

const kopie = (): Referenzbasis => structuredClone(REFERENZBASIS)

function eintrag(basis: Referenzbasis, id: string): ReferenzEintrag {
  const e = basis.eintraege.find((x) => x.id === id)
  if (!e) throw new Error(`${id} fehlt`)
  return e
}

/** Beschädigt eine Kopie und gibt die Befunde als einen Text zurück. */
function befunde(beschaedige: (b: Referenzbasis) => void): string {
  const basis = kopie()
  beschaedige(basis)
  return pruefeReferenzbasis(basis).join('\n')
}

function stufen(e: ReferenzEintrag) {
  if (e.statistik.art !== 'stufen') throw new Error(`${e.id} hat keine Stufen`)
  return e.statistik.stufen
}

function perzentile(e: ReferenzEintrag) {
  if (e.statistik.art !== 'perzentile') throw new Error(`${e.id} hat keine Perzentile`)
  return e.statistik.werte
}

test('der ausgelieferte Bestand ist ohne Befund', () => {
  expect(pruefeReferenzbasis(REFERENZBASIS)).toEqual([])
})

test('jede Kennzahl gehört zu einem Test im Katalog', () => {
  for (const [slug, kennzahlen] of Object.entries(KENNZAHLEN)) {
    const eintragImKatalog = getTest(slug)
    expect(eintragImKatalog, slug).toBeTruthy()
    const bekannt = [eintragImKatalog!.primaryMetric, ...(eintragImKatalog!.derivedMetrics ?? []), ...(eintragImKatalog!.referenceMetrics ?? [])]
    for (const key of Object.keys(kennzahlen)) expect(bekannt, `${slug}/${key}`).toContain(key)
  }
})

test('Zahlen stehen nur unter CC BY, gesperrte Arbeiten nur als Fundstelle', () => {
  // Gemeinfrei ist nur eine eigene Auswertung offener Daten oder eine Behördenveröffentlichung der USA mit Adresse; eigene Auswertungen freier Datensätze (CC BY) nennen deren DOI.
  for (const e of REFERENZBASIS.eintraege) {
    const eigen = e.herkunft?.fundweise === 'eigene_auswertung'
    const behoerde = e.nutzung.art === 'gemeinfrei' && /US-Bundesbehörde/.test(e.nutzung.lizenz) && /^https:\/\/www\.cdc\.gov\//.test(e.quelle.url ?? '')
    expect(eigen || behoerde || e.nutzung.art === 'cc_by', e.id).toBe(true)
    expect(e.nutzung.art === 'gemeinfrei' || e.quelle.doi || !eigen, e.id).toBeTruthy()
  }
  const gesperrt = REFERENZBASIS.fundstellen.filter((f) => f.grund !== 'zweitlesung_fehlt')
  expect(gesperrt.length).toBeGreaterThan(0)
  for (const f of REFERENZBASIS.fundstellen) expect(f).not.toHaveProperty('statistik')
  expect(
    befunde((b) => {
      Object.assign(b.fundstellen[0], { werte: [1, 2, 3] })
    }),
  ).toContain('Unrecognized key: "werte"')
  expect(
    befunde((b) => {
      Object.assign(eintrag(b, BAND).nutzung, { art: 'cc_by_nc' })
    }),
  ).toContain(`${BAND}: nutzung.art`)
  expect(
    befunde((b) => {
      const sperre = b.fundstellen.find((f) => f.grund === 'lizenz_nicht_kommerziell' && f.pmcid)!
      eintrag(b, BAND).quelle.pmcid = sperre.pmcid
    }),
  ).toContain('gesperrter Fundstelle')
})

/** Stichproben an den Grenzen, Tabelle der Zweitlesung. */
test('Grenzwert und Nachbarwert landen in der richtigen Stufe', () => {
  const stufe = (id: string, wert: number) => stufen(eintrag(kopie(), id)).find((s) => s.bis === null || wert <= s.bis)!.stufe
  expect(stufe(META_JUNIOR, 15.92)).toBe('poor')
  expect(stufe(META_JUNIOR, 15.93)).toBe('very_poor')
  expect(stufe(META_SENIOR, 15.43)).toBe('poor')
  expect(stufe(META_SENIOR, 15.44)).toBe('very_poor')
  expect(stufe('swft-totalThrows-all', 19)).toBe('bad')
  expect(stufe('swft-totalThrows-all', 35)).toBe('superior')
})

test('IDs: doppelt, fehlend oder leer', () => {
  expect(befunde((b) => void (eintrag(b, BAND).id = STUETZ))).toContain(`${STUETZ}: doppelte ID`)
  expect(befunde((b) => void (eintrag(b, BAND).id = ''))).toContain('ID fehlt')
  expect(befunde((b) => void Reflect.deleteProperty(eintrag(b, BAND), 'id'))).toContain('.id')
})

test('fehlende Angaben müssen ausdrücklich null sein', () => {
  expect(befunde((b) => void Reflect.deleteProperty(eintrag(b, BAND), 'gewichtsklasse'))).toContain(
    `${BAND}: gewichtsklasse`,
  )
})

test('Dubletten, Widersprüche und Überschneidungen', () => {
  const zweitschrift = (aendern: (e: ReferenzEintrag) => void) => (b: Referenzbasis) => {
    const e = structuredClone(eintrag(b, BAND))
    e.id = 'zweitschrift'
    aendern(e)
    b.eintraege.push(e)
  }
  expect(befunde(zweitschrift(() => {}))).toContain('Dublette')
  expect(befunde(zweitschrift((e) => void (perzentile(e)[0].wert -= 1)))).toContain('widerspricht')
  expect(befunde(zweitschrift((e) => void (e.alter.max = 34)))).toContain('überschneidet')
  expect(befunde(zweitschrift((e) => void (e.geschlecht = 'all')))).toContain('überschneidet')
})

test('unmögliche Einheiten, Kennzahlen und Alter', () => {
  expect(befunde((b) => void (eintrag(b, BAND).einheit = 'Würfe'))).toContain('unmögliche Einheit')
  expect(befunde((b) => void Object.assign(eintrag(b, BAND), { einheit: 'lbs' }))).toContain(`${BAND}: einheit`)
  expect(befunde((b) => void (eintrag(b, BAND).metricKey = 'gripLb'))).toContain('unbekannte Kennzahl')
  expect(befunde((b) => void (eintrag(b, BAND).richtung = 'lower_is_better'))).toContain('Richtung')
  expect(befunde((b) => void (eintrag(b, STUETZ).alter.max = 150))).toContain('unmögliches Alter 150')
  expect(befunde((b) => void (eintrag(b, BAND).alter.min = 31))).toContain('verdreht')
  expect(befunde((b) => void (eintrag(b, BAND).alter.min = null))).toContain('Untergrenze')
  expect(befunde((b) => void (eintrag(b, STUETZ).alter.max = 29))).toContain('Stützstelle')
})

test('widersprüchliche oder lückenhafte Schwellen', () => {
  expect(befunde((b) => void (stufen(eintrag(b, META_JUNIOR))[1].bis = 10))).toContain('widersprüchliche Schwellen')
  expect(befunde((b) => void (stufen(eintrag(b, META_JUNIOR))[1].bis = null))).toContain('offene Grenze')
  expect(befunde((b) => void (stufen(eintrag(b, META_JUNIOR)).at(-1)!.bis = 30))).toContain('Lücke')
  expect(befunde((b) => void stufen(eintrag(b, META_JUNIOR)).splice(2, 1))).toContain('lückenhafte')
  expect(befunde((b) => void stufen(eintrag(b, META_JUNIOR)).reverse())).toContain('vertauschte')
  expect(befunde((b) => void (stufen(eintrag(b, META_JUNIOR))[0].bis = 11.043))).toContain('Raster')
  expect(befunde((b) => void (perzentile(eintrag(b, BAND))[3].wert = 1.5))).toContain('widersprüchliche Werte')
  expect(befunde((b) => void (perzentile(eintrag(b, BAND))[3].wert = 500))).toContain('ausserhalb')
  expect(befunde((b) => void perzentile(eintrag(b, BAND)).reverse())).toContain('nicht aufsteigend')
  expect(befunde((b) => void (b.eintraege = b.eintraege.filter((e) => e.id !== 'grip-intl-male-30-34')))).toContain(
    'Alterslücke',
  )
})

test('Quelle braucht Fundstelle und Tabelle', () => {
  expect(
    befunde((b) => {
      const q = eintrag(b, BAND).quelle
      q.doi = q.pmid = q.url = null
    }),
  ).toContain('ohne DOI')
  expect(befunde((b) => void (eintrag(b, BAND).quelle.tabelle = null))).toContain('Tabellenangabe')
})
