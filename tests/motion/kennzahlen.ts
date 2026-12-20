/**
 * Verbindliche Kennzahlen der Bewegungserkennung (R12.19b).
 *
 * DAS PROBLEM: Die Verwechslungsmatrix (matrix.ts) nennt Zählungen je Regel
 * und Bewegung, aber keine einheitlichen Kennzahlen — und sie kann nur
 * synthetische Aufnahmen auswerten. R13 bringt reale Videos mit Markierung von
 * Hand; die Zahlen sollen dann dieselben sein, nur der Datensatz ein anderer.
 *
 * WAS HIER PASSIERT: reine Auswertung von «Fällen» (eine Aufnahme unter einer
 * Regel), ohne Generator, ohne Zähler. Ein Fall kommt aus dem Prüfstand
 * (`pruefdaten.ts`) oder aus einer realen Probe (`fallAusProbe`,
 * Format `kydon.bewegung.v1` aus src/domain/motionValidation.ts).
 *
 * Kennzahlen je Gruppe (eigene Regel der Bewegung):
 * - Präzision = richtig / gezählt; Trefferquote = richtig / wahr; F1
 * - falsch positiv (gezählt, aber keiner Wiederholung zuzuordnen), übersehen
 * - Anteil nicht bewertbarer Zyklen (Bewegungsmodell «nicht bewertbar»)
 * - Anteil exakt gezählter Sätze (gezählt = richtig = wahr)
 * - mittlerer absoluter Zählfehler je Satz (|gezählt − wahr|)
 * Fremde Regeln (falsche Regel gewählt): Fehlzählquote je Paar = Zählungen /
 * wahre Wiederholungen der Bewegung (bei Störungen: je Satz).
 *
 * Aufgeschlüsselt nach Übung, Ansicht, Bildrate, Modell (Rauschprofil),
 * Körperbau, Störung und Tempo — getrennt für ALLE Bedingungen und für die
 * UNTERSTÜTZTEN (die Regel bewertet die Ansicht). Der Datensatz ist eine
 * Dimension: Abstimmungs- und Prüfdaten und reale Daten werden nie gemischt
 * (gemischte Herkunft bricht ab, `einheitlicheHerkunft`).
 *
 * Keine Grenzwerte: die Entwicklungsziele (R12.19 §4) stehen im Bericht als
 * Vergleich, entschieden wird hier nichts.
 */
import { einheitlicheHerkunft, type Herkunft, type Probenauswertung } from '../../src/domain/motionValidation'

/** Abstimmung: darf zum Einstellen benutzt werden. Prüfung: nie (unabhängig). Real: echte Aufnahmen. */
export type Rolle = 'abstimmung' | 'pruefung' | 'real'

/**
 * Standarddimensionen. Weitere (z. B. Person, Auflösung, Algorithmus für R13)
 * kommen einfach als zusätzliche Schlüssel in `Fall.merkmale` und werden
 * ebenso aufgeschlüsselt.
 */
export const DIMENSIONEN = ['uebung', 'ansicht', 'bildrate', 'modell', 'koerper', 'stoerung', 'tempo'] as const
export type Dimension = (typeof DIMENSIONEN)[number] | (string & {})

/** Eine Aufnahme unter einer Regel. */
export interface Fall {
  datensatz: string
  rolle: Rolle
  herkunft: Herkunft
  /** Ausgeführte Bewegung (Übung oder Störung). */
  bewegung: string
  /** Gewählte Zählregel. */
  regel: string
  /** eigen: die Regel der Bewegung; verwandt: Regel einer verwandten Übung; fremd: alles andere. */
  art: 'eigen' | 'verwandt' | 'fremd'
  /** Bewertet die Regel diese Ansicht (Regelansicht; schräg nur, wenn das Modell schräg trägt)? null = unbekannt. */
  unterstuetzt: boolean | null
  merkmale: Partial<Record<Dimension, string>>
  /** Vollständige wahre (markierte) Wiederholungen. */
  wahr: number
  erkannt: number
  korrekt: number
  /** Abgeschlossene Zyklen (gezählt + verworfen) und davon «nicht bewertbar»; null = nicht erfasst (z. B. real). */
  zyklen: number | null
  nichtBewertbar: number | null
}

