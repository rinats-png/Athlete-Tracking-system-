/**
 * Übernimmt freigegebene Normwerte aus den Zweitlesungen in `docs/forschung`
 * in die Referenzbasis.
 *
 *   node scripts/buildReferenceBaseForschung.mjs            schreiben
 *   node scripts/buildReferenceBaseForschung.mjs --pruefen  nur vergleichen, nichts schreiben
 *
 * Jede Zahl wird aus ZWEI Dateien gelesen: der Dossiertabelle (Erstlesung,
 * `dossiers/*.md`) und der Zweitlesung (`zweitlesung/*.json`). Weicht eine
 * Zelle ab oder fehlt sie in einer Lesung, bricht das Skript ab. Gesperrte
 * Zellen (`zweitlesung/entscheide.md`) werden übersprungen, nie ersetzt.
 *
 * Welche Zeile warum übernommen ist, steht in `docs/forschung/EINBAU.md`.
 * Beide Lesungen stammen von einer KI; eine menschliche Fachprüfung fehlt.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { kategorienAus } from '../src/data/referenceBase/kategorien.ts'
import { GRUPPENTEXT } from '../src/data/referenceBase/texte.ts'

const wurzel = new URL('../', import.meta.url)
const ziel = new URL('src/data/referenceBase/forschung.generated.ts', wurzel)
const lies = (pfad) => readFileSync(new URL(`docs/forschung/${pfad}`, wurzel), 'utf-8')
const json = (name) => JSON.parse(lies(`zweitlesung/${name}.json`))
const DATUM = '2026-12-22'
/** Fassung dieser Übernahme; bei jeder Änderung des Bestands erhöhen. */
const VERSION = 'forschung.1'

const sicher = (bedingung, text) => {
  if (!bedingung) throw new Error(text)
}

/** Zahl aus einer Tabellenzelle: Dezimalkomma oder -punkt, Tausender mit schmalem Leerzeichen. */
const zahl = (zelle) => {
  const text = String(zelle).trim().replace(/[\u00a0\u202f ](?=\d{3}\b)/g, '').replace(',', '.')
  sicher(/^-?\d+(\.\d+)?$/.test(text), `keine Zahl: «${zelle}»`)
  return Number(text)
}

