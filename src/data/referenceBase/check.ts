import { kategorienAus } from './kategorien.ts'
import { FREIGABEFAEHIG, referenzbasisSchema, STUFENSKALEN, zurueckgezogenSchema, type ReferenzEintrag, type Referenzbasis } from './schema.ts'

/**
 * Prüfung der Referenzbasis. Läuft im Build (`scripts/checkReferenceBase.mjs`)
 * und in `tests/referenceBase.spec.ts`; die App ruft sie nicht auf.
 */

/** Welche Kennzahl welche Einheit und Richtung hat, samt plausiblem Wertebereich. */
export const KENNZAHLEN: Record<
  string,
  Record<string, { einheit: ReferenzEintrag['einheit']; richtung: ReferenzEintrag['richtung']; min: number; max: number }>
> = {
  grip_strength: {
    gripKg: { einheit: 'kg', richtung: 'higher_is_better', min: 1, max: 120 },
    grip_mean_kg: { einheit: 'kg', richtung: 'higher_is_better', min: 1, max: 120 },
  },
  special_judo_fitness_test: {
    sjft_index: { einheit: 'bpm/Wurf', richtung: 'lower_is_better', min: 5, max: 40 },
    totalThrows: { einheit: 'Würfe', richtung: 'higher_is_better', min: 1, max: 60 },
  },
  special_wrestling_fitness_test: {
    swft_index: { einheit: 'bpm/Wurf', richtung: 'lower_is_better', min: 5, max: 40 },
    totalThrows: { einheit: 'Würfe', richtung: 'higher_is_better', min: 1, max: 80 },
  },
  cooper_12min: {
    distanceM: { einheit: 'm', richtung: 'higher_is_better', min: 500, max: 6000 },
  },
  taaa_test: {
    taaa_kicks_mean: { einheit: 'Kicks', richtung: 'higher_is_better', min: 1, max: 30 },
  },
  vo2max_ergospirometry: {
    vo2max_ml_kg_min: { einheit: 'ml/kg/min', richtung: 'higher_is_better', min: 10, max: 95 },
  },
  yo_yo_ir1: {
    totalDistanceM: { einheit: 'm', richtung: 'higher_is_better', min: 40, max: 4000 },
  },
  countermovement_jump: {
    jumpHeightCm: { einheit: 'cm', richtung: 'higher_is_better', min: 5, max: 120 },
  },
  squat_jump: {
    jumpHeightCm: { einheit: 'cm', richtung: 'higher_is_better', min: 5, max: 120 },
  },
  vertical_jump_reach: {
    jumpHeightCm: { einheit: 'cm', richtung: 'higher_is_better', min: 5, max: 120 },
  },
  seated_med_ball_throw: {
    distanceM: { einheit: 'm', richtung: 'higher_is_better', min: 1, max: 15 },
  },
  pull_up_max_reps: {
    reps: { einheit: 'Wdh.', richtung: 'higher_is_better', min: 0, max: 80 },
  },
  modified_push_up_test: {
    reps: { einheit: 'Wdh.', richtung: 'higher_is_better', min: 0, max: 150 },
  },
  judogi_chin_up_reps: {
    reps: { einheit: 'Wdh.', richtung: 'higher_is_better', min: 0, max: 100 },
  },
  bronco_shuttle_1200m: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 180, max: 900 },
  },
  shuttle_5x5m: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 4, max: 30 },
  },
  inverted_row_max_reps: {
    reps: { einheit: 'Wdh.', richtung: 'higher_is_better', min: 0, max: 100 },
  },
  strength_10rm: {
    press10RmKg: { einheit: 'kg', richtung: 'higher_is_better', min: 5, max: 300 },
  },
  farmers_carry: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 10, max: 600 },
  },
  multiple_jump_test: {
    rsi: { einheit: 'm/s', richtung: 'higher_is_better', min: 0.1, max: 5 },
  },
  weighted_pull_up_1rm: {
    total_load_kg: { einheit: 'kg', richtung: 'higher_is_better', min: 30, max: 350 },
    total_load_bw: { einheit: 'kg/kg', richtung: 'higher_is_better', min: 0.5, max: 4 },
  },
  lactate_step_test: {
    thresholdSpeed: { einheit: 'km/h', richtung: 'higher_is_better', min: 4, max: 25 },
  },
  fv_profile_ergometer: {
    pmaxW: { einheit: 'W', richtung: 'higher_is_better', min: 100, max: 3000 },
  },
  shuttle_5_10_5: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 3, max: 15 },
  },
  t_test_agility: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 6, max: 25 },
  },
  plank_hold: {
    durationSeconds: { einheit: 's', richtung: 'higher_is_better', min: 5, max: 900 },
  },
  beep_test_20m: {
    // Geglättete Perzentile jüngerer Kinder liegen unter Stufe 1.
    level: { einheit: 'Stufe', richtung: 'higher_is_better', min: 0.5, max: 21 },
  },
  wingate_30s: {
    avgPowerW: { einheit: 'W', richtung: 'higher_is_better', min: 100, max: 1500 },
  },
  row_2000m: {
    durationSeconds: { einheit: 's', richtung: 'lower_is_better', min: 330, max: 900 },
    avg_power_w: { einheit: 'W', richtung: 'higher_is_better', min: 50, max: 700 },
  },
  ...Object.fromEntries(
    ([
      ['run_1000m', 130, 900],
      ['run_1_5_mile', 360, 2400],
      ['fran', 90, 1800],
      ['grace', 60, 1800],
      ['swim_50m', 15, 120],
      ['swim_100m', 40, 300],
      ['swim_400m', 200, 1200],
      ['swim_100m_backstroke', 40, 300],
      ['swim_100m_breaststroke', 40, 300],
      ['swim_100m_butterfly', 40, 300],
    ] as const).map(([slug, min, max]) => [
      slug,
      { durationSeconds: { einheit: 's' as const, richtung: 'lower_is_better' as const, min, max } },
    ]),
  ),
  standing_broad_jump: {
    distanceM: { einheit: 'm', richtung: 'higher_is_better', min: 0.5, max: 4 },
  },
  ...Object.fromEntries(
    ['back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm'].map((slug) => [
      slug,
      {
        one_rm_kg: { einheit: 'kg' as const, richtung: 'higher_is_better' as const, min: 20, max: 500 },
        relative_strength_bw: { einheit: 'kg/kg' as const, richtung: 'higher_is_better' as const, min: 0.1, max: 6 },
      },
    ]),
  ),
}

