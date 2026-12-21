/**
 * Messverfahren für die Wiederholungszählung (reine Funktionen, ohne Datenzugriff).
 *
 * Diese Datei liest keine Dateien, startet keine Werkzeuge und kennt weder das
 * Testsperre-Gate noch Datensätze. Eingang ist eine Liste von Falldatensätzen,
 * die der Aufrufer bereits zusammengestellt hat. Ausgang ist ein Bericht mit
 * Eingangsfällen, ausgeschlossenen Fällen, Ausschlussgründen und Abdeckung.
 *
 * Regeln:
 * - Jede Quote steht nur zusammen mit ihrer Abdeckung und ihrem Nenner im Bericht.
 *   Es gibt keine nackte Trefferquote.
 * - Ausgeschlossene Fälle zählen nicht in die Quoten, werden aber immer mit
 *   Anzahl und Grund ausgewiesen.
 * - Abgelehnte Auswertungen erzeugen keine Zählung. Ihre wahren Wiederholungen
 *   stehen gesondert als «nicht bewertet», nicht als «nicht erkannt».
 * - Keine Zählregel und keine Schwelle wird hier festgelegt. Die Toleranz
 *   (Standard ±1) ist ein Parameter des Aufrufers.
 *
 * Begriffe:
 * - Eingang: alle übergebenen Fälle.
 * - ausgeschlossen: vor der Auswertung aus einem benannten Grund ausgeschieden.
 * - auswertbar: Eingang ohne ausgeschlossene Fälle.
 * - zählend: Fälle mit einer Zählung (gezaehlt oder unsicher).
 * - abgelehnt: Auswertung verweigert, keine Zählung.
 */

export const FORMAT = 'kydon.messverfahren.v1'

/** Zulässige Ergebnisarten eines Falls. */
export const ERGEBNISSE = Object.freeze(['gezaehlt', 'unsicher', 'abgelehnt', 'ausgeschlossen'])

/** Zählende Ergebnisarten: Es liegt eine Zählung vor. */
const ZAEHLEND = new Set(['gezaehlt', 'unsicher'])

/** z-Wert für 95 % (zweiseitig, Normalverteilung). */
export const Z_95 = 1.959963984540054

/** Standardtoleranz für «innerhalb ±n Wiederholungen». */
export const TOLERANZ_STANDARD = 1

// ---------------------------------------------------------------------------
// Validierung
// ---------------------------------------------------------------------------

const istGanzzahl = (x) => Number.isInteger(x) && x >= 0

/**
 * Prüft einen Falldatensatz. Wirft bei fehlerhaften Eingaben, damit keine
 * stillen Lücken in die Quoten geraten.
 */
export function pruefeFall(f) {
  if (!f || typeof f !== 'object') throw new TypeError('Fall ist kein Objekt')
  if (typeof f.id !== 'string' || f.id === '') throw new TypeError('Fall ohne id')
  if (typeof f.uebung !== 'string' || f.uebung === '') throw new TypeError(`Fall ${f.id}: uebung fehlt`)
  if (typeof f.ansicht !== 'string' || f.ansicht === '') throw new TypeError(`Fall ${f.id}: ansicht fehlt`)
  if (!ERGEBNISSE.includes(f.ergebnis)) throw new TypeError(`Fall ${f.id}: unbekanntes ergebnis «${f.ergebnis}»`)

  if (f.wahr !== undefined && f.wahr !== null && !istGanzzahl(f.wahr)) {
    throw new TypeError(`Fall ${f.id}: wahr muss eine ganze Zahl ≥ 0 oder null sein`)
  }

  if (ZAEHLEND.has(f.ergebnis)) {
    if (!istGanzzahl(f.wahr)) throw new TypeError(`Fall ${f.id}: zählender Fall braucht wahr als ganze Zahl ≥ 0`)
    if (!istGanzzahl(f.gemessen)) throw new TypeError(`Fall ${f.id}: zählender Fall braucht gemessen als ganze Zahl ≥ 0`)
    if (f.zugeordnet !== undefined) {
      if (!istGanzzahl(f.zugeordnet) || f.zugeordnet > Math.min(f.wahr, f.gemessen)) {
        throw new TypeError(`Fall ${f.id}: zugeordnet muss zwischen 0 und min(wahr, gemessen) liegen`)
      }
    }
  } else if (f.gemessen !== undefined && f.gemessen !== null) {
    throw new TypeError(`Fall ${f.id}: ${f.ergebnis} darf keine Zählung haben`)
  }

  if (f.ergebnis === 'ausgeschlossen' || f.ergebnis === 'abgelehnt') {
    if (typeof f.grund !== 'string' || f.grund.trim() === '') {
      throw new TypeError(`Fall ${f.id}: ${f.ergebnis} braucht einen Grund`)
    }
  }
  return f
}

/** Prüft eine Falliste: gültige Einzelfälle, keine doppelten ids. */
export function pruefeFaelle(faelle) {
  if (!Array.isArray(faelle)) throw new TypeError('Falliste ist kein Array')
  const ids = new Set()
  for (const f of faelle) {
    pruefeFall(f)
    if (ids.has(f.id)) throw new TypeError(`doppelte id ${f.id}`)
    ids.add(f.id)
  }
  return faelle
}

