/**
 * Übernimmt freigegebene Normwerte aus den Zweitlesungen in `docs/forschung`
 * in die Referenzbasis.
 *
 *   node scripts/buildReferenceBaseForschung.mjs            schreiben
 *   node scripts/buildReferenceBaseForschung.mjs --pruefen  nur vergleichen, nichts schreiben
 *
 * Jede Zahl wird aus ZWEI Dateien gelesen: der Erstlesung (`dossiers/*.md`
 * oder `welle2/*.csv`) und einer zweiten (`zweitlesung/*.json` oder blind
 * `blindlesung/*.csv`). Wo es drei Lesungen gibt, müssen alle gleich sein.
 * Weicht eine Zelle ab oder fehlt sie in einer Lesung, bricht das Skript ab. Gesperrte
 * Zellen (`zweitlesung/entscheide.md`) werden übersprungen, nie ersetzt.
 *
 * Welche Zeile warum übernommen ist, steht in `docs/forschung/EINBAU.md`.
 * Alle Lesungen stammen von einer KI; eine menschliche Fachprüfung fehlt.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { kompakteEintraege, textKonstanten } from './referenzKompakt.mjs'
import { kategorienAus } from '../src/data/referenceBase/kategorien.ts'
import { GRUPPENTEXT } from '../src/data/referenceBase/texte.ts'

const wurzel = new URL('../', import.meta.url)
const ziel = new URL('src/data/referenceBase/forschung.generated.ts', wurzel)
const lies = (pfad) => readFileSync(new URL(`docs/forschung/${pfad}`, wurzel), 'utf-8')
const json = (name) => JSON.parse(lies(`zweitlesung/${name}.json`))
const DATUM = '2026-12-22'
/** Fassung dieser Übernahme; bei jeder Änderung des Bestands erhöhen. */
const VERSION = 'forschung.20'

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
let dreifach = 0
/** Beide Lesungen derselben Zelle; nur bei Gleichheit kommt eine Zahl zurück. */
const beide = (ort, erst, zweit) => {
  const [a, b] = [zahl(erst), zahl(zweit)]
  sicher(a === b, `${ort}: Erstlesung ${a}, Zweitlesung ${b}`)
  verglichen++
  return a
}

/** Lesung als CSV: genau eine Zeile je Zelle, sonst Abbruch. */
const csv = (name) => {
  const zeilen = lies(`${name}.csv`).trim().split(/\r?\n/).map((z) => [...z.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]))
  const kopf = zeilen[0].filter(Boolean)
  const alle = zeilen.slice(1).map((z) => Object.fromEntries(kopf.map((k, i) => [k, z[i]])))
  return (suche) => {
    const treffer = alle.filter((z) => Object.entries(suche).every(([k, v]) => z[k] === String(v)))
    sicher(treffer.length === 1, `${name} ${JSON.stringify(suche)}: ${treffer.length} Zellen`)
    return treffer[0]
  }
}

const blindlesung = (name) => csv(`blindlesung/${name}`)