/** Zeilen einer Markdown-Tabelle unter einer Überschrift, ohne Kopf und Trennzeile. */
const tabelle = (dossier, ueberschrift) => {
  const text = lies(`dossiers/${dossier}.md`)
  const start = text.indexOf(ueberschrift)
  sicher(start >= 0 && text.indexOf(ueberschrift, start + 1) < 0, `${dossier}: «${ueberschrift}» nicht eindeutig`)
  const zeilen = []
  for (const zeile of text.slice(start + ueberschrift.length).split('\n').slice(1)) {
    if (/^#{2,3} /.test(zeile) || (zeilen.length && !zeile.startsWith('|'))) break
    if (zeile.startsWith('|')) zeilen.push(zeile.split('|').slice(1, -1).map((z) => z.trim()))
  }
  sicher(zeilen.length > 2, `${dossier}: Tabelle unter «${ueberschrift}» leer`)
  return zeilen.slice(2)
}

let verglichen = 0
/** Beide Lesungen derselben Zelle; nur bei Gleichheit kommt eine Zahl zurück. */
const beide = (ort, erst, zweit) => {
  const [a, b] = [zahl(erst), zahl(zweit)]
  sicher(a === b, `${ort}: Erstlesung ${a}, Zweitlesung ${b}`)
  verglichen++
  return a
}

const SEX = { m: 'male', w: 'female' }

/** Eintrag mit allen Pflichtfeldern; was die Quelle nicht nennt, steht als `null` da. */
const eintrag = (e) => {
  const kohorte = e.kohorte
  const band = { art: 'band', annahme: null, ...e.alter }
  return {
    basis: {
      version: 1,
      historie: [{ version: 1, datum: DATUM, aenderung: 'Erste Fassung nach zwei KI-Lesungen (docs/forschung/EINBAU.md)' }],
      kategorien: kategorienAus({ kohorte, alter: true, geschlecht: true, niveau: !!e.niveau, position: false }),
      testSlug: e.test,
      metricKey: e.kennzahl,
      einheit: e.einheit,
      richtung: e.richtung ?? 'higher_is_better',
      verfahren: {
        protokollversion: null,
        appProtokolle: e.fassungen ?? null,
        appMethoden: e.methoden ?? null,
        ...(e.vorgaben ? { appVorgaben: e.vorgaben } : {}),
        ...(e.abrunden ? { abrunden: e.abrunden } : {}),
        messverfahren: e.messverfahren,
        materialGeraet: e.geraet ?? null,
        erfassung: e.erfassung ?? 'direkt',
        protokollhinweis: GRUPPENTEXT[e.gruppe].hinweis.de,
      },
      anwendungsbereich: e.bereich,
      gruppe: { id: e.gruppe, bezeichnung: GRUPPENTEXT[e.gruppe].name.de, kohorte },
      sport: e.sport ?? null,
      disziplin: null,
      niveau: e.niveau ?? null,
      position: null,
      gewichtsklasse: null,
      land: e.land ?? null,
      nBedeutung: e.nBedeutung ?? null,
      messunsicherheit: null,
      reliabilitaet: null,
      grenzinklusion: 'nicht_anwendbar',
      qualitaet: e.qualitaet,
      nutzung: { art: 'cc_by', status: 'freigegeben', lizenz: 'CC BY 4.0', namensnennung: e.namensnennung },
      pruefung: {
        status: 'zweitgelesen_mit_auflage',
        datum: DATUM,
        leser: 'ki',
        punkt: e.punkt,
        umfang: 'zeile_nachgelesen',
        vorlaeufig: false,
      },
    },
    quelle: e.quelle,
    zeile: {
      id: e.id,
      alter: { art: band.art, min: band.min, max: band.max, angabeQuelle: band.angabeQuelle, annahme: band.annahme },
      geschlecht: e.geschlecht,
      n: e.n ?? null,
      nUntergruppe: e.nUntergruppe ?? null,
      statistik: e.statistik,
      fund: e.fund,
    },
  }
}

const perzentile = (beschreibung, werte, gesperrt = []) => ({
  art: 'perzentile',
  beschreibung,
  werte: werte.map(([p, wert]) => ({ p, wert })),
  ...(gesperrt.length ? { gesperrt } : {}),
  mittelwert: null,
  sd: null,
  median: werte.find(([p]) => p === 50)?.[1] ?? null,
})
const mittelSd = (beschreibung, mittelwert, sd) => ({ art: 'kennwerte', beschreibung, mittelwert, sd, median: null })

// --- Quellen -------------------------------------------------------------------

/** Kraftdreikampf, van den Hoek et al. 2024, Table 3 (Frauen) und 4 (Männer). */
function kraftdreikampf() {
  const zweit = json('hoek2024')
  const UEBUNG = {
    back_squat_1rm: ['squat', 'kdk_kniebeuge', 'Kniebeuge'],
    bench_press_1rm: ['bench', 'kdk_bankdruecken', 'Bankdrücken'],
    deadlift_1rm: ['deadlift', 'kdk_kreuzheben', 'Kreuzheben'],
  }
  // 80+ gesperrt (entscheide.md); 12–17 fehlt in EINBAULISTE.md und bleibt deshalb draussen (EINBAU.md).
  const ALTER = { '18–35': [18, 35], '36–59': [36, 59], '60–79': [60, 79] }
  const P = [10, 20, 30, 40, 50, 60, 70, 80, 90]
  return tabelle('C03-kraft-griffkraft', '### 4.1 Relative Kraft Kraftdreikampf').flatMap(([g, testCode, alter, ...rest]) => {
    const test = testCode.replaceAll('`', '')
    if (!ALTER[alter]) return []
    const [min, max] = ALTER[alter]
    const [uebung, gruppe, name] = UEBUNG[test]
    const spalte = `${min}-${max}`
    /** Liegt ein Wert ausserhalb seines eigenen Vertrauensbereichs, ist eine der Zahlen verdruckt: Zelle auslassen. */
    const gesperrt = []
    const werte = P.flatMap((p, i) => {
      const treffer = zweit.zeilen.filter(
        (z) => ['Table 3', 'Table 4'].includes(z.tabelle) && z.geschlecht === g && z.uebung === uebung && z.perzentil === p && z.klasse == null,
      )
      sicher(treffer.length === 1, `Hoek ${g} ${uebung} P${p}: ${treffer.length} Zeilen`)
      const [punkt, von, bis] = treffer[0].werte[spalte]
      const wert = beide(`Hoek ${g} ${uebung} ${alter} P${p}`, rest[i], punkt)
      if (punkt >= von && punkt <= bis) return [[p, wert]]
      gesperrt.push(p)
      return []
    })
    return eintrag({
      id: `kdk-${uebung}-${SEX[g]}-${spalte}`,
      gruppe, test, kennzahl: 'relative_strength_bw', einheit: 'kg/kg', kohorte: 'athlete',
      sport: 'powerlifting',
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Einträge aus Wettkämpfen dopingkontrollierter Verbände' },
      methoden: ['direct_1rm'], fassungen: ['1.0'], vorgaben: { reps: 1 },
      messverfahren: `${name}: schwerster gültiger Wettkampfversuch geteilt durch das Körpergewicht am Wettkampftag`,
      geraet: 'Wettkampfhantel; ohne unterstützende Ausrüstung («unequipped»)',
      bereich: 'Wettkampf-Kraftdreikampf in 15 dopingkontrollierten Verbänden, 1968–2022',
      alter: { min, max, angabeQuelle: spalte },
      geschlecht: SEX[g],
      statistik: perzentile('Dezile P10–P90 der Wettkampfeinträge; Zellen, die ihrem eigenen Vertrauensbereich widersprechen, fehlen', werte, gesperrt),
      qualitaet: 'B',
      nBedeutung: 'Wettkampfeinträge, nicht Personen; n je Tabelle in der Quelle widersprüchlich (EINBAU.md)',
      namensnennung: 'van den Hoek et al. (2024), J Sci Med Sport 27(10):734–742, https://doi.org/10.1016/j.jsams.2024.07.005, © The Author(s), CC BY 4.0',
      punkt: 'zweitlesung/hoek2024.json; entscheide.md §3',
      quelle: {
        titel: 'van den Hoek et al., Normative data for the squat, bench press and deadlift exercises in powerlifting',
        seite: null, doi: '10.1016/j.jsams.2024.07.005', pmid: '39060209', pmcid: null,
        url: 'https://doi.org/10.1016/j.jsams.2024.07.005', jahr: 2024,
      },
      fund: { tabelle: g === 'w' ? 'Table 3' : 'Table 4', zeile: `${uebung}, Perzentile 10–90`, spalte },
    })
  })
}

const QUELLEN = [kraftdreikampf]

// --- Schreiben -------------------------------------------------------------------

const eintraege = QUELLEN.flatMap((quelle) => quelle())
const ids = new Set(eintraege.map((e) => e.zeile.id))
sicher(ids.size === eintraege.length, 'doppelte Kennung')

/** Gemeinsame Angaben stehen je Gruppe einmal, sonst wüchse das Paket mit jeder Zeile. */
const gruppen = new Map()
for (const e of eintraege) {
  const schluessel = JSON.stringify([e.basis, e.quelle])
  gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), e])
}
const innen = (objekt) => JSON.stringify(objekt).slice(1, -1)
const zeilen = []
let i = 0
for (const liste of gruppen.values()) {
  const { basis, quelle } = liste[0]
  zeilen.push(`const G${i}: Gruppe = ${JSON.stringify(basis)}`, `const Q${i}: Quelle = ${JSON.stringify(quelle)}`)
  i++
}
const listen = [...gruppen.values()].flatMap((liste, g) =>
  liste.map(({ zeile: { fund, ...zeile } }) => `  { ...G${g}, ${innen(zeile)}, quelle: { ...Q${g}, ${innen(fund)} } },`),
)
const inhalt = `// Erzeugt von scripts/buildReferenceBaseForschung.mjs aus docs/forschung (Dossiertabelle und Zweitlesung).
// Nicht von Hand ändern.
import type { ReferenzEintrag } from './schema.ts'

type Gruppe = Omit<ReferenzEintrag, 'id' | 'alter' | 'geschlecht' | 'n' | 'nUntergruppe' | 'statistik' | 'quelle'>
type Quelle = Omit<ReferenzEintrag['quelle'], 'tabelle' | 'zeile' | 'spalte'>

${zeilen.join('\n')}

export const FORSCHUNG_VERSION = '${VERSION}'

export const FORSCHUNG_EINTRAEGE: ReferenzEintrag[] = [
${listen.join('\n')}
]
`
if (process.argv.includes('--pruefen')) {
  sicher(readFileSync(ziel, 'utf-8') === inhalt, 'forschung.generated.ts entspricht nicht den Lesungen (Skript ohne --pruefen ausführen)')
} else writeFileSync(ziel, inhalt)
console.log(`${eintraege.length} Einträge aus ${gruppen.size} Gruppen; ${verglichen} Werte in beiden Lesungen gleich`)
