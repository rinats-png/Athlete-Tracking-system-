import { isDeepStrictEqual } from 'node:util'
import { EINTRAEGE } from '../src/data/referenceBase/entries.generated.ts'
import { FORSCHUNG_EINTRAEGE } from '../src/data/referenceBase/forschung.generated.ts'
import type { ReferenzEintrag } from '../src/data/referenceBase/schema.ts'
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
function gekuerzt(e: ReferenzEintrag) {
  const { appMethoden, appProtokolle, appVorgaben, abrunden, protokollhinweis } = e.verfahren
  const { beschreibung: _b, ...statistik } = e.statistik
  return {
    gemeinsam: {
      kategorien: e.kategorien, testSlug: e.testSlug, metricKey: e.metricKey, richtung: e.richtung,
      // Vom Hinweis zählt nur, ob es ihn gibt; der Wortlaut steht zweisprachig in `texte.ts`.
      verfahren: { appMethoden, appProtokolle, appVorgaben, abrunden, protokollhinweis: protokollhinweis ? '1' : null },
      gruppe: { id: e.gruppe.id, kohorte: e.gruppe.kohorte },
      sport: e.sport, disziplin: e.disziplin, niveau: e.niveau && { stufen: e.niveau.stufen }, position: e.position,
      gewichtsklasse: e.gewichtsklasse, koerpergewichtKg: e.koerpergewichtKg, qualitaet: e.qualitaet,
      nutzung: { art: e.nutzung.art, status: e.nutzung.status, namensnennung: e.nutzung.namensnennung },
      pruefung: { leser: e.pruefung.leser },
    },
    eigen: { id: e.id, alter: { art: e.alter.art, min: e.alter.min, max: e.alter.max }, geschlecht: e.geschlecht, n: e.n, statistik },
  }
}

/** Gemeinsame Angaben je Gruppe einmal, die Zeilen verweisen darauf. */
export function verpackt(eintraege: readonly ReferenzEintrag[]): { gruppen: object[]; zeilen: [number, object][] } {
  const platz = new Map<string, number>()
  const gruppen: object[] = []
  const zeilen = eintraege.map((e): [number, object] => {
    const { gemeinsam, eigen } = gekuerzt(e)
    const schluessel = JSON.stringify(gemeinsam)
    if (!platz.has(schluessel)) platz.set(schluessel, gruppen.push(gemeinsam) - 1)
    return [platz.get(schluessel)!, eigen]
  })
  return JSON.parse(JSON.stringify({ gruppen, zeilen }))
}

export const entpackt = ({ gruppen, zeilen }: ReturnType<typeof verpackt>) => zeilen.map(([g, z]) => ({ ...gruppen[g], ...z })) as ReferenzEintrag[]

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
    throw new Error('Referenzpaket: der gekürzte Bestand vergleicht anders als der volle (scripts/referenzpaket.ts, gekuerzt)')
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
      const treffer = Object.entries(DATEIEN).find(([datei]) => id.endsWith(`/src/data/referenceBase/${datei}`))
      if (!treffer) return null
      const [name, eintraege] = treffer[1]
      const paket = verpackt(eintraege)
      sicherGleich(eintraege, entpackt(paket))
      const version = code.match(/^export const \w+_VERSION = '[^']+'$/gm)
      if (version?.length !== 1) throw new Error(`Referenzpaket: ${treffer[0]} nennt nicht genau eine Version`)
      return {
        code: `${version[0]}\nconst { gruppen, zeilen } = JSON.parse(${JSON.stringify(JSON.stringify(paket))})\nexport const ${name} = zeilen.map(([g, z]) => ({ ...gruppen[g], ...z }))\n`,
        map: null,
      }
    },
  }
}