/** Alle drei Lesungen derselben Zelle. */
const drei = (ort, erst, zweit, blind) => {
  const wert = beide(ort, erst, zweit)
  sicher(zahl(blind) === wert, `${ort}: blinde Lesung ${blind}, sonst ${wert}`)
  dreifach++
  return wert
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
      kategorien: kategorienAus({ kohorte, alter: true, geschlecht: e.geschlecht !== 'all', niveau: !!e.niveau, position: !!e.koerpergewicht }),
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
      ...(e.herkunft ? { herkunft: e.herkunft } : {}),
      ...(e.koerpergewicht ? { koerpergewichtKg: e.koerpergewicht } : {}),
      nutzung: { art: 'cc_by', status: 'freigegeben', lizenz: 'CC BY 4.0', ...e.nutzung, namensnennung: e.namensnennung },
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
      alter: { art: band.art, min: band.min, max: band.max, angabeQuelle: band.angabeQuelle, annahme: band.annahme, ...(band.abgeleitet ? { abgeleitet: band.abgeleitet } : {}), ...(band.gesamtspanne ? { gesamtspanne: band.gesamtspanne } : {}) },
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

/** VO2max Laufband, HUNT3 (Loe et al. 2013, Table 2): Mittelwert und Streuung je Altersgruppe. */
function vo2maxLaufband() {
  const zweit = json('ausdauer').quellen.find((q) => q.id === 'loe2013').werte
  const blind = blindlesung('hunt3_vo2max')
  return tabelle('C01-ausdauer', '### 4.1 VO2max Laufband').flatMap(([alter, maenner, nM, frauen, nW]) => {
    // Die Stichprobe reicht bis 90 Jahre; die letzte Gruppe ist in der Quelle nach oben offen.
    const [min, max] = alter === '70+' ? [70, 90] : alter.split('–').map(Number)
    return [['m', maenner, nM], ['w', frauen, nW]].map(([g, zelle, n]) => {
      const z = zweit.filter((x) => x.geschlecht === g && x.alter.replace('+', '') === alter.replace('+', ''))
      sicher(z.length === 1, `HUNT3 ${g} ${alter}: ${z.length} Zeilen`)
      const b = (statistik) => blind({ einheit: 'mL·kg−1·min−1', geschlecht: g, alter_von: min, statistik })
      const [mittel, sd] = zelle.split(' ± ')
      const ort = `HUNT3 ${g} ${alter}`
      return eintrag({
        id: `vo2max-hunt3-${SEX[g]}-${alter === '70+' ? '70plus' : `${min}-${max}`}`,
        gruppe: alter === '70+' ? 'vo2_laufband_70' : 'vo2_laufband', test: 'vo2max_ergospirometry', kennzahl: 'vo2max_ml_kg_min', einheit: 'ml/kg/min', kohorte: 'population',
        methoden: ['treadmill'],
        messverfahren: 'Laufband, individuelles Stufenprotokoll bis zur Ausbelastung, Atemgasanalyse (MetaMax II)',
        geraet: 'Laufband, tragbare Spiroergometrie', land: 'Norwegen',
        bereich: 'Erwachsene ohne Herz-, Lungen- oder Krebserkrankung und ohne Blutdruckmittel, Nord-Trøndelag 2006–2008',
        alter: { min, max, angabeQuelle: alter, ...(alter === '70+' ? { abgeleitet: 'Obere Grenze 90: Die Stichprobe reicht von 20 bis 90 Jahren.' } : {}) },
        geschlecht: SEX[g],
        statistik: mittelSd('Mittelwert ± Standardabweichung', drei(`${ort} Mittel`, mittel, z[0].mittel, b('mean').wert), drei(`${ort} SD`, sd, z[0].sd, b('sd').wert)),
        n: drei(`${ort} n`, n, z[0].n, b('mean').n), nBedeutung: 'Personen je Alters- und Geschlechtsgruppe (Table 2)',
        qualitaet: 'B',
        namensnennung: 'Loe et al. (2013), PLoS One 8(5):e64319, https://doi.org/10.1371/journal.pone.0064319, Korrektur 2013 (https://doi.org/10.1371/annotation/e3115a8e-ca9d-4d33-87ef-f355f07db28e), CC BY 4.0',
        punkt: 'zweitlesung/ausdauer.json (loe2013); entscheide.md §2; blindlesung/hunt3_vo2max.csv',
        quelle: {
          titel: 'Loe et al., Aerobic capacity reference data in 3816 healthy men and women 20–90 years',
          seite: null, doi: '10.1371/journal.pone.0064319', pmid: '23691196', pmcid: 'PMC3654926',
          url: 'https://doi.org/10.1371/journal.pone.0064319', jahr: 2013,
        },
        fund: { tabelle: 'Table 2', zeile: 'VO2max (mL·kg−1·min−1)', spalte: `${alter}, ${g === 'm' ? 'men' : 'women'}` },
      })
    })
  })
}

/** VO2peak Fahrrad, AMCOHF (Houtkamp et al. 2026, Table 2): Modell-Perzentile 55–75 Jahre. */
function vo2maxFahrrad() {
  const zweit = json('ausdauer').quellen.find((q) => q.id === 'houtkamp2026').werte
  const blind = blindlesung('amcohf_cpet')
  const P = [3, 10, 25, 50, 75, 90, 97]
  // entscheide.md: zwei Zellen brechen das Muster der Tabelle (vermutlich Druckfehler).
  const GESPERRT = { 'w 60–64': 75, 'm 70–75': 97 }
  return tabelle('C01-ausdauer', '### 4.3 VO2peak Fahrrad').map(([kopf, ...rest]) => {
    const [, g, alter, groesse, masse] = kopf.match(/^([mw]) (\d\d–\d\d) \((\d+) \/ ([\d,]+)\)$/)
    const [min, max] = alter.split('–').map(Number)
    const z = zweit.filter((x) => x.geschlecht === g && x.alter === alter)
    sicher(z.length === 1 && z[0].koerperhoehe_cm === zahl(groesse) && z[0].koerpermasse_kg === zahl(masse), `AMCOHF ${g} ${alter}: Zeile passt nicht`)
    const gesperrt = GESPERRT[`${g} ${alter}`]
    const werte = P.flatMap((p, i) => {
      sicher(rest[i].includes('(?)') === (p === gesperrt), `AMCOHF ${g} ${alter} P${p}: Sperrvermerk`)
      if (p === gesperrt) return []
      return [[p, drei(`AMCOHF ${g} ${alter} P${p}`, rest[i], z[0][`P${p}`], blind({ einheit: 'mL/kg/min', geschlecht: g, alter_von: min, statistik: `P${p}` }).wert)]]
    })
    return eintrag({
      id: `vo2max-amcohf-${SEX[g]}-${min}-${max}`,
      gruppe: 'vo2_fahrrad', test: 'vo2max_ergospirometry', kennzahl: 'vo2max_ml_kg_min', einheit: 'ml/kg/min', kohorte: 'population',
      methoden: ['cycle_ergometer'],
      messverfahren: 'Fahrradergometer, Rampe 15–30 W/min bis zur Ausbelastung, Atemgasanalyse (Metalyzer 3B)',
      geraet: 'Fahrradergometer, Spiroergometrie', land: 'Niederlande',
      bereich: 'Zu Hause lebende Erwachsene, 55–75 Jahre, Amersfoort',
      alter: { min, max, angabeQuelle: alter },
      geschlecht: SEX[g],
      // Eine gesperrte Randzelle fehlt einfach; eine innere lässt eine Lücke, die benannt bleiben muss.
      statistik: perzentile(`Modell-Perzentile (GAM), ausgewertet bei ${groesse} cm und ${masse} kg`, werte, gesperrt && gesperrt < 97 ? [gesperrt] : []),
      nBedeutung: `${g === 'w' ? 323 : 309} Personen über alle Altersgruppen; n je Gruppe nicht angegeben`,
      qualitaet: 'B',
      namensnennung: 'Houtkamp et al. (2026), Eur J Appl Physiol 126:1067, https://doi.org/10.1007/s00421-025-05978-w, © The Author(s), CC BY 4.0',
      punkt: 'zweitlesung/ausdauer.json (houtkamp2026); entscheide.md §2; blindlesung/amcohf_cpet.csv',
      quelle: {
        titel: 'Houtkamp et al., Reference values for cardiopulmonary exercise testing-derived parameters in Dutch community-dwelling 55- to 75-year-old adults',
        seite: null, doi: '10.1007/s00421-025-05978-w', pmid: '40965602', pmcid: 'PMC12948906',
        url: 'https://doi.org/10.1007/s00421-025-05978-w', jahr: 2026,
      },
      fund: { tabelle: 'Table 2', zeile: 'VO2peak (mL/kg/min), P3–P97', spalte: `${g === 'w' ? 'Female' : 'Male'} ${alter}` },
    })
  })
}

/**
 * Yo-Yo IR1 (Schmitz et al. 2018, Abb. 2): gepooltes Mittel je Sportart und Niveau.
 *
 * Nur Zeilen ab drei Studien und 30 Personen, nur reine Sportarten, und nur
 * wenn alle Quellniveaus vorliegen, die auf ein KYDON-Niveau fallen: sonst
 * stünde ein regionaler Spieler allein neben dem Nationalniveau.
 */
function yoyo() {
  const zweit = json('ausdauer').quellen.find((q) => q.id === 'schmitz2018').werte
  const blind = blindlesung('schmitz_yoyoir1')
  // Dossierzeile: [Sport-ID, Sportart und Niveau der Quelle, Gruppe, Niveau in KYDON, Kürzel, Umfang]
  const ZEILE = {
    'Fußball m Top-Elite': ['football', 'Soccer', 'Top-Elite', 'yyir1_fussball_top', 'elite', 'soccer-top-elite'],
    'Fußball m Elite': ['football', 'Soccer', 'Elite', 'yyir1_fussball_elite', 'elite', 'soccer-elite'],
    'Fußball m Sub-Elite': ['football', 'Soccer', 'Sub-Elite', 'yyir1_fussball_national', 'competitive', 'soccer-sub-elite'],
    'Fußball m Amateur': ['football', 'Soccer', 'Amateur', 'yyir1_fussball_regional', 'competitive', 'soccer-amateur'],
    'Fußball w Sub-/Elite': ['football', 'Soccer', 'Sub-Elite/Elite', 'yyir1_fussball_frauen', 'elite', 'soccer-sub-elite-elite'],
    'Basketball m Elite': ['basketball', 'Basketball', 'Elite', 'yyir1_basketball_maenner', 'elite', 'basketball-elite'],
    'Basketball w Sub-/Elite': ['basketball', 'Basketball', 'Sub-Elite/Elite', 'yyir1_basketball_frauen', 'elite', 'basketball-sub-elite-elite'],
    'Handball m Elite': ['handball', 'Handball', 'Elite', 'yyir1_handball_maenner', 'elite', 'handball-elite'],
  }
  const eintraege = tabelle('C01-ausdauer', '### 4.4 Yo-Yo IR1').flatMap(([kopf, werte, studien, n]) => {
    if (!ZEILE[kopf]) return []
    const [sport, sportart, niveau, gruppe, stufe, kuerzel] = ZEILE[kopf]
    const g = kopf.match(/ ([mw]) /)[1]
    const z = zweit.filter((x) => x.sportart === sportart && x.geschlecht === g && x.niveau === niveau)
    sicher(z.length === 1, `Schmitz ${kopf}: ${z.length} Zeilen`)
    const b = (statistik) => blind({ geschlecht: g, niveau: `${sportart} | ${niveau}`, statistik })
    const [mittel, sd] = werte.split(' / ')
    const ort = `Schmitz ${kopf}`
    const anzahlStudien = drei(`${ort} Studien`, studien, z[0].studien, b('anzahl_studien').wert)
    const personen = drei(`${ort} n`, n, z[0].n, b('mean').n)
    sicher(anzahlStudien >= 3 && personen >= 30, `${ort}: zu wenig Studien oder Personen`)
    return eintrag({
      id: `yyir1-${kuerzel}-${SEX[g]}`,
      gruppe, test: 'yo_yo_ir1', kennzahl: 'totalDistanceM', einheit: 'm', kohorte: 'athlete',
      sport,
      niveau: { stufen: [stufe], angabeQuelle: niveau },
      messverfahren: 'Yo-Yo Intermittent Recovery Test Level 1, Gesamtstrecke bis zum Abbruch',
      bereich: `Übersicht über ${anzahlStudien} Studien oder Teilgruppen, bis August 2017`,
      alter: { min: 16, max: 39, angabeQuelle: 'ab 16 Jahren', annahme: 'Obere Grenze 39 von KYDON gesetzt; die Quelle nennt keine.' },
      geschlecht: SEX[g],
      statistik: mittelSd('Nach n gewichtetes Mittel ± gepoolte Standardabweichung', drei(`${ort} Mittel`, mittel, z[0].mittel_m, b('mean').wert), drei(`${ort} SD`, sd, z[0].sd_m, b('sd').wert)),
      n: personen, nBedeutung: `Personen aus ${anzahlStudien} Studien oder Teilgruppen`,
      qualitaet: 'C',
      namensnennung: 'Schmitz et al. (2018), Front Physiol 9:870, https://doi.org/10.3389/fphys.2018.00870, © The Author(s), CC BY 4.0',
      punkt: 'zweitlesung/ausdauer.json (schmitz2018); entscheide.md §2; blindlesung/schmitz_yoyoir1.csv',
      quelle: {
        titel: 'Schmitz et al., The Yo-Yo Intermittent Tests: A Systematic Review and Structured Compendium of Test Results',
        seite: null, doi: '10.3389/fphys.2018.00870', pmid: '30026706', pmcid: 'PMC6041409',
        url: 'https://doi.org/10.3389/fphys.2018.00870', jahr: 2018,
      },
      fund: { tabelle: 'Figure 2', zeile: `${sportart}, ${g === 'm' ? 'male' : 'female'}, ${niveau}`, spalte: 'mean (SD)' },
    })
  })
  sicher(eintraege.length === Object.keys(ZEILE).length, `Schmitz: ${eintraege.length} Einträge`)
  return eintraege
}

/** CMJ mit Kontaktmatte (Koivunen et al. 2026, Table 1/2): Erwachsene, Mittelwert und Streuung. */
function cmjMatte() {
  const tabellen = json('sprung-mobilitaet').quellen[0].tabellen
  return tabelle('C06-sprung-sprint-agilitaet', '### 4.1 CMJ, nur Kontaktmatte').flatMap(([alter, nM, maenner, nW, frauen]) => {
    const [min, max] = alter.split('–').map(Number)
    // Bis 20 fast nur Fussball- und Floorballnachwuchs; 61–65 steht allein zwischen Zeilen unter 30 Personen.
    if (min < 21 || min > 51) return []
    return [['m', nM, maenner, 'TABLE 1'], ['w', nW, frauen, 'TABLE 2']].flatMap(([g, n, zelle, ort]) => {
      if (n.startsWith('(')) return []
      const zeilen = tabellen.find((t) => t.fundstelle === ort).zeilen.filter((z) => z[0] === alter)
      sicher(zeilen.length === 1, `Koivunen ${g} ${alter}: ${zeilen.length} Zeilen`)
      // «27.9 (8.8)ref»: der Zusatz markiert in der Quelle nur die Vergleichsgruppe.
      const [, mittel2, sd2] = zeilen[0][5].match(/^([\d.]+) \(([\d.]+)\)(?:ref)?$/)
      const [, mittel, sd] = zelle.match(/^([\d,]+) \(([\d,]+)\)$/)
      const wo = `Koivunen ${g} ${alter}`
      const personen = beide(`${wo} n`, n, zeilen[0][1])
      sicher(personen >= 30, `${wo}: nur ${personen} Personen`)
      return [eintrag({
        id: `cmj-koivunen-${SEX[g]}-${min}-${max}`,
        gruppe: 'cmj_matte', test: 'countermovement_jump', kennzahl: 'jumpHeightCm', einheit: 'cm', kohorte: 'population',
        methoden: ['contact_mat'],
        messverfahren: 'Beidbeiniger Counter Movement Jump, Hände an den Hüften, Höhe aus der Flugzeit, bester Versuch',
        geraet: 'Kontaktmatte', land: 'Finnland',
        bereich: 'Erwachsene aus Messveranstaltungen, Kohorten und Trainingsstudien, keine Zufallsauswahl',
        alter: { min, max, angabeQuelle: alter },
        geschlecht: SEX[g],
        statistik: mittelSd('Mittelwert (Standardabweichung)', beide(`${wo} Mittel`, mittel, mittel2), beide(`${wo} SD`, sd, sd2)),
        n: personen, nBedeutung: 'Personen je Alters- und Geschlechtsgruppe',
        qualitaet: 'C',
        namensnennung: 'Koivunen et al. (2026), Scand J Med Sci Sports 36(6):e70322, https://doi.org/10.1111/sms.70322, © The Author(s), CC BY 4.0',
        punkt: 'zweitlesung/sprung-mobilitaet.json (Koivunen); entscheide.md §2',
        quelle: {
          titel: 'Koivunen et al., Effect of Age and Sex on Lower Extremity Power Production Capacity Throughout the Lifespan',
          seite: null, doi: '10.1111/sms.70322', pmid: '42316776', pmcid: 'PMC13280190',
          url: 'https://doi.org/10.1111/sms.70322', jahr: 2026,
        },
        fund: { tabelle: ort === 'TABLE 1' ? 'Table 1' : 'Table 2', zeile: alter, spalte: 'CMJ (cm), Mean (SD)' },
      })]
    })
  })
}

/** CMJ optisch gemessen (Lesinski et al. 2020, Table 3): Nachwuchs an Sportschulen, 12–15 Jahre. */
function cmjOptisch() {
  const zweit = json('sprung-mobilitaet').quellen[1].tabellen.find((t) => t.fundstelle === 'Table 3').zeilen
  const blind = blindlesung('lesinski_cmj')
  const P = [20, 40, 50, 60, 80]
  // blindlesung/notizen.md: hier weichen die veröffentlichten Rohdaten von der Tabelle ab.
  const GESPERRT = { 'm 13': [50, 60, 80], 'w 12': [40, 50, 60], 'w 13': [20] }
  return tabelle('C06-sprung-sprint-agilitaet', '### 4.2 CMJ, nur optische Messung').map(([kopf, n, ...rest]) => {
    const [g, alter] = kopf.split(' ')
    const gesperrt = GESPERRT[kopf] ?? []
    let block = null
    const zeilen = zweit.filter((z) => {
      if (['boys', 'girls'].includes(z[0])) block = z[0]
      return z[0].startsWith('countermovement jump') && z[1] === alter && block === (g === 'm' ? 'boys' : 'girls')
    })
    sicher(zeilen.length === 1, `Lesinski ${kopf}: ${zeilen.length} Zeilen`)
    const b = (p) => blind({ tabelle: 'Table 3', kennzahl: 'CMJ-Hoehe', geschlecht: g, alter_von: alter, statistik: `P${p}` })
    const werte = P.map((p, i) => [p, drei(`Lesinski ${kopf} P${p}`, rest[i], zeilen[0][3 + i], b(p).wert)]).filter(([p]) => !gesperrt.includes(p))
    // Am Rand fehlt eine gesperrte Marke einfach, innen bleibt sie als Lücke benannt.
    const innen = gesperrt.filter((p) => p > werte[0][0] && p < werte.at(-1)[0])
    return eintrag({
      id: `cmj-lesinski-${SEX[g]}-${alter}`,
      gruppe: 'cmj_optisch', test: 'countermovement_jump', kennzahl: 'jumpHeightCm', einheit: 'cm', kohorte: 'athlete',
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Eliteschulen des Sports, mindestens 10 h Training pro Woche' },
      methoden: ['optical_system'],
      messverfahren: 'Beidbeiniger Counter Movement Jump, Hände an den Hüften, drei Versuche, bester',
      geraet: 'Optische Messung (Optojump)', land: 'Deutschland',
      bereich: 'Nachwuchs an Sportschulen, 18 Sportarten gemischt',
      alter: { min: Number(alter), max: Number(alter), angabeQuelle: `${alter} Jahre` },
      geschlecht: SEX[g],
      statistik: perzentile('Perzentile P20–P80 je Lebensjahr; Marken, die den Rohdaten der Arbeit widersprechen, fehlen', werte, innen),
      n: drei(`Lesinski ${kopf} n`, n, zeilen[0][2], b(50).n), nBedeutung: 'Personen je Alters- und Geschlechtsgruppe',
      qualitaet: 'C',
      namensnennung: 'Lesinski et al. (2020), PLoS One 15(8):e0237423, https://doi.org/10.1371/journal.pone.0237423, © Lesinski et al., CC BY 4.0',
      punkt: 'zweitlesung/sprung-mobilitaet.json (Lesinski); entscheide.md §2; blindlesung/lesinski_cmj.csv',
      quelle: {
        titel: 'Lesinski et al., Maturation-, age-, and sex-specific anthropometric and physical fitness percentiles of German elite young athletes',
        seite: null, doi: '10.1371/journal.pone.0237423', pmid: '32790710', pmcid: 'PMC7425964',
        url: 'https://doi.org/10.1371/journal.pone.0237423', jahr: 2020,
      },
      fund: { tabelle: 'Table 3', zeile: `countermovement jump [cm], ${g === 'm' ? 'boys' : 'girls'}, ${alter}`, spalte: 'P20–P80' },
    })
  })
}

/** Zentimeter der Quelle in Meter der App; nur das Komma wandert. */
const inMeter = (cm) => Number((cm / 100).toFixed(4))

/** Standweitsprung Deutschland, MoMo (Niessner et al. 2020, Supplement Tab. 5): 4–16 Jahre. */
function sprungMomo() {
  const q = json('jugend').quellen[0]
  const blind = blindlesung('momo_standweitsprung')
  return tabelle('C11-kinder-jugend', '### 4.1 `standing_broad_jump`').flatMap(([g, alter, ...rest]) => {
    const exakt = zahl(alter)
    // Die App kennt vollendete Jahre; dafür steht die Zeile in der Jahresmitte. 17,5 führt die Quelle nicht.
    if (Number.isInteger(exakt)) return []
    const jahr = Math.floor(exakt)
    const z = q.zeilen.filter((x) => x.geschlecht === g && x.alter === exakt)
    sicher(z.length === 1, `MoMo ${g} ${alter}: ${z.length} Zeilen`)
    const werte = q.perzentile.map((p, i) => [
      p, inMeter(drei(`MoMo ${g} ${alter} P${p}`, rest[i], z[0].werte[i], blind({ geschlecht: g, alter_von: exakt, statistik: `P${p}` }).wert)),
    ])
    return [eintrag({
      id: `slj-momo-${SEX[g]}-${jahr}`,
      gruppe: 'sprung_momo', test: 'standing_broad_jump', kennzahl: 'distanceM', einheit: 'm', kohorte: 'population',
      methoden: ['tape_measure'], fassungen: ['1.0'],
      messverfahren: 'Beidbeiniger Standweitsprung, zwei Versuche, bester; Armschwung und Messpunkt nennt die Quelle nicht',
      bereich: 'Kinder und Jugendliche in Deutschland, gewichtete Bevölkerungsstichprobe 2009–2012', land: 'Deutschland',
      alter: { min: jahr, max: jahr, angabeQuelle: `${alter} Jahre`, annahme: 'Die Quelle nennt exakte Alter in halben Jahren; für ein vollendetes Lebensjahr gilt hier die Zeile der Jahresmitte.' },
      geschlecht: SEX[g],
      statistik: perzentile('Geglättete Perzentile P5–P95 (LMS), Zentimeter in Meter umgerechnet', werte),
      nBedeutung: 'n je Alter nicht angegeben; die Quelle nennt nur Altersgruppen',
      qualitaet: 'B',
      namensnennung: 'Niessner et al. (2020), Front Public Health 8:458, https://doi.org/10.3389/fpubh.2020.00458, © The Author(s), CC BY 4.0',
      punkt: 'zweitlesung/jugend.json (Q1); entscheide.md §2; blindlesung/momo_standweitsprung.csv',
      quelle: {
        titel: 'Niessner et al. (2020), Front Public Health 8:458, Motorik-Modul-Studie (MoMo)',
        seite: null, doi: '10.3389/fpubh.2020.00458', pmid: '33014968', pmcid: 'PMC7516256',
        url: 'https://doi.org/10.3389/fpubh.2020.00458', jahr: 2020,
      },
      fund: { tabelle: 'Supplement, Tab. 5', zeile: `${g === 'm' ? 'männlich' : 'weiblich'}, ${alter} Jahre`, spalte: 'P5–P95 (cm)' },
    })]
  })
}

/** Standweitsprung Nachwuchs-Handball, Tunesien (Krichen et al. 2026, Table 5). */
function sprungHandball() {
  const zeilen = json('sprung-mobilitaet').quellen[2].tabellen.find((t) => t.fundstelle === 'Table 5').zeilen
  const start = zeilen.findIndex((z) => z[0] === 'Horizontal jump (m)')
  const P = [5, 10, 25, 50, 75, 90, 95]
  // n steht im Dossier im Satz über der Tabelle, in der Zweitlesung bei der Population.
  const N = { U11: { m: 75, w: 55 }, U13: { m: 67, w: 91 }, U15: { m: 40, w: 42 } }
  const nZweit = json('sprung-mobilitaet').quellen[2].population.n
  const satz = lies('dossiers/C06-sprung-sprint-agilitaet.md')
  sicher(satz.includes('U11 75 m / 55 w, U13 67 / 91, U15 40 / 42'), 'Krichen: n im Dossier geändert')
  return tabelle('C06-sprung-sprint-agilitaet', '### 4.3 Standweitsprung, Nachwuchs-Handball').map(([kopf, ...rest]) => {
    const [g, klasse] = kopf.split(' ')
    const unter = Number(klasse.slice(1))
    const zeile = zeilen[start + ['U11', 'U13', 'U15'].indexOf(klasse)]
    sicher(zeile[1] === klasse && (zeile[0] === '' || klasse === 'U11'), `Krichen ${kopf}: falsche Zeile`)
    const ab = g === 'm' ? 2 : 9
    return eintrag({
      id: `slj-krichen-${SEX[g]}-${klasse.toLowerCase()}`,
      gruppe: 'sprung_handball', test: 'standing_broad_jump', kennzahl: 'distanceM', einheit: 'm', kohorte: 'athlete',
      sport: 'handball',
      niveau: { stufen: ['trained', 'advanced', 'competitive'], angabeQuelle: 'Vereine und regionale Zentren, mindestens 2 Jahre und 6 h Training pro Woche' },
      methoden: ['tape_measure'], fassungen: ['1.0'],
      messverfahren: 'Beidbeiniger Standweitsprung mit Armschwung, drei Versuche, weitester; bis zur hinteren Ferse',
      geraet: 'Massband', land: 'Tunesien',
      bereich: 'Nachwuchs-Handball in Vereinen und regionalen Zentren, 9–15 Jahre, 2022',
      alter: { min: unter - 2, max: unter - 1, angabeQuelle: klasse, annahme: `«Unter ${unter}» als vollendete Jahre ${unter - 2} und ${unter - 1} gelesen.` },
      geschlecht: SEX[g],
      statistik: perzentile('Perzentile P5–P95 je Alterskategorie', P.map((p, i) => [p, beide(`Krichen ${kopf} P${p}`, rest[i], zeile[ab + i])])),
      n: beide(`Krichen ${kopf} n`, N[klasse][g], nZweit[klasse][g]), nBedeutung: 'Personen je Alterskategorie und Geschlecht',
      qualitaet: 'C',
      namensnennung: 'Krichen et al. (2026), J Funct Morphol Kinesiol 11(3):250, https://doi.org/10.3390/jfmk11030250, © the authors, CC BY 4.0',
      punkt: 'zweitlesung/sprung-mobilitaet.json (Krichen); entscheide.md §2',
      quelle: {
        titel: 'Krichen et al., Anthropometric and Physical Performance Reference Values in Young Handball Players Aged 9-15 Years',
        seite: null, doi: '10.3390/jfmk11030250', pmid: '42496389', pmcid: 'PMC13397843',
        url: 'https://doi.org/10.3390/jfmk11030250', jahr: 2026,
      },
      fund: { tabelle: 'Table 5', zeile: `Horizontal jump (m), ${klasse}`, spalte: `${g === 'm' ? 'Boys' : 'Girls'} 5–95 %` },
    })
  })
}

// --- Gruppe C und Welle 2 ------------------------------------------------------
// Erstlesung: Dossiertabelle oder `welle2/*.csv`; Zweitlesung: `zweitlesung/*.json`
// oder blinde Lesung. Voraussetzung je Test: docs/forschung/EINBAU.md, Abschnitt «Gruppe C».

/** Quellenangabe und Namensnennung aus denselben Teilen. */
const beleg = ({ kurz, band, titel, doi, pmid = null, pmcid = null, jahr }) => ({
  namensnennung: `${kurz} (${jahr}), ${band}, https://doi.org/${doi}, © The Author(s), CC BY 4.0`,
  quelle: { titel: `${kurz}, ${titel}`, seite: null, doi, pmid, pmcid, url: `https://doi.org/${doi}`, jahr },
})

const BORN = beleg({
  kurz: 'Born et al.', band: 'Sci Rep 12:10292', jahr: 2022, doi: '10.1038/s41598-022-13837-3', pmid: '35717501',
  titel: 'Comparing cross-sectional and longitudinal tracking to establish percentile data and assess performance progression in swimmers',
})
const KJAER = beleg({
  kurz: 'Kjær et al.', band: 'BMC Sports Sci Med Rehabil 8:37', jahr: 2016, doi: '10.1186/s13102-016-0059-4', pmid: '27891234', pmcid: 'PMC5116214',
  titel: 'Normative values for musculoskeletal- and neuromotor fitness in apparently healthy Norwegian adults and the association with obesity: a cross-sectional study',
})

/** Klimmzüge im Obergriff, Musterung Norwegen (Aandstad 2021, Online Resource 6). */
function klimmzug() {
  const erst = csv('welle2/werte/pull_up_max_reps__obergriff_strikt')
  const blind = blindlesung('aandstad_klimmzug')
  // Darunter stehen waagrechte Züge: eine andere Übung, keine Fortsetzung derselben Reihe.
  const P = { m: [20, 30, 40, 50, 60, 70, 80, 90, 95], w: [90, 95] }
  return ['m', 'w'].map((g) => {
    const b = (p) => blind({ kennzahl: 'Wiederholungen senkrecht (V)', geschlecht: g, statistik: `P${p}` })
    const e = (p) => erst({ geschlecht: g, statistik: `p${p}` })
    return eintrag({
      id: `klimmzug-aandstad-${SEX[g]}-17-21`,
      gruppe: 'klimmzug_norwegen', test: 'pull_up_max_reps', kennzahl: 'reps', einheit: 'Wdh.', kohorte: 'population',
      vorgaben: { pullGrip: 1 },
      messverfahren: 'Klimmzüge im Obergriff aus gestreckten Armen, ohne Schwung',
      geraet: 'Balken statt runder Stange', land: 'Norwegen',
      bereich: 'Stellungspflichtige in der zweiten Auswahlstufe, 2017–2019',
      alter: { min: 17, max: 21, angabeQuelle: '17–21 Jahre' },
      geschlecht: SEX[g],
      statistik: perzentile('Perzentile der senkrechten Klimmzüge; darunter wertet die Quelle waagrechte Züge', P[g].map((p) => [p, beide(`Aandstad ${g} P${p}`, e(p).wert, b(p).wert)])),
      n: beide(`Aandstad ${g} n`, e(P[g][0]).n, b(P[g][0]).n), nBedeutung: 'Getestete Personen, auch solche ohne einen Klimmzug',
      qualitaet: 'C',
      punkt: 'welle2/werte/pull_up_max_reps__obergriff_strikt.csv; blindlesung/aandstad_klimmzug.csv',
      ...beleg({
        kurz: 'Aandstad', band: 'Eur J Appl Physiol 121:3189–3200', jahr: 2021, doi: '10.1007/s00421-021-04784-4',
        titel: 'Reference data on anthropometrics, aerobic fitness and muscle strength in young Norwegian men and women',
      }),
      fund: { tabelle: 'Online Resource 6', zeile: `${g === 'm' ? 'Men' : 'Women'}, vertical pull-ups`, spalte: `P${P[g][0]}–P95` },
    })
  })
}

/** Mittelwert und Streuung aus Kjær et al. 2016, Table 2; Quartile tragen erst Gruppen ab 120 Personen. Altersklassen unter 30 Personen fehlen in `klassen`. */
function kjaer({ datei, test, klassen, id, rest, zeile }) {
  const erst = csv(`welle2/werte/${datei}`)
  const blind = blindlesung('kjaer_msmf')
  return Object.entries(klassen).flatMap(([g, liste]) => liste.map(([von, bis]) => {
    const b = (s) => blind({ test, geschlecht: g, alter_von: `${von}.0`, alter_bis: `${bis}.9`, statistik: s })
    const e = (s) => erst({ geschlecht: g, alter_von: von, alter_bis: bis, statistik: s })
    const n = beide(`Kjær ${test} ${g} ${von} n`, e('mean').n, b('mean').n)
    sicher(n >= 30, `Kjær ${test} ${g} ${von}: nur ${n} Personen`)
    return eintrag({
      ...rest,
      id: `${id}-${SEX[g]}-${von}-${bis}`, kohorte: 'population', land: 'Norwegen',
      bereich: 'Augenscheinlich gesunde Erwachsene, landesweite Zufallsstichprobe mit geringer Teilnahme',
      alter: { min: von, max: bis, angabeQuelle: `${von}.0–${bis}.9` },
      geschlecht: SEX[g],
      statistik: mittelSd('Mittelwert und Standardabweichung', ...['mean', 'sd'].map((x) => beide(`Kjær ${test} ${g} ${von} ${x}`, e(x).wert, b(x).wert))),
      n, nBedeutung: 'Personen je Altersklasse und Geschlecht', qualitaet: 'C',
      punkt: `welle2/werte/${datei}.csv; blindlesung/kjaer_msmf.csv`,
      ...KJAER,
      fund: { tabelle: 'Table 2', zeile, spalte: `${g === 'm' ? 'Men' : 'Women'} ${von}–${bis}, Mean (SD)` },
    })
  }))
}

const AB30 = [[30, 39], [40, 49], [50, 59], [60, 64]]
const sprungReichhoehe = () => kjaer({
  datei: 'vertical_jump_reach__kjaer_stand', test: 'Vertical jump (Sargent, Kreide)', id: 'reach-kjaer', zeile: 'Vertical jump (cm)',
  klassen: { m: AB30, w: AB30 },
  rest: {
    gruppe: 'reichhoehe_norwegen', test: 'vertical_jump_reach', kennzahl: 'jumpHeightCm', einheit: 'cm',
    methoden: ['reach_height'], vorgaben: { takeOff: 1 },
    messverfahren: 'Beidbeiniger Sprung aus dem Stand, Sprungreichhöhe minus Standreichhöhe (Kreide)',
  },
})
const liegestuetz = (knie) => kjaer({
  datei: `modified_push_up_test__ukk40s${knie ? '_knie' : ''}`, test: `Modified push-ups${knie ? ' on knees' : ''}`,
  id: `liege40-kjaer${knie ? '-knie' : ''}`, zeile: `Modified push-ups${knie ? ' on knees' : ''} (no/40 s)`,
  klassen: knie ? { w: AB30 } : { m: [[20, 29], ...AB30], w: AB30.slice(0, 2) },
  rest: {
    gruppe: knie ? 'liege40_knie' : 'liege40_gestreckt', test: 'modified_push_up_test', kennzahl: 'reps', einheit: 'Wdh.',
    vorgaben: { pushUpForm: knie ? 2 : 1 },
    messverfahren: `Modifizierter Liegestütz (UKK) in 40 Sekunden, ${knie ? 'auf den Knien' : 'gestreckter Körper'}; unten Hände an die Hüfte, oben eine Hand auf die andere`,
  },
})
const liegestuetzGestreckt = () => liegestuetz(false)
const liegestuetzKnie = () => liegestuetz(true)

/** 1000-m-Lauf, China: Schüler 2019 (Li et al. 2023) und Studenten 2021 (Yin et al. 2025). Nur Männer und Jungen. */
function lauf1000() {
  const blind = blindlesung('1000m_china')
  const LI = beleg({
    kurz: 'Li et al.', band: 'Sci Rep 13:4229', jahr: 2023, doi: '10.1038/s41598-023-31190-x',
    titel: 'Secular trends in physical fitness of rural Chinese children and adolescents aged 7–18 years from 1985 to 2019',
  })
  const YIN = beleg({
    kurz: 'Yin et al.', band: 'PLoS One 20(10):e0335194', jahr: 2025, doi: '10.1371/journal.pone.0335194',
    titel: 'Physical Fitness Index and body mass index: A cross-sectional study based on 1.3 million college students',
  })
  return [
    ['china2019', 13, 15, 'lauf1000_schueler', LI, 'Schüler ländlicher Gebiete, nationale Erhebung 2019', 'Table 1', '1000-m run (s), 2019'],
    ['china2019', 16, 18, 'lauf1000_schueler', LI, 'Schüler ländlicher Gebiete, nationale Erhebung 2019', 'Table 1', '1000-m run (s), 2019'],
    ['jiangsu', 18, 24, 'lauf1000_studenten', YIN, 'Studenten an Hochschulen der Provinz Jiangsu, 2021', 'Table 3', 'Total, 1000-Meter Run'],
  ].map(([datei, von, bis, gruppe, quelle, bereich, tab, zeile]) => {
    const erst = csv(`welle2/07-rennzeiten__run_1000m__${datei}`)
    const e = (s) => erst({ altersgruppe: `${von}-${bis}`, kennzahl: s })
    const b = (s) => blind({ quelle_doi: quelle.quelle.doi, alter_von: von, alter_bis: bis, statistik: s })
    return eintrag({
      id: `lauf1000-${datei}-male-${von}-${bis}`,
      gruppe, test: 'run_1000m', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better', kohorte: 'population',
      messverfahren: '1000-m-Lauf auf Zeit im Rahmen einer Testreihe', land: 'China', bereich,
      alter: { min: von, max: bis, angabeQuelle: `${von}–${bis} Jahre` }, geschlecht: 'male',
      statistik: mittelSd('Mittelwert und Standardabweichung', beide(`1000 m ${datei} ${von} M`, e('mittel').wert, b('mean').wert), beide(`1000 m ${datei} ${von} SD`, e('sd').wert, b('sd').wert)),
      n: beide(`1000 m ${datei} ${von} n`, e('mittel').n, b('mean').n), nBedeutung: 'Personen je Altersgruppe', qualitaet: 'C',
      punkt: `welle2/07-rennzeiten__run_1000m__${datei}.csv; blindlesung/1000m_china.csv`,
      ...quelle, fund: { tabelle: tab, zeile, spalte: `${von}–${bis} Jahre, Mean (SD)` },
    })
  })
}

/** Dezimalminuten der Quelle in Sekunden (Beleg: blindlesung/notizen-welle2-b.md). */
const inSekunden = (min) => Number((min * 60).toFixed(1))

/** 2000 m Ruderergometer: Zeit (Podstawski et al. 2022, Ungarn) und mittlere Leistung (Suszter et al. 2026, Regatta). */
function rudern() {
  const blind = blindlesung('rudern_2000m')
  const zeit = csv('welle2/row_2000m__hu_zeit')
  const watt = csv('welle2/row_2000m__regatta_watt')
  const gemeinsam = { test: 'row_2000m', kohorte: 'athlete', sport: 'rowing', methoden: ['ergometer_display'], geraet: 'Concept2 Modell D; Dämpfer nicht angegeben', qualitaet: 'C' }
  const PODSTAWSKI = beleg({
    kurz: 'Podstawski et al.', band: 'Int J Environ Res Public Health 19:8115', jahr: 2022, doi: '10.3390/ijerph19138115',
    titel: 'Sex Differences in Anthropometric and Physiological Profiles of Hungarian Rowers of Different Ages',
  })
  const SUSZTER = beleg({
    kurz: 'Suszter et al.', band: 'J Funct Morphol Kinesiol 11:39', jahr: 2026, doi: '10.3390/jfmk11010039',
    titel: 'Anthropometric Determinants of Rowing Performance in a Multinational Youth Cohort',
  })
  // Frauen 17–18 (26) und 19–22 sowie Männer 19–22 (23) haben unter 30 Personen.
  const ungarn = [['m', 15, 16, 'Table 1'], ['w', 15, 16, 'Table 1'], ['m', 17, 18, 'Table 2']].map(([g, von, bis, tab]) => {
    const e = (s) => zeit({ geschlecht: g, altersgruppe: `${von}-${bis}`, kennzahl: s })
    const b = (s) => blind({ tabelle: tab, kennzahl: 'Time 2000 m', geschlecht: g, alter_von: von, alter_bis: bis, statistik: s })
    return eintrag({
      ...gemeinsam, id: `rudern-podstawski-${SEX[g]}-${von}-${bis}`,
      gruppe: 'rudern_ungarn', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
      niveau: { stufen: ['competitive'], angabeQuelle: 'Lizenzierte Ruderer aus sieben Vereinen, laut Quelle typisch und nicht herausragend' },
      messverfahren: '2000 m auf dem Ruderergometer, maximal; Zeit', land: 'Ungarn', bereich: 'Lizenzierte Vereinsruderer, Saison 2020',
      alter: { min: von, max: bis, angabeQuelle: `${von}–${bis} Jahre` }, geschlecht: SEX[g],
      statistik: mittelSd('Mittelwert und Standardabweichung, Dezimalminuten in Sekunden umgerechnet',
        inSekunden(beide(`Podstawski ${g} ${von} M`, e('mittel').wert, b('mean').wert)), inSekunden(beide(`Podstawski ${g} ${von} SD`, e('sd').wert, b('sd').wert))),
      n: beide(`Podstawski ${g} ${von} n`, e('mittel').n, b('mean').n), nBedeutung: 'Personen je Altersgruppe',
      punkt: 'welle2/row_2000m__hu_zeit.csv; blindlesung/rudern_2000m.csv',
      ...PODSTAWSKI, fund: { tabelle: tab, zeile: 'Time 2000 m (min)', spalte: `${g === 'm' ? 'Men' : 'Women'}, Mean ± SD` },
    })
  })
  const regatta = [['16-18', 16, 18, 'JM'], ['>18', 19, 39, 'AM']].map(([klasse, von, bis, kuerzel]) => {
    const e = (s) => watt({ geschlecht: 'm', altersgruppe: klasse, kennzahl: s })
    const b = (s) => blind({ tabelle: 'Table 2', kennzahl: 'Ergo (Durchschnittsleistung)', geschlecht: 'm', alter_von: von === 16 ? 16 : 18, statistik: s })
    return eintrag({
      ...gemeinsam, id: `rudern-suszter-male-${von === 16 ? '16-18' : 'ab19'}`,
      gruppe: 'rudern_regatta', kennzahl: 'avg_power_w', einheit: 'W', erfassung: 'direkt',
      niveau: { stufen: ['elite'], angabeQuelle: 'Nationale Elite aus zehn Ländern, internationale Regatta' },
      messverfahren: '2000 m auf dem Ruderergometer, maximal; mittlere Leistung', bereich: 'Teilnehmer einer internationalen Regatta aus zehn Ländern',
      alter: { min: von, max: bis, angabeQuelle: klasse === '>18' ? 'über 18 Jahre' : '16–18 Jahre', ...(von === 19 ? { annahme: 'Die Quelle nennt keine obere Grenze; 39 ist eine Annahme von KYDON.' } : {}) },
      geschlecht: 'male',
      statistik: mittelSd('Mittelwert und Standardabweichung', beide(`Suszter ${kuerzel} M`, e('mittel').wert, b('mean').wert), beide(`Suszter ${kuerzel} SD`, e('sd').wert, b('sd').wert)),
      n: beide(`Suszter ${kuerzel} n`, e('mittel').n, b('mean').n), nBedeutung: 'Personen je Altersgruppe',
      punkt: 'welle2/row_2000m__regatta_watt.csv; blindlesung/rudern_2000m.csv',
      ...SUSZTER, fund: { tabelle: 'Table 2', zeile: 'Ergo (W)', spalte: kuerzel },
    })
  })
  return [...ungarn, ...regatta]
}

/** Squat Jump, 2 s gehalten, optisch (Jiménez-Reyes et al. 2018, Table 2). Futsal fehlt: keine Sportart der App. */
function squatJump() {
  const erst = csv('welle2/werte/squat_jump__halten2s_optisch')
  const blind = blindlesung('jimenez_squatjump')
  return [
    ['Handball EL', 'Handball, Elite/international (EL)', 'sj2_handball', 'handball', 'elite'],
    ['Soccer ML', 'Fussball, mittel/halbprofessionell (ML)', 'sj2_fussball', 'football', 'competitive'],
  ].map(([kurz, lang, gruppe, sport, stufe]) => {
    const e = (s) => erst({ geschlecht: 'm', gruppe: lang, statistik: s })
    const b = (s) => blind({ test: 'Squat Jump ohne Zusatzlast (OptoJump)', geschlecht: 'm', niveau: kurz, statistik: s })
    // Die Spalte heisst in der Quelle «cm», die Werte (0.22–0.44) sind Meter.
    const inCm = (s) => Number((beide(`Jiménez ${kurz} ${s}`, e(s).wert, b(s).wert) * 100).toFixed(1))
    return eintrag({
      id: `sj2-jimenez-${sport}-male`, gruppe, test: 'squat_jump', kennzahl: 'jumpHeightCm', einheit: 'cm', kohorte: 'athlete', sport,
      niveau: { stufen: [stufe], angabeQuelle: kurz.endsWith('EL') ? 'Elite, international' : 'Mittleres Niveau, halbprofessionell' },
      methoden: ['optical_system'], vorgaben: { holdSeconds: 2 },
      messverfahren: 'Squat Jump aus etwa 90° Kniebeugung, etwa 2 s gehalten, Hände an den Hüften, ohne Zusatzlast', geraet: 'Optische Messung (OptoJump Next)',
      bereich: 'Sportler verschiedener Sportarten und Niveaus',
      // Nur Erwachsene (Urteil Wissenschaft 1, 23.12.2026): Wie viele der 16- und 17-Jährigen aus dieser Sportart kommen, ist offen.
      alter: { min: 18, max: 34, angabeQuelle: '23,5 ± 5,2 Jahre (16–34), alle Sportarten zusammen', gesamtspanne: 'Spanne aller Sportarten der Studie, nicht der einzelnen; verglichen wird erst ab 18 Jahren.' },
      geschlecht: 'male',
      statistik: mittelSd('Mittelwert und Standardabweichung, Meter in Zentimeter umgerechnet', inCm('mean'), inCm('sd')),
      n: beide(`Jiménez ${kurz} n`, e('mean').n, b('mean').n), nBedeutung: 'Personen der Sportart und des Niveaus', qualitaet: 'C',
      punkt: 'welle2/werte/squat_jump__halten2s_optisch.csv; blindlesung/jimenez_squatjump.csv',
      ...beleg({
        kurz: 'Jiménez-Reyes et al.', band: 'PeerJ 6:e5937', jahr: 2018, doi: '10.7717/peerj.5937', pmid: '30479900',
        titel: 'Relationship between vertical and horizontal force-velocity-power profiles in various sports and levels of practice',
      }),
      fund: { tabelle: 'Table 2', zeile: kurz, spalte: 'SJ height' },
    })
  })
}

/** Beep-Test, Schulkinder Galicien (DAFIS, Iglesias-Soler et al. 2021, Table 3), 10–18 Jahre. */
function beepTest() {
  const q = json('jugend').quellen[2]
  const blind = blindlesung('dafis_20msrt')
  return tabelle('C11-kinder-jugend', '### 4.3 `beep_test_20m`').map(([g, alter, ...rest]) => {
    const z = q.zeilen.filter((x) => x.geschlecht === g && x.alter === Number(alter))
    sicher(z.length === 1, `DAFIS ${g} ${alter}: ${z.length} Zeilen`)
    const werte = q.perzentile
      .map((p, i) => [p, drei(`DAFIS ${g} ${alter} P${p}`, rest[i], z[0].werte[i], blind({ geschlecht: g, alter_von: alter, statistik: `P${p}` }).wert)])
      // entscheide.md §2: Mädchen 18 Jahre ohne P5.
      .filter(([p]) => !(g === 'w' && alter === '18' && p === 5))
    return eintrag({
      id: `beep-dafis-${SEX[g]}-${alter}`,
      gruppe: 'beep_galicien', test: 'beep_test_20m', kennzahl: 'level', einheit: 'Stufe', kohorte: 'population',
      methoden: ['audio_protocol'], fassungen: ['1.0'], abrunden: 1,
      messverfahren: '20-m-Pendellauf (Léger), Zahl der vollständig gelaufenen Stufen', land: 'Spanien',
      bereich: 'Schulkinder in Galicien, keine Zufallsauswahl',
      alter: { min: Number(alter), max: Number(alter), angabeQuelle: `${alter} Jahre`, annahme: 'Die Quelle sagt nicht, ob das Alter vollendet ist; hier als vollendetes Lebensjahr gelesen.' },
      geschlecht: SEX[g],
      statistik: perzentile('Geglättete Perzentile P5–P95 (GAMLSS)', werte),
      nBedeutung: 'n je Alter nicht angegeben', qualitaet: 'C',
      punkt: 'zweitlesung/jugend.json (Q2); entscheide.md §2; blindlesung/dafis_20msrt.csv',
      ...beleg({
        kurz: 'Iglesias-Soler et al.', band: 'Front Psychol 12:627834', jahr: 2021, doi: '10.3389/fpsyg.2021.627834', pmcid: 'PMC7932997',
        titel: 'Percentiles and Principal Component Analysis of Physical Fitness From a Big Sample of Children and Adolescents Aged 6-18 Years: The DAFIS Project',
      }),
      fund: { tabelle: 'Table 3', zeile: `20mSRT (stages), ${g === 'm' ? 'boys' : 'girls'}, ${alter}`, spalte: 'P5–P95' },
    })
  })
}

/** Medizinballwurf sitzend, 2 kg, Basketball-Regionalauswahlen Portugal (Ramos et al. 2021, Table 4). */
function medizinball() {
  const t = json('sportarten').tabellen[12]
  sicher(t.id === 'PMC8222820 Table 4', 'Ramos: andere Tabelle')
  const blind = blindlesung('ramos_medball')
  const P = [10, 25, 50, 75, 90]
  const start = t.zeilen.findIndex((z) => /MBT|Medicine/i.test(z[0]))
  sicher(start > 0, 'Ramos: MBT fehlt')
  // 16 Jahre: 27 Personen.
  return tabelle('C15b-kampfsport-weitere', '### 4.1 `seated_med_ball_throw`').filter(([alter]) => alter !== '16').map(([alter, n, ...rest]) => {
    const spalte = t.zeilen[1].indexOf(alter)
    const zweit = (p) => {
      const z = t.zeilen.slice(start + 1, start + 6).filter((x) => x[1] === `P${p}`)
      sicher(z.length === 1, `Ramos ${alter} P${p}: ${z.length} Zeilen`)
      return z[0][spalte]
    }
    const b = (p) => blind({ alter_von: alter, statistik: `P${p}` })
    return eintrag({
      id: `medball-ramos-male-${alter}`,
      gruppe: 'medball_basketball', test: 'seated_med_ball_throw', kennzahl: 'distanceM', einheit: 'm', kohorte: 'athlete', sport: 'basketball',
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Regionalauswahlen U14 und U16' },
      vorgaben: { ballKg: 2 },
      messverfahren: 'Stoss von der Brust im Sitzen, Rücken an der Wand, bester von zwei Versuchen', geraet: 'Medizinball 2 kg', land: 'Portugal',
      bereich: 'Männlicher Basketball-Nachwuchs in Regionalauswahlen, drei Saisons',
      alter: { min: Number(alter), max: Number(alter), angabeQuelle: `${alter}.00–${alter}.99 Jahre` }, geschlecht: 'male',
      statistik: perzentile('Perzentile P10–P90 je Lebensjahr', P.map((p, i) => [p, drei(`Ramos ${alter} P${p}`, rest[i], zweit(p), b(p).wert)])),
      n: drei(`Ramos ${alter} n`, n, t.zeilen[2][spalte], b(50).n), nBedeutung: 'Personen je Lebensjahr; gilt für die ganze Tabelle', qualitaet: 'C',
      punkt: 'zweitlesung/sportarten.json (Ramos); blindlesung/ramos_medball.csv',
      ...beleg({
        kurz: 'Ramos et al.', band: 'Front Sports Act Living 3:629453', jahr: 2021, doi: '10.3389/fspor.2021.629453', pmcid: 'PMC8222820',
        titel: 'Morphological and Fitness Attributes of Young Male Portuguese Basketball Players: Normative Values According to Chronological Age and Years From Peak Height Velocity',
      }),
      fund: { tabelle: 'Table 4', zeile: 'MBT (m), P10–P90', spalte: alter },
    })
  })
}

/** Standweitsprung, Fussballakademie Polen (Nowak et al. 2024, Table 3), 12–16 Jahre. */
function sprungFussball() {
  const t = json('sportarten').tabellen[9]
  sicher(t.id === 'PMC11751035 TABLE 3', 'Nowak: andere Tabelle')
  const blind = blindlesung('nowak_sprung')
  const P = [3, 10, 25, 50, 75, 90, 97]
  return tabelle('C06-sprung-sprint-agilitaet', '### 4.4 Bedingt').map(([kopf, ...rest]) => {
    const [, alter, n] = kopf.match(/^(\d+) \((\d+)\)$/)
    const zeilen = t.zeilen.filter((z) => z[0] === alter)
    sicher(zeilen.length === 1, `Nowak ${alter}: ${zeilen.length} Zeilen`)
    const b = (p) => blind({ alter_von: alter, statistik: `P${p}` })
    return eintrag({
      id: `slj-nowak-male-${alter}`,
      gruppe: 'sprung_fussball', test: 'standing_broad_jump', kennzahl: 'distanceM', einheit: 'm', kohorte: 'athlete', sport: 'football',
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Akademie eines Profivereins' },
      methoden: ['tape_measure'], fassungen: ['1.0'],
      messverfahren: 'Beidbeiniger Standweitsprung mit Armschwung, bester von zwei Versuchen; Messpunkt nicht genannt', geraet: 'Massband', land: 'Polen',
      bereich: 'Männlicher Fussball-Nachwuchs einer Akademie, 2018–2022',
      alter: { min: Number(alter), max: Number(alter), angabeQuelle: `${alter} Jahre` }, geschlecht: 'male',
      statistik: perzentile('Perzentile P3–P97 je Lebensjahr, Zentimeter in Meter umgerechnet', P.map((p, i) => [p, inMeter(drei(`Nowak ${alter} P${p}`, rest[i], zeilen[0][1 + i], b(p).wert))])),
      n: drei(`Nowak ${alter} n`, n, t.n[alter], b(50).n), nBedeutung: 'Personen je Lebensjahr', qualitaet: 'C',
      punkt: 'zweitlesung/sportarten.json (Nowak); blindlesung/nowak_sprung.csv',
      ...beleg({
        kurz: 'Nowak et al.', band: 'Front Physiol 15:1502694', jahr: 2025, doi: '10.3389/fphys.2024.1502694', pmcid: 'PMC11751035',
        titel: 'Normative and limit values of speed, endurance and power tests results of young football players',
      }),
      fund: { tabelle: 'Table 3', zeile: `Long jump (cm), ${alter}`, spalte: 'P3–P97' },
    })
  })
}

/** Fran (nur Männer: die Frauenlast der Quelle weicht ab) und Grace, selbst gemeldet (Mangine et al. 2018, Text). */
function crossfit() {
  const blind = blindlesung('mangine_crossfit')
  const SPALTEN = [['m', 18, 34], ['w', 18, 34], ['m', 35, null], ['w', 35, null]]
  return tabelle('C19-kraftsport-functional', '### 4.3 Fran und Grace').flatMap(([workout, ...zellen]) => SPALTEN.flatMap(([g, von, bis], i) => {
    if (zellen[i] === '–') return []
    const [m, sd] = zellen[i].split(' ± ')
    const last = { Fran: { m: '43.1' }, Grace: { m: '61.2', w: '43.1' } }[workout][g]
    const b = (s) => blind({ tabelle: 'Text (Abstract/Results)', test: `${workout} (${last} kg)`, geschlecht: g, alter_von: von, alter_bis: bis ?? '', statistik: s }).wert
    return [eintrag({
      id: `${workout.toLowerCase()}-mangine-${SEX[g]}-${bis ? '18-34' : 'ab35'}`,
      gruppe: 'crossfit_selbst', test: workout.toLowerCase(), kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
      kohorte: 'athlete', sport: 'functional_fitness',
      vorgaben: { workoutLoad: 1 },
      messverfahren: `${workout} mit ${last.replace('.', ',')} kg, selbst eingetragene Bestzeit, unbeaufsichtigt`, bereich: 'Zufällig gezogene öffentliche CrossFit-Profile, 2017',
      alter: { min: von, max: bis ?? 59, angabeQuelle: bis ? '18–34 Jahre' : 'ab 35 Jahren', ...(bis ? {} : { annahme: 'Die Quelle nennt keine obere Grenze; 59 ist eine Annahme von KYDON.' }) },
      geschlecht: SEX[g],
      statistik: mittelSd('Mittelwert und Standardabweichung', beide(`${workout} ${g} ${von} M`, m, b('mean')), beide(`${workout} ${g} ${von} SD`, sd, b('sd'))),
      nBedeutung: 'n je Workout nicht angegeben', qualitaet: 'D',
      punkt: 'dossiers/C19-kraftsport-functional.md; blindlesung/mangine_crossfit.csv',
      ...beleg({
        kurz: 'Mangine et al.', band: 'Sports Med Open 4:39', jahr: 2018, doi: '10.1186/s40798-018-0156-x', pmid: '30128825',
        titel: 'Normative Values for Self-Reported Benchmark Workout Scores in CrossFit Practitioners',
      }),
      fund: { tabelle: 'Text, Results', zeile: workout, spalte: `${g === 'm' ? 'men' : 'women'} ${bis ? '18–34' : '35+'}` },
    })]
  }))
}

/** Unterarmstütz mit einer erlaubten Korrektur, Kanada (CAPL, Tremblay et al. 2018), 8–12 Jahre. */
function plank() {
  const erst = csv('welle2/werte/plank_hold__eine_korrektur_capl')
  const blind = blindlesung('capl_plank')
  const P = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]
  // Die erste Gruppe gehört zur Regel «eine Korrektur» der App und bleibt ohne Vergleich; die zweite zählt jeden Formfehler wie die Quelle.
  return [['plank-capl', 'plank_kanada', 2, 'Unterarmstütz, eine Korrektur der Haltung erlaubt, Ende beim zweiten Verlust'], ['plank-formfehler', 'plank_formfehler', 4, 'Unterarmstütz, jeder Formfehler zählt, eine Korrektur, Ende beim zweiten oder bei Aufgabe']].flatMap(([kennung, gruppe, stopRule, messverfahren]) => ['m', 'w'].flatMap((g) => [8, 9, 10, 11, 12].map((alter) => {
    const e = (s) => erst({ geschlecht: g, alter_von: alter, statistik: s })
    const b = (s) => blind({ geschlecht: g, alter_von: alter, statistik: s })
    return eintrag({
      id: `${kennung}-${SEX[g]}-${alter}`,
      gruppe, test: 'plank_hold', kennzahl: 'durationSeconds', einheit: 's', kohorte: 'population',
      vorgaben: { stopRule },
      messverfahren, land: 'Kanada',
      bereich: 'Kinder aus elf Standorten, keine Zufallsauswahl',
      alter: { min: alter, max: alter, angabeQuelle: `${alter} Jahre` }, geschlecht: SEX[g],
      statistik: perzentile('Perzentile P5–P95 (GAMLSS)', P.map((p) => [p, beide(`CAPL ${g} ${alter} P${p}`, e(`p${p}`).wert, b(`P${p}`).wert)])),
      n: beide(`CAPL ${g} ${alter} n`, e('p50').n, b('P50').n), nBedeutung: 'Personen je Lebensjahr und Geschlecht', qualitaet: 'C',
      punkt: 'welle2/werte/plank_hold__eine_korrektur_capl.csv; blindlesung/capl_plank.csv',
      ...beleg({
        kurz: 'Tremblay et al.', band: 'BMC Public Health 18(Suppl 2):1036', jahr: 2018, doi: '10.1186/s12889-018-5891-x', pmid: '30285693',
        titel: 'Physical literacy levels of Canadian children aged 8–12 years: descriptive and normative results from the RBC Learn to Play–CAPL project',
      }),
      fund: { tabelle: 'Additional file 3, Table 5', zeile: `${g === 'm' ? 'Boys' : 'Girls'}, ${alter}`, spalte: 'P5–P95 (s)' },
    })
  })))
}