// ---------------------------------------------------------------------------
// Fallbezogene Größen
// ---------------------------------------------------------------------------

/** Zählabweichung eines Falls (gemessen − wahr), oder null ohne Zählung. */
export function zaehlabweichung(f) {
  return ZAEHLEND.has(f.ergebnis) ? f.gemessen - f.wahr : null
}

/** Wiederholungsfehler eines Falls. Nur zählende Fälle, sonst null. */
export function wiederholungsFehler(f) {
  if (!ZAEHLEND.has(f.ergebnis)) return null
  const zugeordnet = f.zugeordnet ?? Math.min(f.wahr, f.gemessen)
  return {
    zugeordnet,
    falschPositiv: f.gemessen - zugeordnet,
    nichtErkannt: f.wahr - zugeordnet,
  }
}

// ---------------------------------------------------------------------------
// Statistik
// ---------------------------------------------------------------------------

/**
 * Wilson-Konfidenzintervall für einen Anteil k von n.
 * Ohne Stichprobe (n = 0) gibt es kein Intervall: null.
 */
export function wilsonIntervall(k, n, z = Z_95) {
  if (!istGanzzahl(n) || !istGanzzahl(k) || k > n) {
    throw new TypeError('wilsonIntervall: k und n müssen ganze Zahlen mit 0 ≤ k ≤ n sein')
  }
  if (n === 0) return null
  const p = k / n
  const z2 = z * z
  const nenner = 1 + z2 / n
  const mitte = (p + z2 / (2 * n)) / nenner
  const halb = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / nenner
  return {
    quote: p,
    untergrenze: Math.max(0, mitte - halb),
    obergrenze: Math.min(1, mitte + halb),
    k,
    n,
  }
}

/**
 * Planungsgröße für eine gewünschte Halbbreite des Konfidenzintervalls
 * (Normalnäherung: n = z² · p (1 − p) / h²). Ohne Annahme für p gilt p = 0,5.
 * Dies ist eine Planungsformel, keine Auswertung.
 */
export function stichprobenBedarf({ halbbreite, quote = 0.5, z = Z_95 } = {}) {
  if (!(halbbreite > 0 && halbbreite < 1)) throw new RangeError('halbbreite muss zwischen 0 und 1 liegen')
  if (!(quote >= 0 && quote <= 1)) throw new RangeError('quote muss zwischen 0 und 1 liegen')
  return Math.ceil((z * z * quote * (1 - quote)) / (halbbreite * halbbreite))
}

/** Quote mit Nenner und Konfidenzintervall. Nenner 0 → Quote und Intervall null. */
function quote(k, n) {
  return { k, n, quote: n > 0 ? k / n : null, konfidenz95: wilsonIntervall(k, n) }
}

// ---------------------------------------------------------------------------
// Abdeckung und Ausschlüsse
// ---------------------------------------------------------------------------

/**
 * Abdeckung über alle Eingangsfälle. «zaehlend» bedeutet, dass eine Zählung
 * vorliegt. Die Quote über den Eingang ist die Hauptquote.
 */
export function abdeckung(faelle) {
  const eingang = faelle.length
  const ausgeschlossen = faelle.filter((f) => f.ergebnis === 'ausgeschlossen').length
  const auswertbar = eingang - ausgeschlossen
  const zaehlend = faelle.filter((f) => ZAEHLEND.has(f.ergebnis)).length
  return {
    eingang,
    ausgeschlossen,
    auswertbar,
    zaehlend,
    quoteEingang: quote(zaehlend, eingang),
    quoteAuswertbar: quote(zaehlend, auswertbar),
  }
}

/** Ausschlussgründe, gezählt und mit ids nachvollziehbar. Immer ausgewiesen, auch leer. */
export function ausschlussgruende(faelle) {
  const nachGrund = new Map()
  for (const f of faelle) {
    if (f.ergebnis !== 'ausgeschlossen') continue
    if (!nachGrund.has(f.grund)) nachGrund.set(f.grund, [])
    nachGrund.get(f.grund).push(f.id)
  }
  const gruende = [...nachGrund.entries()]
    .map(([grund, ids]) => ({ grund, anzahl: ids.length, ids: [...ids].sort() }))
    .sort((a, b) => b.anzahl - a.anzahl || a.grund.localeCompare(b.grund))
  return { anzahl: gruende.reduce((s, g) => s + g.anzahl, 0), gruende }
}

// ---------------------------------------------------------------------------
// Bericht
// ---------------------------------------------------------------------------

/**
 * Vollständiger Bericht über eine Falliste. Enthält immer Eingang, Ausschlüsse,
 * Ausschlussgründe und Abdeckung. Jede Quote steht mit Nenner und Intervall da.
 *
 * Optionen:
 * - toleranz: Anzahl Wiederholungen für «innerhalb ±n» (Standard 1).
 * - kleinStichprobe: Schwelle, unter der der Bericht einen Hinweis setzt (Standard 30).
 */