export interface Kennzahlen {
  saetze: number
  wahr: number
  erkannt: number
  korrekt: number
  falschPositiv: number
  uebersehen: number
  praezision: number | null
  trefferquote: number | null
  f1: number | null
  /** Anteil «nicht bewertbar» an den abgeschlossenen Zyklen (nur Fälle mit Zyklen). */
  nichtBewertbar: number | null
  /** Anteil der Sätze, in denen genau die wahren Wiederholungen gezählt wurden. */
  exakt: number | null
  /** Mittlerer absoluter Zählfehler je Satz. */
  maeJeSatz: number | null
}

const r3 = (x: number) => Math.round(x * 1000) / 1000
const teil = (z: number, n: number) => (n > 0 ? r3(z / n) : null)

/** Kennzahlen einer Menge von Fällen (gedacht: eigene Regel). */
export function kennzahlen(faelle: readonly Fall[]): Kennzahlen {
  let wahr = 0
  let erkannt = 0
  let korrekt = 0
  let zyklen = 0
  let nb = 0
  let exakt = 0
  let abs = 0
  for (const f of faelle) {
    wahr += f.wahr
    erkannt += f.erkannt
    korrekt += f.korrekt
    if (f.zyklen != null && f.nichtBewertbar != null) {
      zyklen += f.zyklen
      nb += f.nichtBewertbar
    }
    if (f.erkannt === f.wahr && f.korrekt === f.wahr) exakt++
    abs += Math.abs(f.erkannt - f.wahr)
  }
  const praezision = teil(korrekt, erkannt)
  const trefferquote = teil(korrekt, wahr)
  return {
    saetze: faelle.length,
    wahr,
    erkannt,
    korrekt,
    falschPositiv: erkannt - korrekt,
    uebersehen: wahr - korrekt,
    praezision,
    trefferquote,
    f1: praezision != null && trefferquote != null && praezision + trefferquote > 0 ? r3((2 * praezision * trefferquote) / (praezision + trefferquote)) : null,
    nichtBewertbar: teil(nb, zyklen),
    exakt: teil(exakt, faelle.length),
    maeJeSatz: teil(abs, faelle.length),
  }
}

export interface FremdPaar {
  regel: string
  bewegung: string
  art: 'verwandt' | 'fremd'
  saetze: number
  /** Wahre Wiederholungen der Bewegung (0 bei Störungen). */
  wahr: number
  erkannt: number
  /** Zählungen / wahre Wiederholungen; bei Störungen Zählungen je Satz. */
  quote: number | null
  /** Dasselbe nur in den Ansichten, die die Regel bewertet. */
  quoteUnterstuetzt: number | null
}

/** Fehlzählungen fremder (und verwandter) Regeln je Paar, absteigend. */
export function fremdPaare(faelle: readonly Fall[]): FremdPaar[] {
  const g = new Map<string, Fall[]>()
  for (const f of faelle) if (f.art !== 'eigen') g.set(`${f.regel}\u0000${f.bewegung}`, [...(g.get(`${f.regel}\u0000${f.bewegung}`) ?? []), f])
  const quote = (fs: Fall[]) => {
    if (!fs.length) return null
    const w = fs.reduce((n, f) => n + f.wahr, 0)
    const e = fs.reduce((n, f) => n + f.erkannt, 0)
    return w > 0 ? r3(e / w) : r3(e / fs.length)
  }
  return [...g.values()]
    .map((fs) => ({
      regel: fs[0].regel,
      bewegung: fs[0].bewegung,
      art: fs[0].art as 'verwandt' | 'fremd',
      saetze: fs.length,
      wahr: fs.reduce((n, f) => n + f.wahr, 0),
      erkannt: fs.reduce((n, f) => n + f.erkannt, 0),
      quote: quote(fs),
      quoteUnterstuetzt: quote(fs.filter((f) => f.unterstuetzt === true)),
    }))
    .filter((p) => p.erkannt > 0)
    .sort((a, b) => (b.quote ?? 0) - (a.quote ?? 0) || a.regel.localeCompare(b.regel) || a.bewegung.localeCompare(b.bewegung))
}