/**
 * Schwimmen, offizielle Wettkampfzeiten auf der 25-m-Bahn (Born et al. 2022, Supplementary 1, Querschnitt).
 *
 * Gesperrt: Der Artikel ist CC BY, die Rechte an der Ergebnisdatenbank dahinter sind offen. Solange das
 * so ist, stehen die Werte weder im Paket noch als Lesedatei im Stand; dass es sie gäbe, führt
 * `EXTENDED_WITHHELD`. Nach einem Ja: scripts/referenzdb/schwimmen_lesedatei.py, dann hier auf true und
 * die Zeile in `EXTENDED_WITHHELD` streichen.
 */
const SCHWIMMEN_FREIGEGEBEN = false
function schwimmen() {
  const P = [5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95]
  const TESTS = {
    swim_50m: ['FR_50', 10], swim_100m: ['FR_100', 11], swim_400m: ['FR_400', 12],
    swim_100m_backstroke: ['BA_100', 11], swim_100m_breaststroke: ['BR_100', 11], swim_100m_butterfly: ['BU_100', 11],
  }
  // Maschinell aus der Datei der Autoren gelesen und gegen deren L, M und S nachgerechnet, deshalb eine Lesung.
  const lesung = csv('welle2/werte/schwimmen_kurzbahn')
  return Object.entries(TESTS).flatMap(([test, [blatt, ab]]) => {
    const alter = [...Array.from({ length: 21 - ab }, (_, i) => [ab + i, ab + i]), [21, 26]]
    return ['m', 'w'].flatMap((g) => alter.map(([von, bis]) => {
      const name = `${g === 'm' ? 'M' : 'F'}_${blatt}_cross`
      const stufe = bis > von ? `${von}-${bis}` : `${von}`
      return eintrag({
        id: `schwimmen-born-${test.replace('swim_', '')}-${SEX[g]}-${stufe}`,
        gruppe: 'schwimmen_kurzbahn', test, kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better', kohorte: 'athlete', sport: 'swimming',
        vorgaben: { raceTime: 1, poolLengthM: 25 },
        messverfahren: 'Offizielle Wettkampfzeit auf der 25-m-Bahn, beste Zeit eines Jahres',
        bereich: 'Wettkampfschwimmende in Europa, Jahresbestzeiten 2003–2019 (Querschnitt)',
        alter: { min: von, max: bis, angabeQuelle: bis > von ? `${von}–${bis} Jahre` : `${von} Jahre` }, geschlecht: SEX[g],
        statistik: perzentile('Perzentile P5–P95 (LMS); hohes Perzentil = schnelle Zeit',
          P.map((p) => [p, zahl(lesung({ blatt: name, alter: stufe, statistik: `p${p}` }).wert)])),
        nBedeutung: 'n je Altersstufe nicht angegeben', qualitaet: 'B',
        punkt: 'welle2/werte/schwimmen_kurzbahn.csv',
        ...BORN, fund: { tabelle: `Supplementary 1, Blatt ${name}`, zeile: stufe, spalte: 'C5–C95' },
      })
    }))
  })
}

