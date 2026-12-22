import { referenzbasisSchema, STUFENSKALEN, zurueckgezogenSchema, type ReferenzEintrag, type Referenzbasis } from './schema.ts'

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
  },
  special_judo_fitness_test: {
    sjft_index: { einheit: 'bpm/Wurf', richtung: 'lower_is_better', min: 5, max: 40 },
    totalThrows: { einheit: 'Würfe', richtung: 'higher_is_better', min: 1, max: 60 },
  },
  special_wrestling_fitness_test: {
    swft_index: { einheit: 'bpm/Wurf', richtung: 'lower_is_better', min: 5, max: 40 },
    totalThrows: { einheit: 'Würfe', richtung: 'higher_is_better', min: 1, max: 80 },
  },
}

const ALTER_MIN = 4
const ALTER_MAX = 110

/** Einträge mit gleichem Schlüssel konkurrieren um denselben Messwert. */
function vergleichsschluessel(e: ReferenzEintrag): string {
  return [e.testSlug, e.metricKey, e.gruppe.id, e.sport, e.niveau, e.position, e.gewichtsklasse].join('|')
}

const geschlechtUeberschneidet = (a: ReferenzEintrag, b: ReferenzEintrag) =>
  a.geschlecht === b.geschlecht || a.geschlecht === 'all' || b.geschlecht === 'all'

/** `null` = nach dieser Seite offen. */
const altersspanne = (e: ReferenzEintrag): [number, number] => [e.alter.min ?? 0, e.alter.max ?? Number.POSITIVE_INFINITY]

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

  const imBereich = (w: number) => w >= kennzahl.min && w <= kennzahl.max
  const besserIstMehr = e.richtung === 'higher_is_better'
  const s = e.statistik

  if (s.art === 'perzentile') {
    if (e.grenzinklusion !== 'nicht_anwendbar') melde('Perzentile haben keine Grenzinklusion')
    for (const { p, wert } of s.werte) if (!imBereich(wert)) melde(`P${p} = ${wert} liegt ausserhalb des möglichen Bereichs`)
    if (s.mittelwert !== null && !imBereich(s.mittelwert)) melde(`Mittelwert ${s.mittelwert} ist unmöglich`)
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
        if (!geschlechtUeberschneidet(a, b)) continue
        const [aMin, aMax] = altersspanne(a)
        const [bMin, bMax] = altersspanne(b)
        if (aMin > bMax || bMin > aMax) continue
        const gleich = a.geschlecht === b.geschlecht && aMin === bMin && aMax === bMax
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
    for (const geschlecht of ['male', 'female', 'all'] as const) {
      const baender = gruppe
        .filter((e) => e.geschlecht === geschlecht && e.alter.art === 'band')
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