const ALTER_MIN = 4
const ALTER_MAX = 110

/**
 * Einträge mit gleichem Schlüssel konkurrieren um denselben Messwert. Von
 * Niveau, Methode und Protokollfassung zählt hier nur, OB die Quelle sie
 * verlangt; ob sich die Listen überschneiden, prüft `listenUeberschneiden`.
 */
function vergleichsschluessel(e: ReferenzEintrag): string {
  const { appMethoden, appProtokolle, appVorgaben } = e.verfahren
  return [
    e.testSlug, e.metricKey, e.gruppe.id, e.sport, e.disziplin, e.position, e.gewichtsklasse,
    // Andere Vorgabe oder andere Klasse des Körpergewichts: anderer Vergleich, kein Widerspruch.
    JSON.stringify(appVorgaben ?? null), JSON.stringify(e.koerpergewichtKg ?? null),
    !!e.niveau, !!appMethoden, !!appProtokolle,
  ].join('|')
}

const listenVon = (e: ReferenzEintrag): (readonly string[] | null)[] => [
  e.niveau?.stufen ?? null,
  e.verfahren.appMethoden,
  e.verfahren.appProtokolle,
]

const listenUeberschneiden = (a: ReferenzEintrag, b: ReferenzEintrag) => {
  const andere = listenVon(b)
  return listenVon(a).every((liste, i) => !liste || !andere[i] || liste.some((x) => andere[i]!.includes(x)))
}

const geschlechtUeberschneidet = (a: ReferenzEintrag, b: ReferenzEintrag) =>
  a.geschlecht === b.geschlecht || a.geschlecht === 'all' || b.geschlecht === 'all'

/** `null` = nach dieser Seite offen. */
const altersspanne = (e: ReferenzEintrag): [number, number] => [e.alter.min ?? 0, e.alter.max ?? Number.POSITIVE_INFINITY]