/** Wingate 30 s, 7,5 % Bremslast, Fussball Griechenland (Nikolaidis et al. 2018, Table 3): mittlere Leistung. */
function wingate() {
  const erst = csv('welle2/werte/wingate_30s__monark75_fussball')
  const blind = blindlesung('nikolaidis_wingate')
  const P = [5, 10, 25, 50, 75, 90, 95]
  // 21 Jahre: 28 Personen. Deshalb stehen Nachwuchs und Erwachsene in zwei Gruppen.
  return [12, 13, 14, 15, 16, 17, 18, 19, 20, 22].map((alter) => {
    const erw = alter === 22
    const e = (p) => erst({ kennzahl: 'avgPowerW', alter_von: alter, statistik: `p${p}` })
    const b = (p) => blind({ kennzahl: 'Mean power', einheit: 'W', alter_von: alter, statistik: `P${p}` })
    return eintrag({
      id: `wingate-nikolaidis-male-${erw ? 'ab22' : alter}`,
      gruppe: erw ? 'wingate_fussball_erw' : 'wingate_fussball_jung', test: 'wingate_30s', kennzahl: 'avgPowerW', einheit: 'W', kohorte: 'athlete', sport: 'football',
      ...(erw ? { niveau: { stufen: ['competitive'], angabeQuelle: 'Dritte und vierte Liga' } } : {}),
      vorgaben: { brakeLoad: 75 },
      messverfahren: 'Wingate 30 s, Bremslast 0,075 × Körpergewicht; Start und Haltung nicht genannt', geraet: 'Monark 874', land: 'Griechenland',
      bereich: 'Fussballer aus Vereinen der Region Athen, Vorbereitungsphase 2009–2018',
      alter: { min: alter, max: erw ? 39 : alter, angabeQuelle: erw ? '«22–39 years old» (Zusammenfassung und Schluss), in den Tabellen «≥ 22»' : `${alter} Jahre` },
      geschlecht: 'male',
      statistik: perzentile('Perzentile P5–P95 der mittleren Leistung', P.map((p) => [p, beide(`Nikolaidis ${alter} P${p}`, e(p).wert, b(p).wert)])),
      n: beide(`Nikolaidis ${alter} n`, e(50).n, b(50).n), nBedeutung: 'Personen je Altersgruppe (Table 2)', qualitaet: 'C',
      punkt: 'welle2/werte/wingate_30s__monark75_fussball.csv; blindlesung/nikolaidis_wingate.csv',
      ...beleg({
        kurz: 'Nikolaidis et al.', band: 'Front Physiol 9:1619', jahr: 2018, doi: '10.3389/fphys.2018.01619', pmid: '30498457', pmcid: 'PMC6249309',
        titel: 'Normative Data of the Wingate Anaerobic Test in 1 Year Age Groups of Male Soccer Players',
      }),
      fund: { tabelle: 'Table 3', zeile: 'Mean power (W), P5–P95', spalte: erw ? '≥ 22' : `${alter}` },
    })
  })
}

