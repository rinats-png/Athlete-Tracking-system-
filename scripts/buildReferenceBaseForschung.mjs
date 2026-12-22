/**
 * Übernimmt freigegebene Normwerte aus den Zweitlesungen in `docs/forschung`
 * in die Referenzbasis.
 *
 *   node scripts/buildReferenceBaseForschung.mjs            schreiben
 *   node scripts/buildReferenceBaseForschung.mjs --pruefen  nur vergleichen, nichts schreiben
 *
 * Jede Zahl wird aus ZWEI Dateien gelesen: der Dossiertabelle (Erstlesung,
 * `dossiers/*.md`) und der Zweitlesung (`zweitlesung/*.json`). Wo es eine
 * blinde dritte Lesung gibt (`blindlesung/*.csv`), muss auch sie gleich sein.
 * Weicht eine Zelle ab oder fehlt sie in einer Lesung, bricht das Skript ab. Gesperrte
 * Zellen (`zweitlesung/entscheide.md`) werden übersprungen, nie ersetzt.
 *
 * Welche Zeile warum übernommen ist, steht in `docs/forschung/EINBAU.md`.
 * Alle Lesungen stammen von einer KI; eine menschliche Fachprüfung fehlt.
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
const VERSION = 'forschung.3'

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

/** Blinde Lesung (CSV): genau eine Zeile je Zelle, sonst Abbruch. */
const blindlesung = (name) => {
  const zeilen = lies(`blindlesung/${name}.csv`).trim().split(/\r?\n/).map((z) => [...z.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]))
  const kopf = zeilen[0].filter(Boolean)
  const alle = zeilen.slice(1).map((z) => Object.fromEntries(kopf.map((k, i) => [k, z[i]])))
  return (suche) => {
    const treffer = alle.filter((z) => Object.entries(suche).every(([k, v]) => z[k] === String(v)))
    sicher(treffer.length === 1, `${name} ${JSON.stringify(suche)}: ${treffer.length} Zellen`)
    return treffer[0]
  }
}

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
        gruppe: 'vo2_laufband', test: 'vo2max_ergospirometry', kennzahl: 'vo2max_ml_kg_min', einheit: 'ml/kg/min', kohorte: 'population',
        methoden: ['treadmill'],
        messverfahren: 'Laufband, individuelles Stufenprotokoll bis zur Ausbelastung, Atemgasanalyse (MetaMax II)',
        geraet: 'Laufband, tragbare Spiroergometrie', land: 'Norwegen',
        bereich: 'Erwachsene ohne Herz-, Lungen- oder Krebserkrankung und ohne Blutdruckmittel, Nord-Trøndelag 2006–2008',
        alter: { min, max, angabeQuelle: alter, ...(alter === '70+' ? { annahme: 'Obere Grenze aus der Altersspanne der Stichprobe (20–90 Jahre).' } : {}) },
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

const QUELLEN = [kraftdreikampf, vo2maxLaufband, vo2maxFahrrad, yoyo]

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
console.log(`${eintraege.length} Einträge aus ${gruppen.size} Gruppen; ${verglichen} Werte in beiden Lesungen gleich, ${dreifach} davon auch in der blinden`)
