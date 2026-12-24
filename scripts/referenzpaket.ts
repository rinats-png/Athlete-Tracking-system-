import { isDeepStrictEqual } from 'node:util'
import { EINTRAEGE } from '../src/data/referenceBase/entries.generated.ts'
import { FORSCHUNG_EINTRAEGE } from '../src/data/referenceBase/forschung.generated.ts'
import { entpackt, type Paket, type Zeile } from '../src/data/referenceBase/paket.ts'
import type { ReferenzEintrag } from '../src/data/referenceBase/schema.ts'
import { WITHDRAWN_WITHHELD } from '../src/data/referencesWithdrawn.ts'
import { frueherAngebunden, referencesFromBase, withheldFromBase } from '../src/data/referencesBase.ts'

/**
 * Referenzbasis für das ausgelieferte Paket.
 *
 * Die Dateien `*.generated.ts` tragen je Zeile alles, was die Bauprüfung
 * braucht: Fundstelle, Messverfahren im Wortlaut, Prüfvermerk, Historie. Die
 * App liest davon nur, was `referencesBase.ts` auswertet. Der Rest käme bei
 * jedem Start mit über die Leitung und bleibt hier weg. Die Quellenangabe
 * (CC BY) ist `nutzung.namensnennung` und bleibt.
 */
function gemeinsam(e: ReferenzEintrag) {
  const { appMethoden, appProtokolle, appVorgaben, abrunden, protokollhinweis } = e.verfahren
  return ohneLeere({
    kategorien: e.kategorien, testSlug: e.testSlug, metricKey: e.metricKey, richtung: e.richtung,
    // Vom Hinweis zählt nur, ob es ihn gibt; der Wortlaut steht zweisprachig in `texte.ts`.
    verfahren: ohneLeere({ appMethoden, appProtokolle, appVorgaben, abrunden, protokollhinweis: protokollhinweis ? '1' : null }),
    gruppe: { id: e.gruppe.id, kohorte: e.gruppe.kohorte },
    sport: e.sport, disziplin: e.disziplin, niveau: e.niveau && { stufen: e.niveau.stufen }, position: e.position,
    gewichtsklasse: e.gewichtsklasse, koerpergewichtKg: e.koerpergewichtKg, qualitaet: e.qualitaet,
    nutzung: { art: e.nutzung.art, status: e.nutzung.status, namensnennung: e.nutzung.namensnennung },
    pruefung: { leser: e.pruefung.leser },
    // Es zählt nur, ob eine Altersgrenze angenommen ist: dann gibt es keinen Fremdvergleich.
    altersannahme: e.alter.annahme == null ? null : '1',
  })
}

/** Ohne leere Felder: `entpackt` setzt sie wieder auf `null`. */
const ohneLeere = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))

/** Gemeinsame Angaben je Gruppe und Perzentilleisten einmal, die Zeilen verweisen darauf. */
export function verpackt(eintraege: readonly ReferenzEintrag[]): Paket {
  const platz = new Map<string, number>()
  const einmal = <T>(liste: T[], wert: T) => {
    const schluessel = JSON.stringify(wert)
    if (!platz.has(schluessel)) platz.set(schluessel, liste.push(wert) - 1)
    return platz.get(schluessel)!
  }
  const gruppen: object[] = []
  const leisten: number[][] = []
  const zeilen = eintraege.map((e): Zeile => {
    const s = e.statistik
    return [
      einmal(gruppen, gemeinsam(e)), e.id, e.alter.art, e.alter.min, e.alter.max, e.geschlecht, e.n,
      s.art === 'perzentile'
        ? [einmal(leisten, s.werte.map((w) => w.p)), s.werte.map((w) => w.wert), ...(s.gesperrt || s.medianKi95 ? [s.gesperrt ?? null, s.medianKi95 ?? null] : [])] as [number, number[]]
        : { ...s, beschreibung: undefined },
    ]
  })
  return JSON.parse(JSON.stringify({ gruppen, leisten, zeilen }))
}

/**
 * Der Paketinhalt als Quelltext: was mehrfach vorkommt (Namensnennung, Verfahren,
 * Niveaustufen …), steht einmal als Konstante. Gelesen wird dasselbe Objekt.
 */