/** Griffkraft stehend, Mittel der Bestwerte beider Hände, Irland (GenoFit 2021, Table 2), 18–79 Jahre. */
function griffStehend() {
  const erst = csv('welle2/werte/grip_strength__stehend_genofit')
  const blind = blindlesung('genofit_griffkraft')
  const P = [5, 10, 25, 50, 75, 90, 95]
  return ['m', 'w'].flatMap((g) => [[18, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 79]].map(([von, bis]) => {
    const e = (p) => erst({ geschlecht: g, alter_von: von, alter_bis: bis, statistik: `p${p}` })
    const b = (p) => blind({ geschlecht: g, alter_von: von, alter_bis: bis, statistik: `P${p}` })
    return eintrag({
      id: `griff-genofit-${SEX[g]}-${von}-${bis}`,
      gruppe: 'griff_stehend_irland', test: 'grip_strength', kennzahl: 'grip_mean_kg', einheit: 'kg', kohorte: 'population',
      vorgaben: { posture: 3 },
      messverfahren: 'Handkraft stehend, Arm gestreckt an der Seite, zwei Versuche je Hand; Mittel der Bestwerte beider Hände', geraet: 'Jamar digital', land: 'Irland',
      bereich: 'Teilnehmende der GenoFit-Studie, zwei Kliniken, 2017–2020; keine Zufallsauswahl',
      alter: { min: von, max: bis, angabeQuelle: `${von}–${bis} Jahre` }, geschlecht: SEX[g],
      statistik: perzentile('Perzentile P5–P95 je Altersklasse', P.map((p) => [p, beide(`GenoFit ${g} ${von} P${p}`, e(p).wert, b(p).wert)])),
      n: beide(`GenoFit ${g} ${von} n`, e(50).n, b(50).n), nBedeutung: 'Personen je Altersklasse und Geschlecht', qualitaet: 'C',
      punkt: 'welle2/werte/grip_strength__stehend_genofit.csv; blindlesung/genofit_griffkraft.csv',
      ...beleg({
        kurz: 'Pratt, De Vito, Narici, Segurado et al.', band: 'GeroScience 43:2533–2546', jahr: 2021, doi: '10.1007/s11357-021-00410-5', pmid: '34213693', pmcid: 'PMC8599604',
        titel: 'Grip strength performance from 9431 participants of the GenoFit study: normative data and associated factors',
      }),
      fund: { tabelle: 'Table 2', zeile: `${g === 'm' ? 'Men' : 'Women'}, ${von}–${bis}`, spalte: 'P5–P95 (kg)' },
    })
  }))
}

const QUELLEN = [
  kraftdreikampf, vo2maxLaufband, vo2maxFahrrad, yoyo, cmjMatte, cmjOptisch, sprungMomo, sprungHandball,
  klimmzug, sprungReichhoehe, liegestuetzGestreckt, liegestuetzKnie, lauf1000, rudern, squatJump, beepTest, medizinball, sprungFussball, crossfit, plank, wingate, griffStehend,
  sportstudierende, taekwondoTTest, jiuJitsu,
  bronco, shuttle55, klimmzugModifiziert, bankdruecken10, carry, sprung105, klimmzugZusatz, laktat, fvErgometer,
  plankBand, taaa, cooper, cooperAnteile, lauf24, shuttle5105,
  ...(SCHWIMMEN_FREIGEGEBEN ? [schwimmen] : []),
]

// --- Bewegung: Wertedateien aus docs/forschung/referenzdb/werte, blind nachgerechnet -------------

const BLIND_BEWEGUNG = 'bewegung'
/** Eigene Rechnung aus offenen Einzelwerten; die Quelle druckt diese Zahlen nicht. */
const EIGENE_RECHNUNG = { entstehung: 'empirisch', fundweise: 'eigene_auswertung', altersregel: 'messtag' }

/** Eine Gruppe der Wertedatei und dazu die blinde Rechnung derselben Zelle. */
function bewegung(datei, quelle) {
  const { gruppen } = JSON.parse(lies(`referenzdb/werte/${datei}.json`))
  const blind = blindlesung(BLIND_BEWEGUNG)
  return (test) => {
    const treffer = gruppen.filter((g) => g.test === test && g.geschlecht === 'm')
    sicher(treffer.length === 1 && treffer[0].n_art === 'personen' && !treffer[0].zurueck_grund, `${datei} ${test}: ${treffer.length} Gruppen`)
    const g = treffer[0]
    const zelle = (statistik) => blind({ quelle, test, geschlecht: 'm', statistik }).wert
    const wert = (statistik, erst) => beide(`${datei} ${test} ${statistik}`, erst, zelle(statistik))
    /** Selbst gerechnete Werte: die blinde Rechnung steht mit einer Stelle mehr da und darf nur im Runden abweichen. */
    const gerechnet = (statistik, erst, stellen) => {
      const [a, b] = [zahl(erst), zahl(zelle(statistik))]
      sicher(Math.abs(a - b) <= 0.5 * 10 ** -stellen + 0.0051, `${datei} ${test} ${statistik}: gerechnet ${a}, blind ${b}`)
      verglichen++
      return a
    }
    return { g, wert, gerechnet, n: wert('n', g.n) }
  }
}

/**
 * Sportstudierende der Universität Valencia (Martín-Ruiz & Ruiz-Sanchis 2026),
 * Männer von 18 bis 24 Jahren. Die Rumpfhaltezeit fehlt mit Absicht: ein
 * Abschnitt der Datei hat auffällig kurze Zeiten (EINBAU.md).
 */
function sportstudierende() {
  const lesung = bewegung('bw-sportstudierende-valencia', 'valencia')
  return [
    ['countermovement_jump', 'cmj_valencia', 'jumpHeightCm', 'cm', { methoden: ['contact_mat'], fassungen: ['1.0'], messverfahren: 'Counter Movement Jump auf der Kontaktmatte, zwei Versuche', geraet: 'Kontaktmatte' }],
    ['squat_jump', 'sj4_valencia', 'jumpHeightCm', 'cm', { methoden: ['contact_mat'], fassungen: ['1.0'], vorgaben: { holdSeconds: 4 }, messverfahren: 'Squat Jump aus 90° Hocke, 4 s gehalten, Hände an der Hüfte, zwei Versuche', geraet: 'Kontaktmatte' }],
  ].map(([test, gruppe, kennzahl, einheit, verfahren]) => {
    const { g, gerechnet, n } = lesung(test)
    return eintrag({
      id: `${gruppe.replace('_', '-')}-male-18-24`, gruppe, test, kennzahl, einheit, kohorte: 'population', ...verfahren,
      bereich: 'Sportstudierende einer Universität in Spanien, mindestens dreimal je Woche aktiv', land: 'Spanien',
      alter: { min: g.alter_von, max: g.alter_bis, angabeQuelle: 'Alter je Person in der Datei', annahme: 'Die Spanne 18 bis 24 hat die App gesetzt; 18-Jährige kommen in der Datei nicht vor.' },
      geschlecht: 'male',
      statistik: perzentile('Quartile, aus den Einzelwerten der Quelle gerechnet', [25, 50, 75].map((p) => [p, gerechnet(`P${p}`, g[`p${p}`], 1)])),
      n, nBedeutung: 'Personen mit gültigem Wert', qualitaet: 'C', herkunft: EIGENE_RECHNUNG,
      namensnennung: 'Martín-Ruiz, Ruiz-Sanchis (2026), Zenodo, https://doi.org/10.5281/zenodo.18190244, CC BY 4.0',
      punkt: 'referenzdb/werte/bw-sportstudierende-valencia.json; blindlesung/bewegung.csv',
      quelle: {
        titel: 'Martín-Ruiz, Ruiz-Sanchis: Physical fitness field-test dataset in sport sciences university students',
        seite: null, doi: '10.5281/zenodo.18190244', pmid: null, pmcid: null, url: 'https://doi.org/10.5281/zenodo.18190244', jahr: 2026,
      },
      fund: { tabelle: 'Einzelwerte der Datei', zeile: 'Männer, 18 bis 24 Jahre', spalte: test },
    })
  })
}

/** T-Test, regionale Taekwondo-Kämpfer im Iran (Taati et al. 2022, Zusatzdatei s004). */
function taekwondoTTest() {
  const { g, wert, n } = bewegung('bw-taekwondo-iran-ttest', 'taekwondo')('t_test_agility')
  const median = wert('median', g.orientierung.median)
  return [eintrag({
    id: 'ttest-taati-taekwondo-male', gruppe: 'ttest_taekwondo', test: 't_test_agility', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
    kohorte: 'athlete', sport: 'taekwondo', niveau: { stufen: ['advanced', 'competitive'], angabeQuelle: 'regional, mindestens drei Jahre Training, Rot- und Schwarzgurt' },
    methoden: ['hand_stopwatch'], fassungen: ['1.0'],
    messverfahren: 'T-Test 9,14 m und je 4,57 m, zuerst nach links, zwei Versuche, der schnellere', geraet: 'Handstoppuhr',
    bereich: 'Taekwondo, regionales Niveau', land: 'Iran',
    alter: { min: g.alter_von, max: g.alter_bis, angabeQuelle: 'Alter je Person in der Datei', annahme: null },
    geschlecht: 'male',
    statistik: { ...perzentile('Median, aus den Einzelwerten der Quelle gerechnet', [[50, median]]), medianKi95: g.orientierung.ki95 },
    n, nBedeutung: 'Personen', qualitaet: 'C', herkunft: EIGENE_RECHNUNG,
    namensnennung: 'Taati et al. (2022), PLoS One 17(3):e0264910, https://doi.org/10.1371/journal.pone.0264910, © The Author(s), CC BY 4.0',
    punkt: 'referenzdb/werte/bw-taekwondo-iran-ttest.json; blindlesung/bewegung.csv',
    quelle: {
      titel: 'Taati et al. (2022), PLoS One 17(3):e0264910', seite: null, doi: '10.1371/journal.pone.0264910', pmid: null, pmcid: null,
      url: 'https://doi.org/10.1371/journal.pone.0264910', jahr: 2022,
    },
    fund: { tabelle: 'Zusatzdatei s004, Blatt «Agility Test»', zeile: 'Regional, ab 18 Jahren', spalte: 'T_test' },
  })]
}

