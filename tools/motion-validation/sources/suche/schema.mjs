// Gemeinsames Kandidatenschema für das Quellenregister (R13.2 / R13.3).
//
// Ein Kandidat ist ein Eintrag, den eine Suche gefunden hat. Felder, die eine Quelle nicht liefert,
// bleiben `null` – nie raten. `bestaetigt` sagt, welche Felder am Original geprüft wurden; alles
// andere gilt als unbestätigt. Die Lizenzbewertung (R13.3) wird erst nach Prüfung am Original
// ausgefüllt (Agent R13-R/R13-D), die Suche selbst setzt nur `lizenz.angabe` aus den Metadaten.
//
// Das Schema ist mit `docs/r13/recherche.json` identisch; `quellen.json` (R13-D) soll dieselben
// Schlüssel verwenden (Abgleich offen, siehe docs/r13/recherche.md §Schema).

export const SCHEMA_VERSION = 'kydon.quelle.v1';

/** Leerer Kandidat mit allen Feldern aus R13.2 und R13.3. */
export function leererKandidat() {
  return {
    schema: SCHEMA_VERSION,
    id: null, // stabiler Schlüssel: doi:<doi> oder url:<url>
    name: null,
    herkunft: null, // Repositorium / Herausgeber
    doi: null,
    url: null,
    version: null,
    veroeffentlicht: null, // ISO-Datum
    lizenz: {
      angabe: null, // wörtlich aus den Metadaten / vom Original
      spdx: null,
      bedingungen: null, // Zugangsbedingungen (Anmeldung, Vereinbarung, Anfrage …)
      kommerziell: null, // 'ja' | 'nein' | 'unklar'
      produktentwicklung: null,
      training: null,
      benchmarking: null,
      abgeleiteteDaten: null, // Veröffentlichung abgeleiteter Daten
      freigabeNoetig: null, // true bei NC/unklar: «Freigabe nötig»
    },
    personen: null,
    uebungen: [],
    videos: null,
    wiederholungen: null,
    perspektiven: null,
    aufloesung: null,
    bildrate: null,
    referenzverfahren: null, // z. B. 'marker', 'kraftmessplatte', 'encoder', 'manuell', 'kamera-fremdmodell', 'keine'
    volumenBytes: null,
    dateien: [], // { name, groesse, url, pruefsumme } aus der API-Dateiliste
    eignung: null, // Freitext + Bewertung
    einschraenkungen: null,
    rang: null, // Ordnung nach Eignung und Zulässigkeit (1 = beste)
    fundstellen: [], // { api, abfrage, sprache, abgerufen }
    bestaetigt: [], // Feldnamen, die am Original geprüft wurden
    beschreibung: null, // gekürzt aus den Metadaten
    quelleRoh: null, // Repositorium-Kennung (z. B. zenodo:123)
  };
}

/** Normalisiert eine DOI auf Kleinbuchstaben ohne Präfix-URL. */
export function normDoi(doi) {
  if (!doi) return null;
  return String(doi).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:/i, '').toLowerCase();
}

/** Schlüssel für die Deduplizierung über Quellen hinweg. */
export function schluessel(k) {
  // Versions-DOIs (Figshare ".v1", Zenodo-Versionen) bleiben getrennt; gleiche DOI = gleicher Eintrag.
  if (k.doi) return 'doi:' + normDoi(k.doi);
  if (k.url) return 'url:' + k.url.replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase();
  return 'name:' + (k.name || '').toLowerCase();
}

/** Führt zwei Kandidaten mit gleichem Schlüssel zusammen (erste nicht-leere Angabe gewinnt). */
export function zusammenfuehren(a, b) {
  const out = { ...a };
  for (const [f, v] of Object.entries(b)) {
    if (f === 'fundstellen') out.fundstellen = [...a.fundstellen, ...v];
    else if (f === 'dateien') out.dateien = a.dateien.length ? a.dateien : v;
    else if (f === 'lizenz') {
      out.lizenz = { ...a.lizenz };
      for (const [lf, lv] of Object.entries(v)) if (out.lizenz[lf] == null && lv != null) out.lizenz[lf] = lv;
    } else if (out[f] == null || (Array.isArray(out[f]) && out[f].length === 0)) out[f] = v;
  }
  return out;
}

/** Grobe Lizenzvorbewertung nur aus dem SPDX-/Lizenztext. Ersetzt keine Prüfung am Original. */
export function lizenzVorbewertung(angabe) {
  const t = (angabe || '').toLowerCase();
  if (!t) return { kommerziell: 'unklar', freigabeNoetig: true };
  if (/\bnc\b|-nc-|non[- ]?commercial|research (use|purposes) only|academic/.test(t))
    return { kommerziell: 'nein', freigabeNoetig: true };
  if (/cc0|cc-zero|creative commons zero|public domain|pddl|cc-by(?!-nc)|cc by(?! ?-?nc)|creative commons attribution(?! non)|odc-by|mit|apache|bsd/.test(t))
    return { kommerziell: 'ja', freigabeNoetig: false };
  return { kommerziell: 'unklar', freigabeNoetig: true };
}
