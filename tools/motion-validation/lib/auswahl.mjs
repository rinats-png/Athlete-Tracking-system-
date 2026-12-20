/**
 * Auswahl der Videos eines Manifests (R13.9): Teilmengen, Wiederaufnahme und
 * die SPERRE DER TESTGRUPPE.
 *
 * Ein Eintrag mit `gruppe` 'test' oder ohne bekannte Gruppe ('unbekannt')
 * wird nur mit ausdrücklichem Schalter `endtest: true` (CLI `--endtest`)
 * ausgewählt. So bleibt die offizielle Testgruppe bis zur Endbewertung
 * unangetastet: nicht verarbeitet, nicht angesehen. Unbekannte Gruppen gelten
 * vorsichtshalber als gesperrt — lieber ein Video zu wenig als eine Leckage.
 */
export const GESPERRT = new Set(['test', 'unbekannt'])

export function istGesperrt(eintrag) {
  return GESPERRT.has(eintrag.gruppe ?? 'unbekannt')
}

/**
 * @param {{ eintraege: { id: string, gruppe?: string }[] }} manifest
 * @param {{ endtest?: boolean, nur?: string[] | null, limit?: number | null, gruppe?: string | null }} opt
 * @returns {{ auswahl: object[], gesperrt: number }}
 */
export function waehle(manifest, opt = {}) {
  let liste = manifest.eintraege ?? []
  const gesperrt = liste.filter(istGesperrt).length
  if (!opt.endtest) liste = liste.filter((e) => !istGesperrt(e))
  if (opt.gruppe) liste = liste.filter((e) => (e.gruppe ?? 'unbekannt') === opt.gruppe)
  if (opt.nur?.length) {
    const nur = new Set(opt.nur)
    liste = liste.filter((e) => nur.has(e.id) || [...nur].some((n) => e.id.startsWith(n)))
  }
  if (opt.limit != null && opt.limit > 0) liste = liste.slice(0, opt.limit)
  return { auswahl: liste, gesperrt: opt.endtest ? 0 : gesperrt }
}

/**
 * Was die Seite (Erkennung) über ein Video erfahren darf: nur die undurchsichtige
 * Adresse und die Bildzeitstempel. Dateiname, Ordner, Labels, Person und Gruppe
 * bleiben im Manifest (Prüffall: tests/motionValidation/sperre.spec.ts).
 */
export function seitenAuftrag({ token, pts, konfig }) {
  return {
    videoUrl: `/__video/${token}`,
    pts: pts ?? null,
    dekodierung: konfig.dekodierung,
    erkennung: { ...konfig.erkennung },
    leistung: { ...konfig.leistung },
    auswertung: { regeln: [...konfig.regeln] },
  }
}