export interface Bedingungsbericht {
  gesamt: Kennzahlen
  je: Record<string, Record<string, Kennzahlen>>
}

export interface Bericht {
  datensatz: string
  rolle: Rolle
  herkunft: Herkunft | null
  faelle: number
  /** Eigene Regel, alle Bedingungen. */
  alle: Bedingungsbericht
  /** Eigene Regel, nur Ansichten, die die Regel bewertet. */
  unterstuetzt: Bedingungsbericht
  fremd: {
    paare: FremdPaar[]
    /** Paare mit Zählungen (Art «fremd»), davon mit Quote ≥ 0,5 bzw. > 0,1. */
    mitZaehlung: number
    ab50: number
    ueber10: number
    /** Dasselbe nur in unterstützten Ansichten. */
    ueber10Unterstuetzt: number
  }
}

/** Standarddimensionen zuerst, dann weitere Merkmale in der Reihenfolge ihres Auftretens. */
function dimensionen(faelle: readonly Fall[]): string[] {
  const out: string[] = [...DIMENSIONEN]
  for (const f of faelle) for (const k of Object.keys(f.merkmale)) if (!out.includes(k)) out.push(k)
  return out
}

function bedingungen(eigen: readonly Fall[], dims: readonly string[]): Bedingungsbericht {
  const je = Object.fromEntries(
    dims.map((d) => {
      const g = new Map<string, Fall[]>()
      for (const f of eigen) {
        const k = f.merkmale[d]
        if (k != null) g.set(k, [...(g.get(k) ?? []), f])
      }
      return [d, Object.fromEntries([...g.entries()].sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })).map(([k, fs]) => [k, kennzahlen(fs)]))]
    }),
  )
  return { gesamt: kennzahlen(eigen), je }
}

/** Bericht über die Fälle EINES Datensatzes (bricht bei mehreren Datensätzen oder gemischter Herkunft ab). */
export function bericht(faelle: readonly Fall[]): Bericht {
  const ds = [...new Set(faelle.map((f) => f.datensatz))]
  if (ds.length > 1) throw new Error(`bericht: mehrere Datensätze (${ds.join(', ')}) — je Datensatz einzeln auswerten`)
  const rollen = [...new Set(faelle.map((f) => f.rolle))]
  if (rollen.length > 1) throw new Error(`bericht: gemischte Rollen (${rollen.join(', ')})`)
  const herkunft = einheitlicheHerkunft(faelle)
  const eigen = faelle.filter((f) => f.art === 'eigen')
  const paare = fremdPaare(faelle)
  const fremd = paare.filter((p) => p.art === 'fremd')
  return {
    datensatz: ds[0] ?? '',
    rolle: rollen[0] ?? 'abstimmung',
    herkunft,
    faelle: faelle.length,
    alle: bedingungen(eigen, dimensionen(faelle)),
    unterstuetzt: bedingungen(eigen.filter((f) => f.unterstuetzt === true), dimensionen(faelle)),
    fremd: {
      paare,
      mitZaehlung: fremd.length,
      ab50: fremd.filter((p) => (p.quote ?? 0) >= 0.5).length,
      ueber10: fremd.filter((p) => (p.quote ?? 0) > 0.1).length,
      ueber10Unterstuetzt: fremd.filter((p) => (p.quoteUnterstuetzt ?? 0) > 0.1).length,
    },
  }
}

/** Fälle nach Datensatz trennen und je einen Bericht erstellen. */
export function berichte(faelle: readonly Fall[]): Bericht[] {
  const g = new Map<string, Fall[]>()
  for (const f of faelle) g.set(f.datensatz, [...(g.get(f.datensatz) ?? []), f])
  return [...g.values()].map(bericht)
}

// --- Reale Proben (R13) ----------------------------------------------------------------------

/**
 * Eine ausgewertete reale (oder Referenz-)Probe als Fall. `eigeneRegel` ordnet
 * der ausgeführten Bewegung ihre Regel zu (wie die App im Satz-Log),
 * `unterstuetzt` sagt, ob die Regel die Aufnahmeansicht bewertet.
 */