/** Kategorien, Fassungen, Status und Fundstelle — alles ausser den Werten. */
function pruefeAngaben(e: ReferenzEintrag, melde: (text: string) => void): void {
  for (const k of ['R0', 'T'] as const) {
    if (e.kategorien.includes(k)) melde(`${k} ist keine Norm und gehört nicht in die Referenzbasis`)
  }
  const erwartet = kategorienAus({
    kohorte: e.gruppe.kohorte,
    alter: e.alter.min !== null && !(e.alter.min === 0 && e.alter.max === null),
    geschlecht: e.geschlecht !== 'all',
    niveau: e.niveau !== null,
    position: [e.position, e.disziplin, e.gewichtsklasse].some((x) => x !== null) || e.koerpergewichtKg != null,
  })
  if ([...e.kategorien].sort().join() !== erwartet.join()) {
    melde(`Kategorien ${e.kategorien.join(', ')} passen nicht zu den Merkmalen, erwartet ${erwartet.join(', ')}`)
  }

  e.historie.forEach((h, i) => {
    if (h.version !== i + 1) melde(`Versionshistorie lückenhaft: Fassung ${h.version} an Stelle ${i + 1}`)
    if (i > 0 && h.datum < e.historie[i - 1].datum) melde(`Versionshistorie: ${h.datum} liegt vor der Fassung davor`)
  })
  if (e.historie.at(-1)!.version !== e.version) melde(`Versionshistorie endet nicht bei Fassung ${e.version}`)

  const { status } = e.pruefung
  if (e.nutzung.status === 'freigegeben' && !FREIGABEFAEHIG.includes(status)) {
    melde(`freigegeben ohne zwei unabhängige Lesungen (Prüfstatus ${status})`)
  }
  // Der Bestand vor diesen Feldern trägt die Auflage; ohne Auflage muss die Stelle genau benannt sein.
  if ((status === 'zweitgelesen' || status === 'drittgelesen') && !(e.quelle.zeile && e.quelle.spalte)) {
    melde(`Prüfstatus ${status} ohne Zeile und Spalte der Tabelle`)
  }

  const eigen = e.herkunft?.fundweise === 'eigene_auswertung'
  if (e.nutzung.art === 'gemeinfrei' && !eigen && !e.quelle.url) melde('gemeinfreie Veröffentlichung ohne Adresse')
  // Eine Tabelle aus dem eigenen Ordner hat niemand veröffentlicht: Sie ist von KYDON gerechnet.
  if (!eigen && /^docs\//.test(e.quelle.tabelle ?? '')) melde('Tabelle von KYDON, aber nicht als eigene Auswertung gekennzeichnet')
  if (eigen && e.nutzung.art === 'cc_by' && !e.quelle.doi) melde('eigene Auswertung unter CC BY ohne DOI des Datensatzes')
  if (eigen && !/KYDON[^.]*(gerechnet|ausgewertet)|(gerechnet|ausgewertet)[^.]*KYDON/.test(e.verfahren.protokollhinweis ?? '')) melde('eigene Auswertung, aber der Hinweis nennt sie nicht')
  if (eigen && e.n === null) melde('eigene Auswertung ohne Personenzahl')
  // Die Auswahl rechnet mit dem Alter am Messtag; nach Jahrgang gruppierte Werte passten bis zu ein Jahr daneben.
  if (e.herkunft?.altersregel === 'jahrgang') melde('Altersregel Jahrgang kann die Auswahl noch nicht')
  const kg = e.koerpergewichtKg
  if (kg && kg.bis !== null && kg.bis <= kg.ueber) melde(`Körpergewicht von ${kg.ueber} bis ${kg.bis} kg ist verdreht`)

  if (e.nUntergruppe !== null && e.n !== null && e.nUntergruppe > e.n) {
    melde(`Untergruppe (${e.nUntergruppe}) grösser als die Stichprobe (${e.n})`)
  }
  for (const r of e.reliabilitaet ?? []) {
    if (r.ki95 && !(r.ki95[0] <= r.wert && r.wert <= r.ki95[1])) melde(`Reliabilität ${r.wert} liegt ausserhalb ihres 95-%-KI`)
  }
}

function pruefeEintrag(e: ReferenzEintrag, melde: (text: string) => void): void {
  const kennzahl = KENNZAHLEN[e.testSlug]?.[e.metricKey]
  if (!kennzahl) {
    melde(`unbekannte Kennzahl ${e.testSlug}/${e.metricKey}`)
    return
  }
  if (e.einheit !== kennzahl.einheit) melde(`unmögliche Einheit «${e.einheit}», erwartet «${kennzahl.einheit}»`)
  if (e.richtung !== kennzahl.richtung) melde(`Richtung ${e.richtung} widerspricht der Kennzahl`)

  const { art, min, max } = e.alter
  if (min === null) melde('Untergrenze des Alters fehlt')
  for (const alter of [min, max]) {
    if (alter !== null && (alter < ALTER_MIN || alter > ALTER_MAX)) melde(`unmögliches Alter ${alter}`)
  }
  if (min !== null && max !== null && min > max) melde(`Alter von ${min} bis ${max} ist verdreht`)
  if (art === 'stuetzstelle' && min !== max) melde('Stützstelle braucht genau ein Alter')

  if (!e.quelle.doi && !e.quelle.pmid && !e.quelle.url) melde('Quelle ohne DOI, PMID und URL')
  if (!e.quelle.tabelle) melde('Quelle ohne Tabellenangabe')
  pruefeAngaben(e, melde)

  const imBereich = (w: number) => w >= kennzahl.min && w <= kennzahl.max
  const besserIstMehr = e.richtung === 'higher_is_better'
  const s = e.statistik

  if (s.art !== 'stufen') {
    for (const [name, wert] of [['Mittelwert', s.mittelwert], ['Median', s.median]] as const) {
      if (wert !== null && !imBereich(wert)) melde(`${name} ${wert} ist unmöglich`)
    }
  }
  if (s.art === 'kennwerte') {
    if (e.grenzinklusion !== 'nicht_anwendbar') melde('Kennwerte haben keine Grenzinklusion')
    if (s.mittelwert === null && s.median === null) melde('Kennwerte ohne Mittelwert und Median')
    if (s.sd !== null && s.mittelwert === null) melde('Standardabweichung ohne Mittelwert')
    return
  }

  if (s.art === 'perzentile') {
    if (e.grenzinklusion !== 'nicht_anwendbar') melde('Perzentile haben keine Grenzinklusion')
    for (const p of s.gesperrt ?? []) {
      if (s.werte.some((w) => w.p === p)) melde(`P${p} ist gesperrt und trägt zugleich einen Wert`)
      // Am Rand braucht es keine Sperre: ausserhalb der Reihe gibt es ohnehin keinen Rang.
      if (p < s.werte[0].p || p > s.werte.at(-1)!.p) melde(`P${p} ist gesperrt, liegt aber ausserhalb der Reihe`)
    }
    for (const { p, wert } of s.werte) if (!imBereich(wert)) melde(`P${p} = ${wert} liegt ausserhalb des möglichen Bereichs`)
    const p50 = s.werte.find((w) => w.p === 50)
    if (p50 && s.median !== p50.wert) melde(`Median ${s.median} weicht von P50 = ${p50.wert} ab`)
    for (let i = 1; i < s.werte.length; i++) {
      const vor = s.werte[i - 1]
      const nach = s.werte[i]
      if (nach.p <= vor.p) melde(`Perzentile nicht aufsteigend (P${vor.p}, P${nach.p})`)
      if (besserIstMehr ? nach.wert < vor.wert : nach.wert > vor.wert) {
        melde(`widersprüchliche Werte: P${vor.p} = ${vor.wert}, P${nach.p} = ${nach.wert}`)
      }
    }
    return
  }

  if (e.grenzinklusion !== 'bis_einschliesslich') melde('Stufen brauchen die Grenzinklusion «bis einschliesslich»')
  const skala: readonly string[] = STUFENSKALEN[s.skala]
  // Aufsteigende Grenzen: bei «mehr ist besser» steht die schwächste Stufe vorn.
  const erwartet = besserIstMehr ? [...skala].reverse() : [...skala]
  const ist = s.stufen.map((x) => x.stufe)
  if (ist.join() !== erwartet.join()) melde(`lückenhafte oder vertauschte Stufen: ${ist.join(', ')}`)

  let vorher: number | null = null
  s.stufen.forEach(({ bis }, i) => {
    const letzte = i === s.stufen.length - 1
    if (letzte) {
      if (bis !== null) melde('oberste Stufe muss offen sein, sonst entsteht eine Lücke')
      return
    }
    if (bis === null) {
      melde('offene Grenze mitten in der Skala')
      return
    }
    if (!imBereich(bis)) melde(`Grenze ${bis} liegt ausserhalb des möglichen Bereichs`)
    if (vorher !== null && bis <= vorher) melde(`widersprüchliche Schwellen: ${bis} nach ${vorher}`)
    if (Math.abs(bis / s.rundung - Math.round(bis / s.rundung)) > 1e-6) {
      melde(`Grenze ${bis} passt nicht zum Raster ${s.rundung}`)
    }
    vorher = bis
  })
}

function pruefeZusammen(eintraege: ReferenzEintrag[], fehler: string[]): void {
  const gruppen = new Map<string, ReferenzEintrag[]>()
  for (const e of eintraege) {
    const k = vergleichsschluessel(e)
    gruppen.set(k, [...(gruppen.get(k) ?? []), e])
  }

  for (const gruppe of gruppen.values()) {
    for (let i = 0; i < gruppe.length; i++) {
      for (let j = i + 1; j < gruppe.length; j++) {
        const a = gruppe[i]
        const b = gruppe[j]
        if (!geschlechtUeberschneidet(a, b) || !listenUeberschneiden(a, b)) continue
        const [aMin, aMax] = altersspanne(a)
        const [bMin, bMax] = altersspanne(b)
        if (aMin > bMax || bMin > aMax) continue
        const gleich =
          JSON.stringify(listenVon(a)) === JSON.stringify(listenVon(b)) &&
          a.geschlecht === b.geschlecht && aMin === bMin && aMax === bMax
        const identisch = gleich && JSON.stringify(a.statistik) === JSON.stringify(b.statistik)
        fehler.push(
          identisch
            ? `${b.id}: Dublette von ${a.id}`
            : gleich
              ? `${b.id}: widerspricht ${a.id} (gleiche Gruppe, gleiches Alter, andere Werte)`
              : `${b.id}: Altersbereich überschneidet sich mit ${a.id}`,
        )
      }
    }

    // Lücken zwischen Altersbändern derselben Gruppe und desselben Geschlechts.
    const reihen = new Set(gruppe.map((e) => JSON.stringify([e.geschlecht, listenVon(e)])))
    for (const reihe of reihen) {
      const baender = gruppe
        .filter((e) => JSON.stringify([e.geschlecht, listenVon(e)]) === reihe && e.alter.art === 'band')
        .sort((a, b) => altersspanne(a)[0] - altersspanne(b)[0])
      for (let i = 1; i < baender.length; i++) {
        const ende = altersspanne(baender[i - 1])[1]
        if (altersspanne(baender[i])[0] > ende + 1) {
          fehler.push(`${baender[i].id}: Alterslücke nach ${baender[i - 1].id}`)
        }
      }
    }
  }
}

/** Alle Befunde als Text; leere Liste = in Ordnung. */
export function pruefeReferenzbasis(roh: unknown): string[] {
  const geprueft = referenzbasisSchema.safeParse(roh)
  if (!geprueft.success) {
    return geprueft.error.issues.map((i) => {
      const [liste, index, ...pfad] = i.path
      const eintrag = typeof index === 'number' ? (roh as never)[liste as never]?.[index] : undefined
      const id = (eintrag as { id?: string } | undefined)?.id
      const ort = id ? [id, pfad.join('.')].filter(Boolean).join(': ') : i.path.join('.')
      return `${ort}: ${i.message}`
    })
  }

  const basis: Referenzbasis = geprueft.data
  const fehler: string[] = []
  const ids = new Set<string>()
  for (const { id } of [...basis.eintraege, ...basis.fundstellen]) {
    if (ids.has(id)) fehler.push(`${id}: doppelte ID`)
    ids.add(id)
  }
  if (basis.eintraege.length === 0) fehler.push('Referenzbasis ist leer')

  for (const e of basis.eintraege) pruefeEintrag(e, (t) => fehler.push(`${e.id}: ${t}`))
  pruefeZusammen(basis.eintraege, fehler)

  for (const f of basis.fundstellen) {
    if (!f.doi && !f.pmid && !f.pmcid && !f.url && !f.titel) fehler.push(`${f.id}: Fundstelle nicht auffindbar`)
    // Eine gesperrte Arbeit darf nicht gleichzeitig Zahlen liefern.
    if (f.grund !== 'zweitlesung_fehlt') {
      const treffer = basis.eintraege.find(
        (e) => (f.pmid && e.quelle.pmid === f.pmid) || (f.pmcid && e.quelle.pmcid === f.pmcid),
      )
      if (treffer) fehler.push(`${treffer.id}: Zahlen aus gesperrter Fundstelle ${f.id}`)
    }
  }
  return fehler
}

/**
 * Prüft die zurückgezogenen Vergleichswerte: Form ohne Zahlen, eindeutige
 * Kennungen, keine Überschneidung mit den Einträgen, die vergleichen dürfen.
 */
export function pruefeZurueckgezogen(roh: readonly unknown[], basis: Pick<Referenzbasis, 'eintraege'>): string[] {
  const fehler: string[] = []
  const aktiveIds = new Set(basis.eintraege.map((e) => e.id))
  const ids = new Set<string>()
  const regeln = new Map<string, string>()
  roh.forEach((eintrag, i) => {
    const geprueft = zurueckgezogenSchema.safeParse(eintrag)
    if (!geprueft.success) {
      const ort = (eintrag as { id?: string } | null)?.id ?? `Zurückgezogen ${i}`
      for (const issue of geprueft.error.issues) {
        fehler.push(`${ort}: ${[issue.path.join('.'), issue.message].filter(Boolean).join(': ')}`)
      }
      return
    }
    const w = geprueft.data
    if (ids.has(w.id)) fehler.push(`${w.id}: doppelte ID`)
    ids.add(w.id)
    if (w.ageMin > w.ageMax) fehler.push(`${w.id}: Alter von ${w.ageMin} bis ${w.ageMax} ist verdreht`)
    for (const regel of w.ruleIds) {
      const andere = regeln.get(regel)
      if (andere) fehler.push(`${w.id}: Regelkennung gehört schon zu ${andere}`)
      regeln.set(regel, w.id)
      if (aktiveIds.has(regel)) fehler.push(`${w.id}: ${regel} ist zurückgezogen und zugleich aktiv`)
    }
  })
  return fehler
}

/**
 * Jeder aktive Vergleichswert muss aus der Referenzbasis stammen und seine
 * Quelle mit DOI nennen. Von Hand eingetragene Werte wie die frühere
 * Griffkraft beim Fechten fallen damit beim Bau auf.
 */
export function pruefeHerkunft(
  aktiv: readonly { id?: string; testSlug: string; metricKey: string; source: { study: string } }[],
  basis: Pick<Referenzbasis, 'eintraege'>,
): string[] {
  const bekannt = new Map(basis.eintraege.map((e) => [e.id, e]))
  return aktiv.flatMap((r) => {
    const name = r.id ?? `${r.testSlug}/${r.metricKey}`
    const e = r.id ? bekannt.get(r.id) : undefined
    if (!e) return [`${name}: aktiver Vergleichswert ohne Eintrag in der Referenzbasis`]
    if (e.testSlug !== r.testSlug || e.metricKey !== r.metricKey) return [`${name}: gehört in der Basis zu einer anderen Kennzahl`]
    if (e.herkunft?.fundweise === 'eigene_auswertung' || e.nutzung.art === 'gemeinfrei') return /https:\/\//.test(r.source.study) ? [] : [`${name}: Quellenangabe ohne Adresse`]
    return /https:\/\/doi\.org\/10\./.test(r.source.study) ? [] : [`${name}: Quellenangabe ohne DOI`]
  })
}
