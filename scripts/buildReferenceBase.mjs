/**
 * Erzeugt `src/data/referenceBase/{entries,sources}.generated.ts` aus den
 * Abrufen der Erst- und Zweitlesung. Keine Zahl wird abgetippt; die
 * Zweitlesung geht der Erstlesung vor.
 *
 * Die Eingaben liegen ausserhalb des Repos, weil sie auch Tabellen enthalten,
 * die nicht ins Produkt dürfen.
 *
 *   node scripts/buildReferenceBase.mjs <ordner-referenzen>            schreiben
 *   node scripts/buildReferenceBase.mjs <ordner-referenzen> --pruefen  nur vergleichen
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { kompakteEintraege, textKonstanten } from './referenzKompakt.mjs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ergaenzeFelder } from './referenzfelder.mjs'

const [ordner, schalter] = process.argv.slice(2)
if (!ordner) {
  console.error('Aufruf: node scripts/buildReferenceBase.mjs <ordner-referenzen> [--pruefen]')
  process.exit(2)
}
const lies = (name) => readFileSync(join(ordner, name), 'utf8')
const erst = JSON.parse(lies('geprueft.json'))
const zweit = JSON.parse(lies('zweitlesung.json'))
const zweitText = lies('zweitlesung.md')

function sicher(bedingung, meldung) {
  if (!bedingung) throw new Error(`Abbruch: ${meldung}`)
}
const punkt = (id) => {
  const p = zweit.punkte.find((x) => x.id === id)
  sicher(p, `Punkt ${id} fehlt in zweitlesung.json`)
  return p
}
const pmcidVon = (url) => url?.match(/PMC\d+/)?.[0] ?? null
const ganz = (s) => {
  if (s === null || s === undefined) return null
  const n = Number(s)
  sicher(Number.isInteger(n), `keine ganze Zahl: ${s}`)
  return n
}

const CC_BY = punkt('lizenzen').cc_by
const NICHT_KOMMERZIELL = punkt('lizenzen').nicht_kommerziell

/** Zeilen von Dodds, die die Zweitlesung einzeln nachgelesen hat. */
const doddsZeilen = zweitText.match(/Geprüft: M ([\d, ]+); W ([\d, ]+)\./)
sicher(doddsZeilen, 'Stichprobenzeilen zu Dodds nicht gefunden')
const DODDS_NACHGELESEN = {
  male: doddsZeilen[1].split(',').map(Number),
  female: doddsZeilen[2].split(',').map(Number),
}

/** Zweitlesungs-Punkt je freigegebener Arbeit. */
const FREIGEGEBEN = {
  PMC4256164: 'grip',
  PMC11863340: 'grip',
  PMC6723689: 'sjft-meta-2019',
  PMC9465761: 'swft-markovic-2022',
}
for (const [pmcid, id] of Object.entries(FREIGEGEBEN)) {
  sicher(punkt(id).entscheidung.startsWith('Freigabe'), `${id} ist nicht freigegeben`)
  sicher(CC_BY.includes(pmcid), `${pmcid} steht nicht unter CC BY`)
}

function quelle(e) {
  const q = e.quelle
  return {
    titel: q.titel,
    tabelle: q.tabelle ?? null,
    seite: q.seite ?? null,
    doi: q.doi ?? null,
    pmid: q.pmid ?? null,
    pmcid: pmcidVon(q.url),
    url: q.url ?? null,
    jahr: q.jahr ?? null,
  }
}

const nutzung = (e) => ({
  art: 'cc_by',
  lizenz: 'CC BY 4.0',
  namensnennung: `${e.quelle.titel} (${e.quelle.jahr}), https://doi.org/${e.quelle.doi}, CC BY 4.0`,
})

const pruefung = (id, umfang, vorlaeufig = false) => ({
  status: 'zweitgelesen_mit_auflage',
  datum: zweit.stand,
  punkt: id,
  umfang,
  vorlaeufig,
})

/** Felder, die alle Einträge gleich aus der Erstlesung übernehmen. */
const grundfelder = (e) => ({
  id: e.id,
  version: e.version,
  testSlug: e.test,
  metricKey: e.kennzahl,
  einheit: e.einheit === '(bpm/Wurf)' ? 'bpm/Wurf' : e.einheit,
  richtung: e.richtung,
  verfahren: {
    messverfahren: e.messverfahren,
    materialGeraet: e.material_geraet,
    erfassung: e.erfassung === 'direkt' ? 'direkt' : 'direkt_adjustiert',
    protokollhinweis: null,
  },
  anwendungsbereich: e.anwendungsbereich,
  sport: e.sport,
  niveau: e.niveau,
  position: null,
  gewichtsklasse: null,
  land: e.land,
  nBedeutung: e.n_bedeutung,
})

