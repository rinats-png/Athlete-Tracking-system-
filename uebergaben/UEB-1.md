# Übergabe UEB-1: Gegenlesen Übersetzungen und Messfehler

Von «Referenzdatenbank 2», 26 Verdichtungen. Sicherer Punkt: kein Lauf offen, nichts ungesichert.

## Auftrag und Stand

Unabhängiges Gegenlesen fremder Zweige: jede neue oder geänderte Zahl gegen das Original, Zuordnung, Lizenz, Wortlaut (nie «Norm», wo es Orientierung ist), Übersetzungen, Beispielperson am Bildschirm. Je ein Ja oder Nein mit Mängelliste an die bauende Sitzung und die Koordination. Auf fremden Zweigen nichts ändern.

| Zweig | Urteil |
|---|---|
| b-zufall 0f076ee2 | Ja, eingemischt |
| b-testvorbereitung-2 6ca21889 | Ja |
| b-quellenwortlaut beb33a74 | Ja. Sprachen gelesen; Volltext-Kennzeichen und Evidenzstufen der Pläne nicht an den Quellen geprüft |
| b-referenzen-3 1c1c590e | Ja |
| b-uebungsnamen 4c2c8dc3 | Ja, alle sieben Änderungen im Text gefunden |
| b-texte-pflicht bcc6760f | Nein; neu geliefert als 8aa01fb2, NOCH NICHT gelesen |

## Dateien und Commits

Alles auf cloud/b-lueckenquellen 00419a93, Ordner docs/forschung/:
- gegenpruefung-pflichttexte.md (mit Herleitung der Mindestlast), gegenpruefung-uebungsnamen.md, gegenpruefung-quellenwortlaut-sprachen.md, gegenpruefung-referenzen-2.md, gegenpruefung-testvorbereitung.md, gegenpruefung-zufall.md
- Skripte: scripts/forschung/sprungprofil-mindestlast.mjs, sprungprofil-ablese.mjs, zufall-gegenrichtung.mjs; Ausgaben unter docs/forschung/formeln/ und zufall/

## Entscheidungen

- Sprungprofil: Sperre nach Mindestlast statt 5,8-%-Regel. Grösste Zusatzlast ≥ 0,5 × Körpermasse − 2,5 kg. KYDON-Festlegung. Nur gerechneter Wert mit Vorbehalt, keine Deutung, keine Aufforderung zu mehr Last, keine Bestleistung, kein Ziel.
- Das Aufwärmen heisst «nicht eingerechnet».

## Offene Fehler

1. b-texte-pflicht, laut Korrekturen auf 8aa01fb2 behoben, nicht nachgeprüft: falscher Grund, wenn die Gerade nicht fällt; Text dimsNoReference («keine Vergleichswerte» statt «ohne Einstufung»).

## Schon geprüfte Wege

- 5,8 % stimmen mit Lindberg 2021, Tab. 3 überein (10.1371/journal.pone.0245791). Als Sperre verzerrt die Regel Pmax nach unten, weil sie nach dem Ergebnis auswählt. Nicht erneut prüfen.
- Bei der Mindestlast bleibt die Streuung der Einzelwerte gross. Die Simulation nimmt unabhängige Fehler je Sprung an und ist eher zu streng; Eichung in der Ausgabe.
- a11y-axe und Reflow auf bcc6760f: mit einem Arbeiter mehrere Minuten je Fall. Abgebrochen nach fünf von 26 Fällen ohne Fehler, gilt nicht als bestanden.

## Reproduzierbare Fälle

- Falscher Grund: fv_profile_jump, 80 kg, Abdruckweg 35 cm, 40 cm ohne Last, 24 cm mit 20 kg. Nach der Mindestlast ist das schon wegen der Last gesperrt; für den Fall «Gerade fällt nicht» neue Werte suchen.
- Mindestlast: 80 kg mit 0/37,5 kg gibt ein Profil, mit 0/37 kg keines; 81 kg mit 0/40 kg gibt eines.

## Nächster Schritt

1. b-texte-pflicht 8aa01fb2: Zuwachs ab bcc6760f lesen (enthält basis-12 und K3-1). Mindestlast, beide Gründe, kein Ziel; neu «kein Pmax über 100 W/kg»: keine Studie, KYDON-Festlegung laut Kommentar in fieldPhysiology.ts (Stand a38753af, seit 8aa01fb2 nur Kommentar und Doku); Wahl beurteilen. Die Mindestlast stammt von der vorigen Sitzung, bitte unabhängig beurteilen. a11y-axe und Reflow vollständig. Laut Korrekturen 470 betroffene Fälle grün, voller Lauf offen.
2. b-belegzuordnung 6ccddaa2 (BEL-1), Bitte von Wissenschaft 2: je Sprache sechs Texte in src/data/library/i18n/<lang>/index.json, von mir NICHT gelesen. Hinweise (evidence_note) zu MR_K6, MR_TS19, MR_TS22, MR_K2, MR_TS8, dazu bei MR_K6 der Abstand der letzten schweren Einheit mit «(KYDON-Festlegung)». Deutsch: src/data/library/programIndex.json. Der spanische Satz zu K8 ist drin.

Wartet auf andere:
- Betreiber: Lizenzzeile der Handballstudie und Feld «License» auf osf.io/rmbqv von Hand ansehen; Versand der Rechteanfragen freigeben.
- Fachperson: 50 % Zusatzlast für Jugendliche und Ungeübte, Messfehler beim CMJ, sechs gesperrte Übungstexte, Handkraft bei Achtjährigen.

Regeln: Rohdaten und das Forschungspaket nie ins Repository. NC, ND und ungeklärte Rechte nicht in die App. cloud/s-varianten nicht lesen.