export function fallAusProbe(
  p: Probenauswertung,
  o: { datensatz: string; eigeneRegel: (ausgefuehrt: string) => string | null; verwandt?: (ausgefuehrt: string, regel: string) => boolean; unterstuetzt?: boolean | null; merkmale?: Partial<Record<Dimension, string>>; zyklen?: number; nichtBewertbar?: number },
): Fall {
  const eigen = o.eigeneRegel(p.ausgefuehrt) === p.regel
  return {
    datensatz: o.datensatz,
    rolle: p.herkunft === 'synthetisch' ? 'abstimmung' : 'real',
    herkunft: p.herkunft,
    bewegung: p.ausgefuehrt,
    regel: p.regel,
    art: eigen ? 'eigen' : o.verwandt?.(p.ausgefuehrt, p.regel) ? 'verwandt' : 'fremd',
    unterstuetzt: o.unterstuetzt ?? null,
    merkmale: { uebung: p.ausgefuehrt, ...o.merkmale },
    wahr: p.zaehlung.wahr,
    erkannt: p.zaehlung.erkannt,
    korrekt: eigen ? p.zaehlung.korrekt : 0,
    zyklen: o.zyklen ?? null,
    nichtBewertbar: o.nichtBewertbar ?? null,
  }
}

// --- Ausgabe ---------------------------------------------------------------------------------

/** Entwicklungsziele R12.19 §4 für unterstützte Bedingungen (Vergleich, keine Abnahmegrenze). */
export const ZIELE = { praezision: 0.98, trefferquote: 0.95, exakt: 0.95, fremdQuoteHoechstens: 0.1 } as const

const pz = (x: number | null) => (x == null ? '–' : `${(x * 100).toFixed(1).replace('.', ',')} %`)
const zahl = (x: number | null) => (x == null ? '–' : String(x).replace('.', ','))

function zeile(name: string, k: Kennzahlen): string {
  return `| ${name} | ${k.saetze} | ${k.wahr} | ${k.erkannt} | ${k.korrekt} | ${k.falschPositiv} | ${k.uebersehen} | ${pz(k.praezision)} | ${pz(k.trefferquote)} | ${zahl(k.f1)} | ${pz(k.nichtBewertbar)} | ${pz(k.exakt)} | ${zahl(k.maeJeSatz)} |`
}
const KOPF = '| | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'

const DIM_NAME: Record<string, string> = { uebung: 'Übung', ansicht: 'Ansicht', bildrate: 'Bildrate', modell: 'Modell (Rauschprofil)', koerper: 'Körperbau', stoerung: 'Störung', tempo: 'Tempo' }