function griffkraft(e) {
  const dodds = pmcidVon(e.quelle.url) === 'PMC4256164'
  const stuetz = e.alter.match(/^exakt (\d+) Jahre/)
  const band = e.alter.match(/^(\d+)[–-](\d+)$/)
  const offen = e.alter.match(/^(\d+)\+$/)
  sicher(dodds ? stuetz : band || offen, `Alter nicht lesbar: ${e.id} «${e.alter}»`)
  const min = ganz((stuetz ?? band ?? offen)[1])
  const max = stuetz ? min : band ? ganz(band[2]) : null
  const werte = Object.entries(e.werte)
    .filter(([k]) => /^p\d+$/.test(k))
    .map(([k, wert]) => ({ p: Number(k.slice(1)), wert }))
    .sort((a, b) => a.p - b.p)
  const nachgelesen = !dodds || DODDS_NACHGELESEN[e.geschlecht].includes(min)

  const basis = grundfelder(e)

  return {
    ...basis,
    verfahren: {
      ...basis.verfahren,
      // Auflage der Zweitlesung: die internationalen Werte nur mit Protokollhinweis.
      protokollhinweis: dodds
        ? null
        : 'Gilt für das Bezugsprotokoll der Quelle: sitzend, hydraulisches Dynamometer, bester Wert beider Hände. Im Stehen, mit einem anderen Gerät oder nur mit der rechten Hand gemessen, ist der Vergleich eingeschränkt.',
    },
    gruppe: dodds
      ? { id: 'gb_bevoelkerung', bezeichnung: e.gruppe, kohorte: 'population' }
      : { id: 'international_bevoelkerung', bezeichnung: e.gruppe, kohorte: 'population' },
    alter: { art: stuetz ? 'stuetzstelle' : 'band', min, max, angabeQuelle: e.alter, annahme: null },
    geschlecht: e.geschlecht,
    n: ganz(e.n),
    statistik: {
      art: 'perzentile',
      beschreibung: e.statistik,
      werte,
      mittelwert: e.werte.mean ?? null,
      sd: e.werte.sd ?? null,
    },
    grenzinklusion: 'nicht_anwendbar',
    quelle: quelle(e),
    qualitaet: e.qualitaet,
    nutzung: nutzung(e),
    pruefung: pruefung('grip', nachgelesen ? 'zeile_nachgelesen' : 'tabelle_in_stichproben'),
  }
}

const SKALEN = {
  fuenf: ['excellent', 'good', 'regular', 'poor', 'very_poor'],
  sieben: ['superior', 'excellent', 'very_good', 'good', 'poor', 'very_poor', 'bad'],
}
const stufenname = (s) => s.toLowerCase().replaceAll(' ', '_')

/**
 * Grenzen aus der Zweitlesung; die Klassentexte der Erstlesung müssen
 * dieselben Obergrenzen ergeben, sonst bricht der Bau der Daten ab.
 */
function stufen(e, grenzen, rundung, skala) {
  const namen = e.richtung === 'higher_is_better' ? [...SKALEN[skala]].reverse() : SKALEN[skala]
  sicher(grenzen.length === namen.length && grenzen.at(-1) === null, `${e.id}: Zahl der Grenzen passt nicht`)
  const klassen = Object.fromEntries(Object.entries(e.werte).map(([k, v]) => [stufenname(k), v]))
  namen.forEach((name, i) => {
    if (grenzen[i] === null) return
    const zahlen = (klassen[name]?.match(/\d+(\.\d+)?/g) ?? []).map(Number)
    sicher(Math.max(...zahlen) === grenzen[i], `${e.id}: Stufe ${name} widerspricht zwischen Erst- und Zweitlesung`)
  })
  return {
    art: 'stufen',
    beschreibung: e.statistik,
    skala,
    rundung,
    stufen: namen.map((stufe, i) => ({ bis: grenzen[i], stufe })),
  }
}