/** Mittelwert und Streuung zweier Teilgruppen als eine Gruppe, exakt aus n, Mittel und SD. */
function zusammen([a, b]) {
  const n = a.n + b.n
  const mittel = (a.n * a.mittel + b.n * b.mittel) / n
  const quadrate = [a, b].reduce((s, t) => s + (t.n - 1) * t.sd ** 2 + t.n * (t.mittel - mittel) ** 2, 0)
  return { mittel, sd: Math.sqrt(quadrate / (n - 1)) }
}

/**
 * Brasilianisches Jiu-Jitsu, Polen (Wąsacz et al. 2026): eine Stichprobe, vom
 * Zufall in zwei Trainingsgruppen geteilt. Werte vor dem Training, aus beiden
 * Gruppen zusammengerechnet. Griffkraft und Halten am Judogi fehlen: Haltung
 * und Abbruchregel der Quelle passen nicht zur App (EINBAU.md).
 */
function jiuJitsu() {
  const lesung = bewegung('bw-bjj-polen-2026-gesamt', 'bjj')
  return [
    ['standing_broad_jump', 'bjj_sprung', 'distanceM', 'm', { methoden: ['tape_measure'], fassungen: ['1.0'], messverfahren: 'Beidbeiniger Standweitsprung, zwei Versuche, bester' }],
    ['bench_press_1rm', 'bjj_bank', 'one_rm_kg', 'kg', { methoden: ['direct_1rm'], fassungen: ['1.0'], vorgaben: { reps: 1 }, messverfahren: 'Bankdrücken, direkt getestetes 1RM' }],
    ['judogi_chin_up_reps', 'bjj_judogi', 'reps', 'Wdh.', { messverfahren: 'Klimmzüge an der Judojacke bis zur grössten Beugung im Ellbogen, so viele wie möglich' }],
  ].map(([test, gruppe, kennzahl, einheit, verfahren]) => {
    const { g, wert, gerechnet, n } = lesung(test)
    // Gedruckt sind die Teilgruppen; sie müssen in beiden Lesungen gleich sein, zusammengerechnet wird hier.
    const teile = g.zusammengerechnet.map((t) => Object.fromEntries(['n', 'mittel', 'sd'].map((s) => [s, wert(`${s}_${t.gruppe.toLowerCase()}`, t[s])])))
    const gesamt = zusammen(teile)
    for (const s of ['mittel', 'sd']) sicher(Math.abs(gesamt[s] - gerechnet(s, g[s], 2)) <= 0.011, `${test} ${s}: ${gesamt[s]} statt ${g[s]}`)
    const eine = (w) => Number(w.toFixed(1))
    const um = (w) => (kennzahl === 'distanceM' ? inMeter(eine(w)) : eine(w))
    return eintrag({
      id: `${gruppe.replace('_', '-')}-male`, gruppe, test, kennzahl, einheit, kohorte: 'athlete', sport: 'bjj',
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Wettkämpfer, international, national oder lokale Meisterklasse, Blau- bis Schwarzgurt' },
      ...verfahren, bereich: 'Wettkämpfer aus zwei Vereinen', land: 'Polen',
      alter: { min: g.alter_von, max: g.alter_bis, angabeQuelle: '21–31 Jahre', annahme: null },
      geschlecht: 'male',
      statistik: mittelSd('Mittelwert und Standardabweichung, aus zwei gedruckten Teilgruppen zusammengerechnet', um(gesamt.mittel), um(gesamt.sd)),
      n, nBedeutung: 'Personen, beide Trainingsgruppen vor dem Training', qualitaet: 'C',
      namensnennung: 'Wąsacz et al. (2026), J Clin Med, https://doi.org/10.3390/jcm15135176, © the authors, CC BY 4.0',
      punkt: 'referenzdb/werte/bw-bjj-polen-2026-gesamt.json; blindlesung/bewegung.csv',
      quelle: {
        titel: 'Wąsacz et al. (2026): The Effect of the Experimental Training Program «Grappler Quest» on the Motor Fitness of Brazilian Jiu-Jitsu Athletes',
        seite: null, doi: '10.3390/jcm15135176', pmid: null, pmcid: null, url: 'https://doi.org/10.3390/jcm15135176', jahr: 2026,
      },
      fund: { tabelle: 'Table 5', zeile: 'I pre-test, EXP und CON', spalte: 'Mittelwert, SD' },
    })
  })
}

// --- Feste Messvarianten: Erstlesung welle2, blind gelesen in blindlesung/varianten.csv ------------

const variante = (test) => {
  const blind = blindlesung('varianten')
  return (geschlecht, schluessel, statistik) => blind({ test, geschlecht, schluessel, statistik })
}
/** Minuten und Sekunden der Quelle («5:35») als Sekunden. */
const minSek = (text) => {
  const [, m, s] = String(text).match(/^(\d+):([0-5]\d)$/) ?? sicher(false, `keine Zeit: «${text}»`)
  return Number(m) * 60 + Number(s)
}
const mittelUndSd = (ort, erst, blind, um = (x) => x, beschreibung = 'Mittelwert und Standardabweichung') =>
  mittelSd(beschreibung, ...['mittel', 'sd'].map((s) => um(beide(`${ort} ${s}`, erst(s), blind(s)))))

/**
 * Bronco-Test, Super Rugby (Weakley et al. 2026), nur das frei lizenzierte
 * Autorenmanuskript. Frauen nur in der dritten Reihe: die übrigen Gruppen sind
 * unter 30 Personen oder die Modellwerte verfehlen dort die Messwerte.
 */
function bronco() {
  const erst = csv('welle2/bronco_shuttle_1200m__weakley-perzentile')
  const blind = variante('bronco_shuttle_1200m')
  return [
    ['m', 'Front Row', 80, 1], ['m', '2nd Row', 36, 2], ['m', 'Back Row', 56, 3], ['m', 'Halves', 43, 4],
    ['m', 'Centre', 31, 5], ['m', 'Back 3', 57, 6], ['w', 'Back Row', 34, 3],
  ].map(([g, position, n, code]) => {
    const werte = [10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => {
      const e = erst({ geschlecht: g, n, kennzahl: `modell_p${p}` })
      sicher(e.population.includes(`Position ${position}`), `Bronco: n ${n} gehört nicht zu ${position}`)
      const b = blind(g, position, `p${p}`)
      return [100 - p, beide(`Bronco ${g} ${position} p${p}`, minSek(e.wert), minSek(b.wert))]
    }).reverse()
    return eintrag({
      id: `bronco-weakley-${SEX[g]}-${position.toLowerCase().replace(' ', '-')}`,
      gruppe: 'bronco_super_rugby', test: 'bronco_shuttle_1200m', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
      kohorte: 'athlete', sport: 'rugby', niveau: { stufen: ['elite'], angabeQuelle: 'Super Rugby, Profis' },
      vorgaben: { broncoForm: 1, rugbyPosition: code },
      messverfahren: '5 × 20-40-60 m Pendellauf ohne Pause auf Rasen, in Rugbyschuhen, Fuss bei jeder Wende auf der Linie',
      bereich: 'Spielerinnen und Spieler im Super Rugby, 2015 bis 2025, je Position',
      alter: { min: 18, max: 35, angabeQuelle: 'Mittel je Position 22 bis 25 Jahre, SD rund 4', annahme: 'Die Quelle nennt keine Grenzen; 18 bis 35 ist eine Annahme von KYDON.' },
      geschlecht: SEX[g],
      statistik: perzentile('Modellperzentile je Position; Perzentil als Leistungsrang, die schnellste Zeit steht oben', werte),
      n: beide(`Bronco ${g} ${position} n`, n, blind(g, position, 'p50').n), nBedeutung: 'Personen je Position; mehrere Messungen je Person im gemischten Modell',
      qualitaet: 'C', herkunft: { entstehung: 'modelliert', fundweise: 'publiziert', altersregel: 'messtag' },
      punkt: 'welle2/bronco_shuttle_1200m__weakley-perzentile.csv; blindlesung/varianten.csv',
      ...beleg({
        kurz: 'Weakley et al.', band: 'J Strength Cond Res, Autorenmanuskript (Manchester Metropolitan University)', jahr: 2026, doi: '10.1519/jsc.0000000000005381',
        titel: 'A 10-year Analysis of the Bronco Fitness Test in Male and Female Super Rugby Athletes',
      }),
      fund: { tabelle: g === 'm' ? 'Table 4' : 'Table 5', zeile: position, spalte: 'Percentile 10–90' },
    })
  })
}

/** 5×5-m-Pendel mit beiden Füssen über der Linie, Schulkinder in Québec (Allisse et al. 2025). */
function shuttle55() {
  const erst = csv('welle2/shuttle_5x5m__allisse')
  const blind = variante('shuttle_5x5m')
  return ['m', 'w'].flatMap((g) => [6, 7, 8, 9, 10, 11, 12].map((alter) => {
    const e = (kennzahl) => erst({ geschlecht: g, altersgruppe: `${alter} J.`, kennzahl })
    const b = (statistik) => blind(g, alter, statistik)
    return eintrag({
      id: `shuttle55-quebec-${SEX[g]}-${alter}`, gruppe: 'shuttle55_quebec', test: 'shuttle_5x5m', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
      kohorte: 'population', vorgaben: { lineRule: 3 }, messverfahren: 'In der Halle, 5 × 5 m, jede Linie mit beiden Füssen überqueren, zwei Versuche, der schnellere; auf 0,1 s',
      land: 'Kanada', bereich: 'Schulkinder in Québec, 2014 bis 2017', alter: { min: alter, max: alter, angabeQuelle: `${alter} Jahre` }, geschlecht: SEX[g],
      statistik: mittelUndSd(`5×5 m ${g} ${alter}`, (s) => e(s).wert, (s) => b(s).wert),
      n: beide(`5×5 m ${g} ${alter} n`, e('mittel').n, b('mittel').n), nBedeutung: 'Kinder je Lebensjahr', qualitaet: 'C',
      punkt: 'welle2/shuttle_5x5m__allisse.csv; blindlesung/varianten.csv',
      ...beleg({ kurz: 'Allisse et al.', band: 'Int J Environ Res Public Health 22:417', jahr: 2025, doi: '10.3390/ijerph22030417', pmid: '40238565', titel: 'The Relationship Between Obesity Status and Body Image Dissatisfaction on Gross Motor Skill Development and Cardiorespiratory Fitness in Children Aged 6–12 Years Old' }),
      fund: { tabelle: 'Table S1', zeile: `${alter} Jahre`, spalte: `${g === 'm' ? 'Boys' : 'Girls'}, Mean, SD` },
    })
  }))
}

/** Modifizierter Klimmzug, USA 2012 (NCHS Data Brief 139). Die Quelle nennt den Standardfehler, keine Streuung. */
function klimmzugModifiziert() {
  const erst = csv('welle2/inverted_row_max_reps__nnyfs-mittel')
  const blind = variante('inverted_row_max_reps')
  return ['m', 'w'].flatMap((g) => [[6, 11], [12, 15]].map(([von, bis]) => {
    const e = erst({ geschlecht: g, altersgruppe: `${von}-${bis}`, kennzahl: 'mittel' })
    const b = blind(g, `${von}-${bis}`, 'mittel')
    return eintrag({
      id: `klimmzugband-nnyfs-${SEX[g]}-${von}-${bis}`, gruppe: 'klimmzugband_usa', test: 'inverted_row_max_reps', kennzahl: 'reps', einheit: 'Wdh.', kohorte: 'population',
      vorgaben: { rowForm: 2 }, messverfahren: 'Modifizierter Klimmzug: Rückenlage unter der Stange, Obergriff, Körper gestreckt, Fersen am Boden, Brust bis zum Band 20 cm unter der Stange',
      land: 'USA', bereich: 'Landesweite Erhebung 2012', alter: { min: von, max: bis, angabeQuelle: `${von}–${bis} Jahre` }, geschlecht: SEX[g],
      statistik: mittelSd('Mittelwert; die Quelle nennt dazu nur den Standardfehler', beide(`NNYFS ${g} ${von}`, e.wert, b.wert), null),
      n: beide(`NNYFS ${g} ${von} n`, e.n, b.n), nBedeutung: 'Kinder und Jugendliche je Altersgruppe', qualitaet: 'C',
      nutzung: { art: 'gemeinfrei', lizenz: 'gemeinfrei (US-Bundesbehörde)' },
      namensnennung: 'National Center for Health Statistics (2013), NCHS Data Brief 139, https://www.cdc.gov/nchs/data/databriefs/db139.pdf, gemeinfrei',
      punkt: 'welle2/inverted_row_max_reps__nnyfs-mittel.csv; blindlesung/varianten.csv',
      quelle: { titel: 'NCHS Data Brief 139: Measures of Muscular Strength in U.S. Children and Adolescents, 2012', seite: null, doi: null, pmid: null, pmcid: null, url: 'https://www.cdc.gov/nchs/data/databriefs/db139.pdf', jahr: 2013 },
      fund: { tabelle: 'Data table for Figure 3', zeile: `${von}–${bis} Jahre`, spalte: g === 'm' ? 'Boys, Mean' : 'Girls, Mean' },
    })
  }))
}

/**
 * 10RM Bankdrücken und sitzendes Frontdrücken, Studenten in den USA (Piper et al. 2021), je Klasse des Körpergewichts.
 * Pfund exakt umgerechnet. Die erste Gruppe gehört zum freien Ablauf der App und bleibt ohne Vergleich.
 */
const PIPER = [
  { kennung: 'bank10rm-piper', gruppe: 'bank10rm_studenten', pressExercise: 1, datei: 'bankdruecken', schluessel: 'strength_10rm', messverfahren: 'Bankdrücken mit der Langhantel, höchste Last für zehn saubere Wiederholungen', tabelle: 'Table 7', zeile: 'Bench Press Pre-Training', personen: [50, 101, 186, 301, 176, 144, 63, 44] },
  { kennung: 'bank10rm-gefuehrt', gruppe: 'bank10rm_gefuehrt', pressExercise: 3, datei: 'bankdruecken', schluessel: 'strength_10rm', messverfahren: 'Bankdrücken mit der Langhantel, in fünf bis acht Sätzen mit etwa 3 min Pause an die höchste Last für zehn saubere Wiederholungen herangetastet', tabelle: 'Table 7', zeile: 'Bench Press Pre-Training', personen: [50, 101, 186, 301, 176, 144, 63, null] },
  { kennung: 'front10rm-gefuehrt', gruppe: 'front10rm_gefuehrt', pressExercise: 4, datei: 'frontdruecken_sitzend', schluessel: 'strength_10rm_front', messverfahren: 'Sitzendes Frontdrücken mit der Langhantel, Lehne 75°, Stange bis direkt unter das Kinn, herangetastet wie beim Bankdrücken', tabelle: 'Table 9', zeile: 'Seated Front Press Pre-Training', personen: [null, 99, 184, 294, 171, 144, 63, null] },
]
function bankdruecken10() {
  return PIPER.flatMap(piper)
}
function piper({ kennung, gruppe, pressExercise, datei, schluessel, messverfahren, tabelle, zeile, personen }) {
  const erst = csv(`welle2/strength_10rm__piper_m_${datei}`)
  const blind = variante(schluessel)
  const kg = (lb) => Number((lb * 0.45359237).toFixed(1))
  return [[null, 135, '<=135 lb'], [135, 150], [150, 165], [165, 190], [190, 210], [210, 240], [240, 270], [270, null, '>270 lb']]
    .flatMap(([ueber, bis, name = `${ueber}<-${bis} lb`], i) => {
      const n = personen[i]
      // Neue Gruppen nur ab 50 Personen (Festlegung der Koordination, 23.12.2026).
      if (n == null) return []
      return [eintrag({
        id: `${kennung}-male-${bis == null ? `ab${ueber}` : `bis${bis}`}lb`, gruppe, test: 'strength_10rm', kennzahl: 'press10RmKg', einheit: 'kg', kohorte: 'population',
        vorgaben: { pressExercise }, messverfahren, geraet: 'Langhantel 20 kg (45 lb)',
        land: 'USA', bereich: 'Studenten zu Beginn eines Kraftkurses an einer Hochschule',
        koerpergewicht: { ueber: ueber == null ? 0 : kg(ueber), bis: bis == null ? null : kg(bis) },
        alter: { min: 18, max: 25, angabeQuelle: '18–25 Jahre' }, geschlecht: 'male',
        statistik: perzentile('Perzentile je Klasse des Körpergewichts, Pfund in Kilogramm umgerechnet',
          [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95].map((p) => [p, kg(beide(`10RM ${kennung} ${name} p${p}`, erst({ n, kennzahl: `p${p}` }).wert, blind('m', name, `p${p}`).wert))])),
        n: beide(`10RM ${kennung} ${name} n`, n, blind('m', name, 'p50').n), nBedeutung: 'Personen je Klasse des Körpergewichts', qualitaet: 'C',
        punkt: `welle2/strength_10rm__piper_m_${datei}.csv; blindlesung/varianten.csv`,
        ...beleg({ kurz: 'Piper et al.', band: 'Int J Strength Cond 1(1)', jahr: 2021, doi: '10.47206/ijsc.v1i1.40', titel: 'Establishing Normative Data for 10RM Strength Scores in College-Aged Males' }),
        fund: { tabelle, zeile, spalte: name },
      })]
    })
}