export function berichtBauen(faelle, { toleranz = TOLERANZ_STANDARD, kleinStichprobe = 30 } = {}) {
  pruefeFaelle(faelle)
  if (faelle.length === 0) throw new Error('berichtBauen: keine Eingangsfälle, daher keine Quote')
  if (!istGanzzahl(toleranz)) throw new TypeError('toleranz muss eine ganze Zahl ≥ 0 sein')

  const abd = abdeckung(faelle)
  const zaehlend = faelle.filter((f) => ZAEHLEND.has(f.ergebnis))
  const abgelehnt = faelle.filter((f) => f.ergebnis === 'abgelehnt')
  const unsicher = faelle.filter((f) => f.ergebnis === 'unsicher')
  const ausgeschl = ausschlussgruende(faelle)

  const abw = zaehlend.map((f) => f.gemessen - f.wahr)
  const exakt = abw.filter((d) => d === 0).length
  const innerhalb = abw.filter((d) => Math.abs(d) <= toleranz).length
  const ueber = abw.filter((d) => d > 0).length
  const unter = abw.filter((d) => d < 0).length
  const mae = abw.length ? abw.reduce((s, d) => s + Math.abs(d), 0) / abw.length : null

  const fehler = zaehlend.map(wiederholungsFehler)
  const falschPositiv = fehler.reduce((s, x) => s + x.falschPositiv, 0)
  const nichtErkannt = fehler.reduce((s, x) => s + x.nichtErkannt, 0)
  const wahrGesamt = zaehlend.reduce((s, f) => s + f.wahr, 0)
  const zugeordnetGesamt = fehler.reduce((s, x) => s + x.zugeordnet, 0)

  const nichtBewertetWdh = abgelehnt.reduce((s, f) => s + (f.wahr ?? 0), 0)

  const hinweise = []
  if (abd.zaehlend < kleinStichprobe) {
    hinweise.push(`Stichprobe klein: ${abd.zaehlend} zählende Fälle (Schwelle ${kleinStichprobe}). Intervalle sind entsprechend breit.`)
  }
  if (abd.quoteEingang.quote !== null && abd.quoteEingang.quote < 1) {
    hinweise.push(`Abdeckung ${abd.zaehlend} von ${abd.eingang} Eingangsfällen. Quoten gelten nur für die gezählten Fälle.`)
  }

  return Object.freeze({
    format: FORMAT,
    toleranz,
    eingang: abd.eingang,
    abdeckung: abd,
    ausschluss: { anzahl: ausgeschl.anzahl, gruende: ausgeschl.gruende },
    ergebnisse: {
      gezaehlt: faelle.filter((f) => f.ergebnis === 'gezaehlt').length,
      unsicher: unsicher.length,
      abgelehnt: abgelehnt.length,
      ausgeschlossen: ausgeschl.anzahl,
    },
    anteile: {
      unsicher: quote(unsicher.length, abd.zaehlend),
      abgelehnt: quote(abgelehnt.length, abd.auswertbar),
    },
    zaehlung: {
      exakt: quote(exakt, zaehlend.length),
      innerhalbToleranz: quote(innerhalb, zaehlend.length),
      ueberzaehlt: quote(ueber, zaehlend.length),
      unterzaehlt: quote(unter, zaehlend.length),
      mittlereAbsoluteAbweichung: mae,
      nFaelle: zaehlend.length,
    },
    wiederholungen: {
      wahr: wahrGesamt,
      zugeordnet: zugeordnetGesamt,
      falschPositiv,
      nichtErkannt,
      nichtBewertet: nichtBewertetWdh,
      falschPositivJeFall: zaehlend.length ? falschPositiv / zaehlend.length : null,
    },
    stichprobe: {
      zaehlend: zaehlend.length,
      kleinSchwelle: kleinStichprobe,
      bedarfHalbbreite5Prozent: stichprobenBedarf({ halbbreite: 0.05 }),
    },
    hinweise,
  })
}

/**
 * Gruppiert Fälle nach einem Schlüssel und erstellt je Gruppe einen vollständigen
 * Bericht. Jede Gruppe trägt ihre eigene Abdeckung. Leere Gruppen fehlen.
 */
export function nachGruppe(faelle, schluessel, optionen) {
  pruefeFaelle(faelle)
  const gruppen = new Map()
  for (const f of faelle) {
    const k = schluessel(f)
    if (!gruppen.has(k)) gruppen.set(k, [])
    gruppen.get(k).push(f)
  }
  const ausgabe = {}
  for (const k of [...gruppen.keys()].sort()) ausgabe[k] = berichtBauen(gruppen.get(k), optionen)
  return ausgabe
}

/** Ergebnisse je Übung und je Kameraperspektive, und je Kombination aus beidem. */
export function ergebnisseJeUebungUndAnsicht(faelle, optionen) {
  return {
    jeUebung: nachGruppe(faelle, (f) => f.uebung, optionen),
    jeAnsicht: nachGruppe(faelle, (f) => f.ansicht, optionen),
    jeUebungUndAnsicht: nachGruppe(faelle, (f) => `${f.uebung} | ${f.ansicht}`, optionen),
  }
}