export function alsQuelltext(wert: unknown): { konstanten: string; ausdruck: string } {
  const anzahl = new Map<string, number>()
  const zaehlen = (v: unknown) => {
    if (!v || (typeof v !== 'object' && typeof v !== 'string')) return
    const k = JSON.stringify(v)
    anzahl.set(k, (anzahl.get(k) ?? 0) + 1)
    if (typeof v === 'object' && anzahl.get(k) === 1) Object.values(v).forEach(zaehlen)
  }
  zaehlen(wert)
  const namen = new Map<string, string>()
  const konstanten: string[] = []
  const schreiben = (v: unknown): string => {
    const k = JSON.stringify(v)
    const bekannt = namen.get(k)
    if (bekannt) return bekannt
    const text =
      Array.isArray(v) ? `[${v.map(schreiben).join(',')}]`
      : v && typeof v === 'object' ? `{${Object.entries(v).map(([f, x]) => `${JSON.stringify(f)}:${schreiben(x)}`).join(',')}}`
      : k
    // Kurzes lohnt nicht: die Konstante selbst kostet rund zehn Zeichen.
    if (k.length < 24 || (anzahl.get(k) ?? 0) < 2) return text
    const name = `k${namen.size}`
    namen.set(k, name)
    konstanten.push(`const ${name} = ${text}`)
    return name
  }
  const ausdruck = schreiben(wert)
  return { konstanten: konstanten.join('\n'), ausdruck }
}

/**
 * Alles, was die App aus der Basis macht: Vergleiche, Sperren, Prüfvermerk und
 * jede Gruppe unter jeder Bindung, wie das Archiv sie braucht — auch Angaben,
 * die heute kein Vergleich nutzt (Rundung der SJFT-Klassen).
 */
function abgeleitet(eintraege: readonly ReferenzEintrag[]) {
  const gruppen = [...new Set(eintraege.map((e) => e.gruppe.id))]
  return [
    referencesFromBase(eintraege),
    withheldFromBase(eintraege),
    eintraege.map((e) => [e.id, e.pruefung.leser]),
    ...([undefined, 'stufe', 'orientierung', 'mittelwert', 'mittel_orientierung', 'feldrang'] as const).map((b) => frueherAngebunden(gruppen, b, eintraege)),
  ]
}

/** Bricht ab, sobald ein Vergleich aus dem gekürzten Bestand anders ausfiele als aus dem vollen, auch im Archiv. */
export function sicherGleich(eintraege: readonly ReferenzEintrag[], kurz: readonly ReferenzEintrag[]): void {
  if (!isDeepStrictEqual(abgeleitet(kurz), abgeleitet(eintraege)))
    throw new Error('Referenzpaket: der gekürzte Bestand vergleicht anders als der volle (scripts/referenzpaket.ts, gemeinsam)')
}

const DATEIEN: Record<string, [string, readonly ReferenzEintrag[]]> = {
  'entries.generated.ts': ['EINTRAEGE', EINTRAEGE],
  'forschung.generated.ts': ['FORSCHUNG_EINTRAEGE', FORSCHUNG_EINTRAEGE],
}

/** Vite-Baustein, nur für den Bau: ersetzt die Liste, lässt die übrigen Ausfuhren (Version) stehen. */
export function referenzpaket() {
  return {
    name: 'kydon-referenzpaket',
    apply: 'build' as const,
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      // Von den zurückgezogenen Vergleichen liest die App nur, wen die Sperre trifft. Fundstelle, Befund und
      // alte Regelkennungen sind Pflegeangaben (`check:refbase`) und bleiben beim Bau draussen.
      if (id.endsWith('/src/data/referencesWithdrawn.ts'))
        return { code: `export const WITHDRAWN_WITHHELD = JSON.parse(${JSON.stringify(JSON.stringify(WITHDRAWN_WITHHELD))})\n`, map: null }
      const treffer = Object.entries(DATEIEN).find(([datei]) => id.endsWith(`/src/data/referenceBase/${datei}`))
      if (!treffer) return null
      const [name, eintraege] = treffer[1]
      const paket = verpackt(eintraege)
      const { konstanten, ausdruck } = alsQuelltext(paket)
      // Geprüft wird, was wirklich ausgeliefert wird: der erzeugte Quelltext, ausgewertet.
      sicherGleich(eintraege, entpackt(new Function(`${konstanten}\nreturn ${ausdruck}`)() as Paket))
      const version = code.match(/^export const \w+_VERSION = '[^']+'$/gm)
      if (version?.length !== 1) throw new Error(`Referenzpaket: ${treffer[0]} nennt nicht genau eine Version`)
      return {
        code: `import { entpackt } from './paket.ts'\n${version[0]}\n${konstanten}\nexport const ${name} = entpackt(${ausdruck})\n`,
        map: null,
      }
    },
  }
}
