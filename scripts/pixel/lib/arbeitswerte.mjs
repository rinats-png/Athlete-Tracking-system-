// Vorläufige Arbeitswerte der Pixel-Auswertung (R13.22-P, Abschnitt 3 der Freigabe).
//
// Drei Werte bestimmen, wann die Drosselung als Indiz bewertet wird. Sie sind VORLÄUFIG: die Festlegung
// steht noch aus (Betreiberentscheidung). Sie sind deshalb konfigurierbar, nicht fest im Code verdrahtet.
//
//   KYDON_PIXEL_MINDESTABLESUNGEN   ganze Zahl ≥ 1   Standard 6   Mindestzahl Bildraten-Ablesungen nach dem Einlauf
//   KYDON_PIXEL_DROSSELUNGSFAKTOR   Zahl zwischen 0 und 1   Standard 0,8   Verhältnis letztes zu erstem Drittel
//   KYDON_PIXEL_THERMALSTUFE        ganze Zahl 0–6   Standard 2   ab dieser Android-Thermalstufe gilt der Abfall als auffällig
//
// Ungültige Umgebungswerte werden nicht stillschweigend ersetzt: sie brechen mit einer klaren Meldung ab.
// Der Bericht weist aus, ob ein Wert aus dem Standard oder aus der Umgebung stammt.
//
// Rein: keine Ein- und Ausgabe außer dem Lesen der übergebenen Umgebung.

export const ARBEITSWERTE_STANDARD = Object.freeze({
  mindestAblesungen: 6,
  drosselungFaktor: 0.8,
  thermalStufe: 2,
})

/** Name der Umgebungsvariable je Arbeitswert. */
export const ARBEITSWERT_ENV = Object.freeze({
  mindestAblesungen: 'KYDON_PIXEL_MINDESTABLESUNGEN',
  drosselungFaktor: 'KYDON_PIXEL_DROSSELUNGSFAKTOR',
  thermalStufe: 'KYDON_PIXEL_THERMALSTUFE',
})

const PRUEFUNG = {
  mindestAblesungen: { typ: 'ganzzahl', min: 1, max: 1000 },
  drosselungFaktor: { typ: 'zahl', min: 0, max: 1, exklusiv: true },
  thermalStufe: { typ: 'ganzzahl', min: 0, max: 6 },
}

/** Liest eine Zahl; Komma und Punkt sind beide zulässig. Gibt NaN bei Unsinn zurück. */
function zahlAus(text) {
  const t = String(text).trim().replace(',', '.')
  if (!/^[-+]?\d+(\.\d+)?$/.test(t)) return NaN
  return Number(t)
}

/**
 * Lädt die Arbeitswerte aus der Umgebung (Standard, wenn nicht gesetzt).
 * Rückgabe: { werte: {...}, quelle: { schluessel: 'standard' | 'umgebung' } }
 * Wirft Error bei ungültigem Umgebungswert.
 */
export function ladeArbeitswerte(env = process.env) {
  const werte = { ...ARBEITSWERTE_STANDARD }
  const quelle = {}
  for (const [schluessel, name] of Object.entries(ARBEITSWERT_ENV)) {
    const roh = env[name]
    if (roh === undefined || String(roh).trim() === '') {
      quelle[schluessel] = 'standard'
      continue
    }
    const wert = zahlAus(roh)
    const regel = PRUEFUNG[schluessel]
    const ganz = Number.isInteger(wert)
    const passt =
      Number.isFinite(wert) &&
      (regel.typ !== 'ganzzahl' || ganz) &&
      wert >= regel.min &&
      wert <= regel.max &&
      !(regel.exklusiv && wert === regel.min) &&
      !(regel.exklusiv && wert === regel.max)
    if (!passt) {
      const bereich = regel.typ === 'ganzzahl' ? `ganze Zahl von ${regel.min} bis ${regel.max}` : `Zahl größer ${regel.min} und kleiner ${regel.max}`
      throw new Error(`${name}=«${roh}» ist ungültig (erlaubt: ${bereich}).`)
    }
    werte[schluessel] = wert
    quelle[schluessel] = 'umgebung'
  }
  return { werte, quelle }
}

/** Kurzform für den Bericht: nur die Werte, mit Herkunft je Wert. */
export function arbeitswerteText({ werte, quelle }) {
  const kurz = (k) => `${werte[k]} (${quelle[k] === 'umgebung' ? 'Umgebung' : 'Standard'})`
  return `Mindestablesungen ${kurz('mindestAblesungen')}; Drosselungsfaktor ${kurz('drosselungFaktor')}; Thermalstufe ${kurz('thermalStufe')}`
}