/** Farmers Carry, 2 × 18 kg über 4 × 22,86 m, Feuerwehr-Anwärter (Lockie et al. 2022). */
function carry() {
  const erst = csv('welle2/farmers_carry__lockie-tab1')
  const blind = variante('farmers_carry')
  return ['m', 'w'].map((g) => eintrag({
    id: `carry-lockie-${SEX[g]}`, gruppe: 'carry_feuerwehr', test: 'farmers_carry', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
    kohorte: 'athlete', sport: 'firefighter', vorgaben: { carryForm: 1 },
    messverfahren: 'Zwei Kettlebells zu je 18 kg vom Boden aufnehmen und 4 × 22,86 m tragen, gehen oder laufen, Absetzen erlaubt; Handzeit', land: 'USA',
    bereich: 'Anwärterinnen und Anwärter in der Feuerwehrausbildung, Kalifornien 2020',
    alter: { min: 18, max: 40, angabeQuelle: 'über 18 Jahre', annahme: 'Die Quelle nennt keine obere Grenze; 40 ist eine Annahme von KYDON.' }, geschlecht: SEX[g],
    statistik: mittelUndSd(`Carry ${g}`, (s) => erst({ geschlecht: g, kennzahl: s }).wert, (s) => blind(g, 'anwaerter', s).wert),
    n: beide(`Carry ${g} n`, erst({ geschlecht: g, kennzahl: 'mittel' }).n, blind(g, 'anwaerter', 'mittel').n),
    nBedeutung: g === 'm' ? 'Personen laut Tabellenkopf; nach eigener Nachrechnung haben 269 einen Wert' : 'Personen laut Tabellenkopf', qualitaet: 'C',
    punkt: 'welle2/farmers_carry__lockie-tab1.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Lockie et al.', band: 'Int J Environ Res Public Health 19:13918', jahr: 2022, doi: '10.3390/ijerph192113918', pmid: '36360795', titel: 'Justified Concerns? An Exploration of the Leg Tuck in a Tactical Population' }),
    fund: { tabelle: 'Table 1', zeile: 'Farmer’s Carry (s)', spalte: `${g === 'm' ? 'Males' : 'Females'}, Mean ± SD` },
  }))
}

/** 10/5-Sprungtest, Freizeitaktive: reaktiver Kraftindex aus den fünf besten von zehn Sprüngen. */
function sprung105() {
  const erst = csv('welle2/werte/multiple_jump_test__rjt105_freizeit')
  const blind = variante('multiple_jump_test')
  // Die erste Gruppe gehört zu einem einzelnen Durchgang und bleibt ohne Vergleich; die zweite verlangt den Ablauf der Quelle.
  return [['sprung105-freizeit', 'sprung105_freizeit', 2], ['sprung105-drei', 'sprung105_drei_durchgaenge', 3]].flatMap(([kennung, gruppe, jumpForm]) => ['m', 'w'].map((g) => {
    const e = (s) => erst({ geschlecht: g, kennzahl: 'rsi_best5', statistik: s === 'mittel' ? 'mean' : s })
    return eintrag({
      id: `${kennung}-${SEX[g]}`, gruppe, test: 'multiple_jump_test', kennzahl: 'rsi', einheit: 'm/s', kohorte: 'population',
      methoden: ['optical_system'], vorgaben: { jumpForm }, messverfahren: 'Ein Sprung zum Start, dann zehn Sprünge ohne Pause, Hände an der Hüfte; Mittel der fünf Sprünge mit dem höchsten Index aus Sprunghöhe und Kontaktzeit',
      geraet: 'Optisches Kontaktgitter', bereich: 'Freizeitaktive, mehr als vier Stunden Training je Woche',
      alter: { min: 18, max: 60, angabeQuelle: 'ab 18 Jahren, im Mittel 37 Jahre, SD 8 bis 11', annahme: 'Die Quelle nennt keine obere Grenze; 60 ist eine Annahme von KYDON.' }, geschlecht: SEX[g],
      statistik: mittelUndSd(`10/5 ${g}`, (s) => e(s).wert, (s) => blind(g, 'rsi', s).wert),
      n: beide(`10/5 ${g} n`, e('mittel').n, blind(g, 'rsi', 'mittel').n), nBedeutung: 'Personen', qualitaet: 'C',
      punkt: 'welle2/werte/multiple_jump_test__rjt105_freizeit.csv; blindlesung/varianten.csv',
      ...beleg({ kurz: 'Ruza et al.', band: 'Sports 14:482', jahr: 2026, doi: '10.3390/sports14110482', pmid: '43083349', titel: 'Sex Differences in Lower-Limb Strength Qualities Among Recreationally Active Adults: Implications for Neuromuscular Profiling' }),
      fund: { tabelle: 'Abschnitt 3.3', zeile: 'RSI', spalte: `${g === 'm' ? 'Men' : 'Women'}, Mean ± SD` },
    })
  }))
}

/** Klimmzug mit Zusatzgewicht, direktes 1RM, Spezialeinheit der Polizei (Talaber et al. 2022), nur Zeitpunkt 1. */
function klimmzugZusatz() {
  const erst = csv('welle2/weighted_pull_up_1rm__polizei-tp1')
  const blind = variante('weighted_pull_up_1rm')
  return [['total_load_kg', 'kg', 'gesamt', 'Absolute'], ['total_load_bw', 'kg/kg', 'relativ', 'Relative']].map(([kennzahl, einheit, schluessel, zeile]) => eintrag({
    id: `klimmzug1rm-polizei-male-${schluessel}`, gruppe: 'klimmzug1rm_polizei', test: 'weighted_pull_up_1rm', kennzahl, einheit, kohorte: 'athlete', sport: 'special_forces',
    vorgaben: { pullGrip: 1, reps: 1 }, messverfahren: 'Klimmzug mit Gewichtsgürtel, Obergriff weiter als schulterbreit, direktes 1RM; Körpergewicht plus Zusatzgewicht', land: 'Australien',
    bereich: 'Eine Spezialeinheit der Polizei', alter: { min: 21, max: 50, angabeQuelle: 'nicht genannt', annahme: 'Die Quelle nennt kein Alter; 21 bis 50 ist eine Annahme von KYDON.' }, geschlecht: 'male',
    statistik: mittelUndSd(`Klimmzug 1RM ${schluessel}`, (s) => erst({ kennzahl: `${s}_${kennzahl}` }).wert, (s) => blind('m', schluessel, s).wert),
    n: beide(`Klimmzug 1RM ${schluessel} n`, erst({ kennzahl: `mittel_${kennzahl}` }).n, blind('m', schluessel, 'mittel').n), nBedeutung: 'Personen, erster Messzeitpunkt', qualitaet: 'C',
    punkt: 'welle2/weighted_pull_up_1rm__polizei-tp1.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Talaber et al.', band: 'BMC Sports Sci Med Rehabil 14:111', jahr: 2022, pmid: '35718792', doi: '10.1186/s13102-022-00502-5', titel: 'Profiling the absolute and relative strength of a special operations police unit' }),
    fund: { tabelle: 'Table 2', zeile: `Pull Up ${zeile}`, spalte: 'TP 1' },
  }))
}

/** Laktatstufentest auf dem Laufband: feste Schwelle 4 mmol/l (Schwesig et al. 2019) und modifiziertes Dmax (Ji et al. 2022). */
function laktat() {
  const blind = variante('lactate_step_test')
  const schwesig = csv('welle2/lactate_step_test__schwesig-4mmol')
  const ji = csv('welle2/lactate_step_test__ji-moddmax')
  const inKmh = (ms) => Number((ms * 3.6).toFixed(1))
  const gemeinsam = { test: 'lactate_step_test', kennzahl: 'thresholdSpeed', einheit: 'km/h', kohorte: 'athlete', qualitaet: 'C', geraet: 'Laufband', land: 'Deutschland' }
  const profi = (kennzahl) => schwesig({ population: 'Fußballer 3./4. Liga, alle Positionen', kennzahl })
  return [
    eintrag({
      ...gemeinsam, id: 'laktat4-schwesig-male', gruppe: 'laktat4_fussball', sport: 'football', vorgaben: { lactateForm: 1 },
      niveau: { stufen: ['competitive'], angabeQuelle: 'Dritte und vierte Liga' }, messverfahren: 'Laufband 0 %, ab 7,2 km/h, +1,8 km/h je 3 min, 45 s Pause; Geschwindigkeit bei 4 mmol/l',
      bereich: 'Berufsfussballer', alter: { min: 18, max: 35, angabeQuelle: 'über 18,0 Jahre, 24,7 ± 4,4', annahme: 'Die Quelle nennt keine obere Grenze; 35 ist eine Annahme von KYDON.' }, geschlecht: 'male',
      statistik: perzentile('Perzentile über alle Positionen', [10, 25, 50, 75, 90].map((p) => [p, beide(`Laktat 4 p${p}`, profi(`p${p}_v4mmol`).wert, blind('m', 'gesamt', `p${p}`).wert)])),
      n: beide('Laktat 4 n', profi('p50_v4mmol').n, blind('m', 'gesamt', 'p50').n), nBedeutung: 'Personen; mehrere Tests je Person zusammengefasst',
      punkt: 'welle2/lactate_step_test__schwesig-4mmol.csv; blindlesung/varianten.csv',
      ...beleg({ kurz: 'Schwesig et al.', band: 'Front Physiol 10:886', jahr: 2019, doi: '10.3389/fphys.2019.00886', pmid: '31338041', titel: 'Differences in Player Position Running Velocity at Lactate Thresholds Among Male Professional German Soccer Players' }),
      fund: { tabelle: 'Table 2', zeile: 'v4', spalte: 'Total, P10–P90' },
    }),
    ...['m', 'w'].map((g) => eintrag({
      ...gemeinsam, id: `laktat-dmax-ji-${SEX[g]}`, gruppe: 'laktat_dmax_kader', vorgaben: { lactateForm: 2 },
      niveau: { stufen: ['competitive', 'elite'], angabeQuelle: 'Kaderathletinnen und Kaderathleten, regional bis national' }, messverfahren: 'Laufband 1 %, ab 2,4 m/s, +0,4 m/s je 5 min, 30 s Pause; Schwelle nach modifiziertem Dmax, erster Punkt bei Steigung 1,00 der Kurve; nur ausbelastete Tests, 100 von 248',
      bereich: 'Nachwuchskader verschiedener Sportarten', alter: { min: 13, max: 18, angabeQuelle: '15,8 ± 1,4 und 15,2 ± 1,1 Jahre, unter 19', annahme: 'Die Quelle nennt keine untere Grenze; 13 ist eine Annahme von KYDON.' }, geschlecht: SEX[g],
      statistik: mittelUndSd(`Laktat Dmax ${g}`, (s) => ji({ geschlecht: g, kennzahl: `${s}_vlt2` }).wert, (s) => blind(g, 'Nachwuchskader vLT2 (mod. Dmax)', s).wert, inKmh, 'Mittelwert und Standardabweichung, m/s in km/h umgerechnet'),
      n: beide(`Laktat Dmax ${g} n`, ji({ geschlecht: g, kennzahl: 'mittel_vlt2' }).n, blind(g, 'Nachwuchskader vLT2 (mod. Dmax)', 'mittel').n), nBedeutung: 'Personen',
      punkt: 'welle2/lactate_step_test__ji-moddmax.csv; blindlesung/varianten.csv',
      ...beleg({ kurz: 'Ji et al.', band: 'Eur J Appl Physiol 123:573', jahr: 2022, doi: '10.1007/s00421-022-05084-1', pmid: '36411398', titel: 'Modeling lactate threshold in young squad athletes: influence of sex, maximal oxygen uptake, and cost of running' }),
      fund: { tabelle: 'Table 1', zeile: 'vLT2 (m/s)', spalte: `${g === 'm' ? 'Male' : 'Female'}, Mean ± SD` },
    })),
  ]
}

/** Kraft-Geschwindigkeits-Test auf dem Reibungsergometer (Nikolaidis et al. 2018 und 2021): nur die Leistung, kein F0. */
function fvErgometer() {
  const blind = variante('fv_profile_ergometer')
  return [
    ['m', 'fussball', 'football', 'Fussball regional gesamt Pmax', 18, 35, '22,6 ± 3,9 Jahre', { stufen: ['competitive'], angabeQuelle: 'Dritte bis fünfte Liga' }, 'Fussballer regionaler Vereine',
      { kurz: 'Nikolaidis & Knechtle', band: 'Front Psychol 12:729247', jahr: 2021, doi: '10.3389/fpsyg.2021.729247', pmid: '34912266', titel: 'Development and Validation of Prediction Formula of Wingate Test Peak Power From Force–Velocity Test in Male Soccer Players' }, 'Table 1'],
    ['w', 'marathon', 'marathon', 'Freizeit-Marathonläuferinnen Pmax', 22, 58, '40,0 ± 8,9 Jahre', { stufen: ['recreational', 'trained'], angabeQuelle: 'Freizeitläuferinnen' }, 'Freizeit-Marathonläuferinnen',
      { kurz: 'Nikolaidis et al.', band: 'Front Physiol 9:1563', jahr: 2018, doi: '10.3389/fphys.2018.01563', pmid: '30450057', titel: 'Force-Velocity Characteristics, Muscle Strength, and Flexibility in Female Recreational Marathon Runners' }, 'Results'],
  ].map(([g, datei, sport, schluessel, von, bis, angabeQuelle, niveau, bereich, quelle, tabelle]) => {
    const erst = csv(`welle2/fv_profile_ergometer__nikolaidis-${datei}`)
    return eintrag({
      id: `fv-ergometer-${datei}-${SEX[g]}`, gruppe: `fv_ergometer_${datei}`, test: 'fv_profile_ergometer', kennzahl: 'pmaxW', einheit: 'W', kohorte: 'athlete', sport, niveau,
      vorgaben: { fvForm: 1 }, messverfahren: 'Vier Sprints zu 7 s gegen 2, 3, 4 und 5 kg mit 5 min Pause, Gerade aus Bremslast und Drehzahl; höchste Leistung aus dem Modell', geraet: 'Monark 874, Reibungsergometer', erfassung: 'geschaetzt',
      bereich, alter: { min: von, max: bis, angabeQuelle, annahme: `Die Quelle nennt keine Grenzen; ${von} bis ${bis} ist eine Annahme von KYDON.` }, geschlecht: SEX[g],
      statistik: mittelUndSd(`F-v ${datei}`, (s) => erst({ kennzahl: `${s}_pmax` }).wert, (s) => blind(g, schluessel, s).wert),
      n: beide(`F-v ${datei} n`, erst({ kennzahl: 'mittel_pmax' }).n, blind(g, schluessel, 'mittel').n), nBedeutung: 'Personen', qualitaet: 'C',
      punkt: `welle2/fv_profile_ergometer__nikolaidis-${datei}.csv; blindlesung/varianten.csv`,
      ...beleg(quelle), fund: { tabelle, zeile: 'Pmax (W)', spalte: 'Mean ± SD' },
    })
  })
}