/** Ein Bericht als Markdown-Abschnitt. */
export function berichtAlsMarkdown(b: Bericht, o: { vorher?: Bericht; titel?: string } = {}): string {
  const out: string[] = []
  const rolle = b.rolle === 'abstimmung' ? 'Abstimmungsdaten (zum Einstellen benutzt)' : b.rolle === 'pruefung' ? 'Prüfdaten (unabhängig, NIE zum Einstellen benutzt)' : 'reale Aufnahmen'
  out.push(`### ${o.titel ?? b.datensatz} — ${rolle}, Herkunft ${b.herkunft ?? '–'}`, '')
  out.push(KOPF)
  if (o.vorher) {
    out.push(zeile('vorher: alle Bedingungen', o.vorher.alle.gesamt))
    out.push(zeile('vorher: unterstützt', o.vorher.unterstuetzt.gesamt))
  }
  out.push(zeile(o.vorher ? 'nachher: alle Bedingungen' : 'alle Bedingungen', b.alle.gesamt))
  out.push(zeile(o.vorher ? 'nachher: unterstützt' : 'unterstützt', b.unterstuetzt.gesamt))
  out.push('')
  const u = b.unterstuetzt.gesamt
  out.push(
    `Entwicklungsziele (unterstützt): Präzision ≥ ${pz(ZIELE.praezision)} → ${pz(u.praezision)}; Trefferquote ≥ ${pz(ZIELE.trefferquote)} → ${pz(u.trefferquote)}; exakte Sätze ≥ ${pz(ZIELE.exakt)} → ${pz(u.exakt)}; fremde Paare über ${pz(ZIELE.fremdQuoteHoechstens)}: ${b.fremd.ueber10} (alle Ansichten), ${b.fremd.ueber10Unterstuetzt} (unterstützte Ansichten).`,
    '',
  )
  for (const d of Object.keys(b.alle.je)) {
    const alle = b.alle.je[d]
    if (!Object.keys(alle).length) continue
    const name = DIM_NAME[d] ?? d
    out.push(`#### Nach ${name}`, '', KOPF.replace('| |', `| ${name} |`))
    for (const [k, v] of Object.entries(alle)) {
      out.push(zeile(k, v))
      const w = b.unterstuetzt.je[d][k]
      if (w && w.saetze !== v.saetze) out.push(zeile(`${k} (unterstützt)`, w))
    }
    out.push('')
  }
  out.push(`#### Fremde Regeln: Fehlzählquote je Paar`, '')
  out.push(`${b.fremd.mitZaehlung} fremde Paare mit Zählungen, ${b.fremd.ab50} mit Quote ≥ 50 %, ${b.fremd.ueber10} über 10 %. Quote = Zählungen / wahre Wiederholungen (Störungen: je Satz).`, '')
  if (b.fremd.paare.length) {
    const vorher = new Map((o.vorher?.fremd.paare ?? []).map((p) => [`${p.regel}|${p.bewegung}`, p]))
    out.push(`| Regel | Bewegung | Art | Sätze | gezählt | Quote | Quote unterstützt |${o.vorher ? ' vorher |' : ''}`, `|---|---|---|---:|---:|---:|---:|${o.vorher ? '---:|' : ''}`)
    for (const p of b.fremd.paare) out.push(`| ${p.regel} | ${p.bewegung} | ${p.art} | ${p.saetze} | ${p.erkannt} | ${pz(p.quote)} | ${pz(p.quoteUnterstuetzt)} |${o.vorher ? ` ${pz(vorher.get(`${p.regel}|${p.bewegung}`)?.quote ?? 0)} |` : ''}`)
    if (o.vorher) {
      const jetzt = new Set(b.fremd.paare.map((p) => `${p.regel}|${p.bewegung}`))
      const weg = o.vorher.fremd.paare.filter((p) => !jetzt.has(`${p.regel}|${p.bewegung}`))
      for (const p of weg) out.push(`| ${p.regel} | ${p.bewegung} | ${p.art} | ${p.saetze} | 0 | 0,0 % | 0,0 % | ${pz(p.quote)} |`)
    }
    out.push('')
  }
  return out.join('\n')
}

/** Das ganze Dokument `docs/r12/kennzahlen.md` aus den Berichten (vorher: eingefrorene Basis, gleiche Datensätze). */
export function kennzahlenDokument(nach: readonly Bericht[], vorher: readonly Bericht[], stand: { zaehler: string; generator: string }): string {
  return [
    '# Kennzahlen der Bewegungserkennung (R12.19b)',
    '',
    '<!-- erzeugt von tests/motion/kennzahlen.spec.ts (MOTION_KENNZAHLEN=1), nicht von Hand ändern -->',
    '',
    `Synthetisch (Stufe 3), keine realen Aufnahmen, keine Referenzmessung, kein Echtgerät. Zähler ${stand.zaehler}, Generator ${stand.generator}. Vorher: Zähler vor R12.19b, gleiche Fälle (\`docs/r12/kennzahlen-r12-18.json\`).`,
    '',
    '«Unterstützt»: Ansichten, die die Regel bewertet (Regelansicht; schräg nur, wenn das Modell schräg trägt). Präzision und Trefferquote beziehen sich auf die eigene Regel der Bewegung; fremde Regeln stehen getrennt als Fehlzählquote je Paar. «Modell»: angenommene Rauschprofile, nicht an den Posenmodellen gemessen (tests/motion/pruefdaten.ts).',
    '',
    ...nach.map((b) => berichtAlsMarkdown(b, { vorher: vorher.find((v) => v.datensatz === b.datensatz) })),
  ].join('\n')
}