function judoMeta(e) {
  const p = punkt('sjft-meta-2019')
  const g = p['grenzen_upTo_bei_<=']
  const junior = Object.keys(g)
    .map((k) => k.match(/^junior_(\d+)_(\d+)_index$/))
    .find(Boolean)
  const senior = Object.keys(g)
    .map((k) => k.match(/^senior_(\d+)plus_index$/))
    .find(Boolean)
  sicher(junior && senior, 'Altersgrenzen der Meta-Analyse nicht lesbar')
  const istJunior = e.gruppe === 'junior'
  const index = e.kennzahl === 'sjft_index'
  const grenzen = g[index ? (istJunior ? junior[0] : senior[0]) : istJunior ? 'junior_throws' : 'senior_throws']

  return {
    ...grundfelder(e),
    gruppe: { id: 'judo_meta_maenner', bezeichnung: 'Männliche Judoka, Metaanalyse', kohorte: 'athlete' },
    alter: {
      art: 'band',
      min: ganz(istJunior ? junior[1] : senior[1]),
      max: istJunior ? ganz(junior[2]) : null,
      angabeQuelle: e.alter,
      annahme: 'Altersgrenzen nach Zweitlesung; die Tabelle nennt nur die Klassen Junior und Senior.',
    },
    geschlecht: e.geschlecht,
    n: ganz(e.n),
    statistik: stufen(e, grenzen, index ? 0.01 : 1, 'fuenf'),
    grenzinklusion: 'bis_einschliesslich',
    quelle: quelle(e),
    qualitaet: e.qualitaet,
    nutzung: nutzung(e),
    pruefung: pruefung(p.id, 'tabelle_in_stichproben'),
  }
}

function ringen(e) {
  const p = punkt('swft-markovic-2022')
  const g = p['grenzen_upTo_bei_<=']
  const min = p.anweisung.match(/ageMin (\d+)/)
  const max = p.anweisung.match(/Vorschlag (\d+), Annahme/)
  sicher(min && max, 'Altersgrenzen SWFT nicht lesbar')
  // Die Erstlesung führt den Index unter dem SJFT-Schlüssel; die App trennt beide.
  const index = e.kennzahl === 'sjft_index'
  const metricKey = index ? 'swft_index' : e.kennzahl
  const basis = grundfelder(e)

  return {
    ...basis,
    // Die Erstlesung nahm Männer an; der Volltext nennt kein Geschlecht.
    id: `swft-${metricKey}-all`,
    anwendungsbereich: 'erwachsene Ringer (Greco+Freistil), Serbien; die Quelle nennt kein Geschlecht',
    metricKey,
    verfahren: {
      ...basis.verfahren,
      protokollhinweis:
        'Gilt nur für das Protokoll der Quelle: Suplex auf eine nach Körpermasse gewählte Puppe, Pausen wie im Messverfahren angegeben. Würfe am Partner oder andere Pausen sind nicht vergleichbar.',
    },
    gruppe: { id: 'ringen_rs', bezeichnung: 'Serbische Ringer, Geschlecht nicht genannt', kohorte: 'athlete' },
    alter: {
      art: 'band',
      min: ganz(min[1]),
      max: ganz(max[1]),
      angabeQuelle: e.alter,
      annahme: 'Die Quelle nennt nur Gruppenmittel; die Grenzen sind gesetzt.',
    },
    geschlecht: 'all',
    n: ganz(e.n),
    statistik: stufen(e, index ? g.index : g.throws, index ? g.index_runden : 1, 'sieben'),
    grenzinklusion: 'bis_einschliesslich',
    quelle: quelle(e),
    qualitaet: e.qualitaet,
    nutzung: nutzung(e),
    pruefung: pruefung(p.id, 'tabelle_in_stichproben', true),
  }
}

const bauen = { PMC4256164: griffkraft, PMC11863340: griffkraft, PMC6723689: judoMeta, PMC9465761: ringen }
const eintraege = erst
  .filter((e) => bauen[pmcidVon(e.quelle.url)])
  .map((e) => ergaenzeFelder(bauen[pmcidVon(e.quelle.url)](e), zweit.stand))

// ---------------------------------------------------------------------------
// Fundstellen ohne Zahlen
// ---------------------------------------------------------------------------

/** Abgelehnte Punkte der Zweitlesung je Arbeit. */
const beleg = (id) => punkt(id).beleg
const ABGELEHNT = new Set([beleg('vo2-acsm-cooper').pmid, beleg('friend-i-interpoliert').pmid])
const SPERRE_NC = beleg('sjft-agostinho-2018')

const fundstellen = new Map()
function fundstelle(f) {
  const vorhanden = fundstellen.get(f.id)
  if (vorhanden) {
    vorhanden.testSlugs = [...new Set([...vorhanden.testSlugs, ...f.testSlugs])]
    const tabellen = [vorhanden.tabelle, f.tabelle].filter(Boolean).flatMap((t) => t.split('; '))
    vorhanden.tabelle = [...new Set(tabellen)].join('; ') || null
    return
  }
  fundstellen.set(f.id, f)
}

function grundFuer(pmcid, pmid, url) {
  if (NICHT_KOMMERZIELL.some((x) => (pmcid && x.startsWith(`${pmcid} `)) || (pmid && x.includes(`PMID ${pmid} `)))) {
    return 'lizenz_nicht_kommerziell'
  }
  if (pmid && ABGELEHNT.has(pmid)) return 'abgelehnt'
  if (url?.includes('zwift.com')) return 'abgelehnt'
  if (pmcid && CC_BY.includes(pmcid)) return 'zweitlesung_fehlt'
  return 'lizenz_ungeklaert'
}