/** Zusatzvarianten und Cooper-Test: Erstlesung aus welle2/zusatzvarianten.csv, zweite Lesung in blindlesung/varianten.csv. */
const zusatz = () => csv('welle2/zusatzvarianten')

/** Unterarmstütz mit Band und einer Verwarnung, Erwachsene. Nur die gedruckte Gesamtzeile der Wiederholungssitzung. */
function plankBand() {
  const erst = (statistik) => zusatz()({ test: 'plank_hold', statistik })
  const blind = variante('plank_hold_band')
  return [eintrag({
    id: 'plank-band-erwachsene', gruppe: 'plank_band', test: 'plank_hold', kennzahl: 'durationSeconds', einheit: 's', kohorte: 'population',
    vorgaben: { stopRule: 3 }, messverfahren: 'Unterarmstütz, Band 3 cm unter den Beckenkämmen, Verwarnung beim ersten Kontakt, Ende beim zweiten', geraet: 'Elastisches Band, Stoppuhr',
    bereich: 'Erwachsene, Männer und Frauen zusammen', alter: { min: 18, max: 62, angabeQuelle: '18–62 Jahre, im Mittel 28' }, geschlecht: 'all',
    statistik: mittelUndSd('Unterarmstütz Band', (s) => erst(s).wert, (s) => blind('alle', 'wiederholung', s).wert),
    n: beide('Unterarmstütz Band n', erst('mittel').n, blind('alle', 'wiederholung', 'mittel').n), nBedeutung: 'Personen mit beiden Sitzungen', qualitaet: 'C',
    punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Rodríguez-Perea et al.', band: 'Appl Sci 15(5):2722', jahr: 2025, doi: '10.3390/app15052722', titel: 'Criterion-Related Validity and Reliability of the Front Plank Test in Adults: The ADULT-FIT Project' }),
    fund: { tabelle: 'Table 3', zeile: 'Total', spalte: 'Retest (s)' },
  })]
}

/** TAAA-Test, Tritte je 20-s-Intervall; aus den sechs Einzelspalten gerechnet, nur Personen ab 18 (die gedruckte Gruppe enthält 17-Jährige). */
function taaa() {
  const erst = (statistik) => zusatz()({ test: 'taaa_test', statistik })
  const blind = (statistik) => variante('taaa_test')('m', 'mittel_je_intervall', statistik)
  const wert = (s) => {
    const [a, b] = [zahl(erst(s).wert), zahl(blind(s).wert)]
    sicher(Number(b.toFixed(2)) === a, `TAAA ${s}: ${a} gegen ${b}`)
    verglichen++
    return a
  }
  return [eintrag({
    id: 'taaa-taati-taekwondo-male', gruppe: 'taaa_taekwondo', test: 'taaa_test', kennzahl: 'taaa_kicks_mean', einheit: 'Kicks', kohorte: 'athlete',
    sport: 'taekwondo', niveau: { stufen: ['advanced', 'competitive'], angabeQuelle: 'mindestens drei Jahre Training, Rot- und Schwarzgurt' }, fassungen: ['1.1'],
    messverfahren: 'Sechsmal 20 s mit 10 s Pause, 4 m zwischen den Linien; gültige Halbkreistritte je Intervall, Mittel der sechs Intervalle', bereich: 'Taekwondo', land: 'Iran',
    alter: { min: 18, max: 35, angabeQuelle: 'Alter je Person in der Datei' }, geschlecht: 'male',
    statistik: mittelSd('Mittelwert und Standardabweichung, aus den Einzelwerten der Quelle gerechnet', wert('mittel'), wert('sd')),
    n: beide('TAAA n', erst('mittel').n, blind('mittel').n), nBedeutung: 'Personen ab 18 Jahren', qualitaet: 'C', herkunft: EIGENE_RECHNUNG,
    punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Taati et al.', band: 'PLoS One 17(3):e0264910', jahr: 2022, doi: '10.1371/journal.pone.0264910', titel: 'PLoS One 17(3):e0264910' }),
    fund: { tabelle: 'Zusatzdatei s003', zeile: 'ab 18 Jahren', spalte: 'Kick1 bis Kick6' },
  })]
}

/** Cooper-Test: Erwachsene in Korea (auf der Bahn gemessene Strecke, nicht die der Uhr) und Wehrdienstleistende in Finnland. */
function cooper() {
  const erst = (geschlecht, schluessel, statistik) => zusatz()({ test: 'cooper_12min', geschlecht, schluessel, statistik })
  const blind = variante('cooper_12min')
  const gemeinsam = { test: 'cooper_12min', kennzahl: 'distanceM', einheit: 'm', kohorte: 'population', qualitaet: 'C', punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv' }
  return [
    ...['m', 'w'].map((g) => eintrag({
      ...gemeinsam, id: `cooper-korea-${SEX[g]}`, gruppe: 'cooper_korea',
      messverfahren: 'Zwölf Minuten auf der 400-m-Bahn nach 10 min Einlaufen', geraet: 'Marken alle 25 m und Messrad', land: 'Südkorea', bereich: 'Gesunde Erwachsene',
      alter: { min: 23, max: 54, angabeQuelle: '23–54 Jahre, im Mittel 35' }, geschlecht: SEX[g],
      statistik: mittelUndSd(`Cooper Korea ${g}`, (s) => erst(g, 'korea', s).wert, (s) => blind(g, 'korea', s).wert),
      n: beide(`Cooper Korea ${g} n`, erst(g, 'korea', 'mittel').n, blind(g, 'korea', 'mittel').n), nBedeutung: 'Personen',
      ...beleg({ kurz: 'Lee et al.', band: 'Healthcare 13(7):722, Berichtigung 13(10):1100', jahr: 2025, doi: '10.3390/healthcare13070722', titel: 'Smartwatch-Derived VO2max Prediction Model for Korean Adults: Utilizing Heart Rate and GPS Data from the 12-Minute Cooper Test' }),
      fund: { tabelle: 'Table 2', zeile: 'Traditional Cooper test, Distance (m)', spalte: g === 'm' ? 'Men' : 'Women' },
    })),
    eintrag({
      ...gemeinsam, id: 'cooper-finnland-male', gruppe: 'cooper_finnland',
      messverfahren: 'Zwölf-Minuten-Lauf in den ersten drei Wochen des Wehrdienstes', land: 'Finnland', bereich: 'Männer des Jahrgangs 1981 im Wehrdienst',
      alter: { min: 18, max: 24, angabeQuelle: '17,5 bis 24,8 Jahre, im Mittel 19,5' }, geschlecht: 'male',
      statistik: { ...mittelSd('Median der Gruppe', null, null), median: beide('Cooper Finnland Median', erst('m', 'finnland', 'median').wert, blind('m', 'finnland', 'median').wert) },
      n: beide('Cooper Finnland n', erst('m', 'finnland', 'median').n, blind('m', 'finnland', 'median').n), nBedeutung: 'Personen; Strecken unter 1200 m schliesst die Quelle aus',
      ...beleg({ kurz: 'Nikolakaros et al.', band: 'Front Public Health 5:206', jahr: 2017, doi: '10.3389/fpubh.2017.00206', titel: 'Obesity, Underweight, and Smoking Are Associated with Worse Cardiorespiratory Fitness in Finnish Healthy Young Men: A Population-Based Study' }),
      fund: { tabelle: 'Table 1', zeile: '12MR score', spalte: 'Median' },
    }),
  ]
}

/** Cooper-Test Finnland 2011: gezählte Anteile unter 2200, 2800 und über 3099 m; die Wertungen der Quelle werden nicht übernommen. */
function cooperAnteile() {
  const erst = (schluessel) => zusatz()({ test: 'cooper_12min', geschlecht: 'm', schluessel, statistik: 'anzahl' })
  const blind = variante('cooper_12min')
  const klassen = ['unter 2200', '2200-2799', '2800-3099', 'ueber 3099'].map((k) => beide(`Cooper 2011 ${k}`, erst(k).wert, blind('m', k, 'anzahl').wert))
  const n = klassen.reduce((a, b) => a + b, 0)
  sicher(n === 10808, `Cooper 2011: Summe ${n}`)
  // Anteil unterhalb der Grenze, auf ganze Prozent gerundet: 20,6 / 80,5 / 97,0.
  const bis = (i) => Math.round((klassen.slice(0, i).reduce((a, b) => a + b, 0) / n) * 100)
  return [eintrag({
    id: 'cooper-finnland-2011-male', gruppe: 'cooper_finnland_anteile', test: 'cooper_12min', kennzahl: 'distanceM', einheit: 'm', kohorte: 'population', qualitaet: 'C',
    messverfahren: 'Zwölf-Minuten-Lauf zu Beginn des Wehrdienstes', land: 'Finnland', bereich: 'Männer im Wehrdienst, Januar und Juli 2011',
    alter: { min: 18, max: 21, angabeQuelle: 'Jahrgänge 1990 bis 1992, im Mittel 19,6 Jahre', abgeleitet: 'Aus den Jahrgängen und dem Messjahr 2011: möglich sind nur 18 bis 21 vollendete Jahre.' }, geschlecht: 'male',
    statistik: perzentile('Gezählte Anteile unterhalb der drei Grenzen der Quelle, auf ganze Prozent gerundet', [[bis(1), 2200], [bis(2), 2800], [bis(3), 3100]]),
    n, nBedeutung: 'Personen mit Laufergebnis', herkunft: EIGENE_RECHNUNG,
    punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Huttunen et al.', band: 'Odontology 111:192–200', jahr: 2023, doi: '10.1007/s10266-022-00717-5', titel: 'The association between dental caries and physical activity, physical fitness, and background factors among Finnish male conscripts' }),
    fund: { tabelle: 'Table 3', zeile: 'Total (n)', spalte: 'Cooper' },
  })]
}

/** 2,4 km Singapur: gezählte Grenzen der Fünftel. Rang als Leistung: das schnellste Fünftel endet bei P80. */
function lauf24() {
  const erst = (schluessel) => zusatz()({ test: 'run_1_5_mile', geschlecht: 'm', schluessel, statistik: 'obergrenze' })
  const blind = variante('run_1_5_mile')
  const stufen = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'].map((q) => {
    const [e, b] = [erst(q), blind('m', q, 'obergrenze')]
    return { grenze: beide(`2,4 km ${q}`, e.wert, b.wert), n: beide(`2,4 km ${q} n`, e.n, b.n) }
  })
  const n = stufen.reduce((a, x) => a + x.n, 0)
  sicher(n === 212631, `2,4 km: Summe ${n}`)
  return [eintrag({
    id: 'lauf24-singapur-male', gruppe: 'lauf24_singapur', test: 'run_1_5_mile', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better', kohorte: 'population', qualitaet: 'C',
    vorgaben: { runDistance: 2 }, messverfahren: '2,4 km als sechs Runden auf der 400-m-Bahn, so schnell wie möglich', land: 'Singapur', bereich: 'Männliche Wehrpflichtige, 1998 bis 2015',
    alter: { min: 18, max: 24, angabeQuelle: 'beim Lauf im Mittel 20,7 Jahre, SD 1,8', annahme: 'Die Quelle nennt für den Lauf keine Altersgrenzen; 18 bis 24 ist eine Annahme von KYDON.' }, geschlecht: 'male',
    statistik: perzentile('Gezählte Grenzen der Fünftel; Perzentil als Leistungsrang, die schnellste Zeit steht oben', [3, 2, 1, 0].map((i) => [80 - i * 20, stufen[i].grenze])),
    n, nBedeutung: 'Personen, je der erste gespeicherte Lauf',
    punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Gorny et al.', band: 'Front Public Health 11:1076065', jahr: 2023, doi: '10.3389/fpubh.2023.1076065', titel: 'Cardiorespiratory fitness, body mass index, cardiovascular disease, and mortality in young men: A cohort study' }),
    fund: { tabelle: 'Table 1', zeile: 'Run-time in s, Range', spalte: 'Q1–Q5' },
  })]
}

/** 5-10-5, Volleyballerinnen eines Vereins (Lazić et al. 2021): nur Mittel und Streuung, Durchgang ohne Knieschoner. */
function shuttle5105() {
  const erst = (statistik) => zusatz()({ test: 'shuttle_5_10_5', statistik })
  const blind = (statistik) => variante('shuttle_5_10_5')('w', 'ohne_knieschoner', statistik)
  return [eintrag({
    id: 'shuttle5105-volleyball-female', gruppe: 'shuttle5105_volleyball', test: 'shuttle_5_10_5', kennzahl: 'durationSeconds', einheit: 's', richtung: 'lower_is_better',
    kohorte: 'athlete', sport: 'volleyball', methoden: ['light_gate'], vorgaben: { startForm: 2 },
    messverfahren: '5-10-5 yd auf dem Hallenboden, Dreipunktstart, zuerst nach rechts, drei Versuche mit 30 s Pause, der schnellste', geraet: 'Lichtschranke',
    bereich: 'Volleyballerinnen eines Vereins', alter: { min: 12, max: 20, angabeQuelle: '12 bis 20 Jahre, im Mittel 14,83 (SD 0,72)', annahme: null }, geschlecht: 'female',
    statistik: mittelUndSd('5-10-5', (s) => erst(s).wert, (s) => blind(s).wert),
    n: beide('5-10-5 n', erst('mittel').n, blind('mittel').n), nBedeutung: 'Personen', qualitaet: 'C',
    punkt: 'welle2/zusatzvarianten.csv; blindlesung/varianten.csv',
    ...beleg({ kurz: 'Lazić et al.', band: 'Children 8(9):748', jahr: 2021, doi: '10.3390/children8090748', titel: 'Knee Pads Do Not Affect Physical Performance in Young Female Volleyball Players' }),
    fund: { tabelle: 'Table 2', zeile: '5-10-5 test (s)', spalte: 'ohne Knieschoner' },
  })]
}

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
// Was mehrere Gruppen gemeinsam haben (Lizenz, Verfahren, Prüfvermerk), steht einmal.
const kompakt = kompakteEintraege([...gruppen.values()].map((liste) => liste[0].basis))
const basen = kompakt.zeilen.split('\n')
const zeilen = [...gruppen.values()].flatMap((liste, i) => [
  `const G${i}: Gruppe = ${basen[i].trim().slice(0, -1)}`,
  `const Q${i}: Quelle = ${JSON.stringify(liste[0].quelle)}`,
])
const listen = [...gruppen.values()].flatMap((liste, g) =>
  liste.map(({ zeile: { fund, ...zeile } }) => `  { ...G${g}, ${innen(zeile)}, quelle: { ...Q${g}, ${innen(fund)} } },`),
)
const inhalt = textKonstanten(`// Erzeugt von scripts/buildReferenceBaseForschung.mjs aus docs/forschung (Dossiertabelle und Zweitlesung).
// Nicht von Hand ändern.
import type { ReferenzEintrag } from './schema.ts'

type Gruppe = Omit<ReferenzEintrag, 'id' | 'alter' | 'geschlecht' | 'n' | 'nUntergruppe' | 'statistik' | 'quelle'>
type Quelle = Omit<ReferenzEintrag['quelle'], 'tabelle' | 'zeile' | 'spalte'>

${kompakt.konstanten}

${zeilen.join('\n')}

export const FORSCHUNG_VERSION = '${VERSION}'

export const FORSCHUNG_EINTRAEGE: ReferenzEintrag[] = [
${listen.join('\n')}
]
`)
if (process.argv.includes('--pruefen')) {
  sicher(readFileSync(ziel, 'utf-8') === inhalt, 'forschung.generated.ts entspricht nicht den Lesungen (Skript ohne --pruefen ausführen)')
} else writeFileSync(ziel, inhalt)
console.log(`${eintraege.length} Einträge aus ${gruppen.size} Gruppen; ${verglichen} Werte in beiden Lesungen gleich, ${dreifach} davon auch in der blinden`)