const fundstellenId = (pmcid, pmid, name) => (pmcid ? pmcid.toLowerCase() : pmid ? `pmid-${pmid}` : name)

for (const e of erst) {
  const q = quelle(e)
  if (FREIGEGEBEN[q.pmcid]) continue
  const zwift = q.url?.includes('zwift.com')
  fundstelle({
    id: fundstellenId(q.pmcid, q.pmid, zwift ? 'zwift-pace-groups' : null),
    grund: grundFuer(q.pmcid, q.pmid, q.url),
    testSlugs: [e.test],
    // Der Titel der Erstlesung nennt hier die falschen Autoren.
    titel: q.pmcid === SPERRE_NC.pmcid ? SPERRE_NC.quelle : q.titel,
    tabelle: q.tabelle,
    doi: q.doi,
    pmid: q.pmid,
    pmcid: q.pmcid,
    url: q.url,
    jahr: q.jahr,
  })
}

/** Arbeiten, die nur die Zweitlesung nennt. Testzuordnung ohne Zahlenbezug. */
const NUR_GENANNT = [
  ...NICHT_KOMMERZIELL,
  ...CC_BY.filter((x) => !FREIGEGEBEN[x]),
  ...punkt('lizenzen').ungeklaert,
]
const TESTS_ZUR_NENNUNG = { brianmac: ['sprint_30m'], 'NIH Toolbox': ['grip_strength'], 'Franchini 2009': ['special_judo_fitness_test'] }
for (const nennung of NUR_GENANNT) {
  const pmcid = nennung.match(/PMC\d+/)?.[0] ?? null
  const pmid = nennung.match(/PMID (\d+)/)?.[1] ?? null
  const schonDa = [...fundstellen.values()].some(
    (f) => (pmcid && f.pmcid === pmcid) || (pmid && f.pmid === pmid) || (f.titel && f.titel.includes(nennung.split(' ')[0])),
  )
  // Peterman, Kaminsky und Zwift stehen schon aus der Erstlesung da.
  const bekannt = /^(Zwift|Peterman|Kaminsky)/.test(nennung)
  if (schonDa || bekannt) continue
  const frei = !pmcid && !pmid
  fundstelle({
    id: fundstellenId(pmcid, pmid, nennung.toLowerCase().replace(/[^a-z0-9]+/g, '-')),
    grund: frei ? 'lizenz_ungeklaert' : grundFuer(pmcid, pmid, null),
    testSlugs: TESTS_ZUR_NENNUNG[nennung] ?? [],
    titel: frei ? nennung : null,
    tabelle: null,
    doi: null,
    pmid,
    pmcid,
    url: pmcid ? `https://europepmc.org/article/PMC/${pmcid}` : pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null,
    jahr: null,
  })
}

// ---------------------------------------------------------------------------

const KOPF = `// Erzeugt von scripts/buildReferenceBase.mjs (Stand der Zweitlesung ${zweit.stand}).
// Nicht von Hand ändern.
`
const zeilen = (liste) => liste.map((x) => `  ${JSON.stringify(x)},`).join('\n')
const kompakt = kompakteEintraege(eintraege)
const dateien = {
  'entries.generated.ts': textKonstanten(`${KOPF}import type { ReferenzEintrag } from './schema.ts'

export const REFERENZBASIS_VERSION = '${zweit.stand}.1'

${kompakt.konstanten}

export const EINTRAEGE: ReferenzEintrag[] = [
${kompakt.zeilen}
]
`),
  'sources.generated.ts': `${KOPF}import type { Fundstelle } from './schema.ts'

/** Nur Fundstellen: abgelehnt, nicht nutzbar oder noch nicht zweitgelesen. Keine Werte. */
export const FUNDSTELLEN: Fundstelle[] = [
${zeilen([...fundstellen.values()])}
]
`,
}

const ziel = fileURLToPath(new URL('../src/data/referenceBase/', import.meta.url))
let abweichend = 0
for (const [name, inhalt] of Object.entries(dateien)) {
  if (schalter !== '--pruefen') writeFileSync(join(ziel, name), inhalt)
  else if (readFileSync(join(ziel, name), 'utf8') !== inhalt) {
    console.error(`${name} weicht von den Quelldaten ab`)
    abweichend++
  }
}
console.log(`${eintraege.length} Einträge, ${fundstellen.size} Fundstellen`)
process.exit(abweichend ? 1 : 0)
