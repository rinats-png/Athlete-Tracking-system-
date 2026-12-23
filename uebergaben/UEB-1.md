# Übergabe UEB-1: Gegenlesen Übersetzungen und Messfehler

Von «Referenzdatenbank 2», 26 Verdichtungen. Sicherer Punkt: kein Lauf offen, nichts ungesichert.

## Auftrag und Stand

Unabhängiges Gegenlesen fremder Zweige: jede neue oder geänderte Zahl gegen das Original, Zuordnung, Lizenz, Wortlaut (nie «Norm», wo es Orientierung ist), Übersetzungen, Beispielperson am Bildschirm. Je ein Ja oder Nein mit Mängelliste an die bauende Sitzung und die Koordination. Auf fremden Zweigen nichts ändern.

| Zweig | Urteil |
|---|---|
| b-zufall 0f076ee2 | Ja, eingemischt |
| b-testvorbereitung-2 6ca21889 | Ja |
| b-quellenwortlaut beb33a74 | Ja. Sprachen gelesen; Volltext-Kennzeichen und Evidenzstufen der Pläne nicht an den Quellen geprüft |
| b-referenzen-3 a58bb14d | Ja |
| b-uebungsnamen 03bf92b3 | Ja, mit sieben kleinen Änderungen |
| b-texte-pflicht bcc6760f | Nein, wird neu geliefert (SPR-1) |

## Dateien und Commits

Alles auf cloud/b-lueckenquellen 00419a93, Ordner docs/forschung/:
- gegenpruefung-pflichttexte.md (mit Herleitung der Mindestlast), gegenpruefung-uebungsnamen.md, gegenpruefung-quellenwortlaut-sprachen.md, gegenpruefung-referenzen-2.md, gegenpruefung-testvorbereitung.md, gegenpruefung-zufall.md
- Skripte: scripts/forschung/sprungprofil-mindestlast.mjs, sprungprofil-ablese.mjs, zufall-gegenrichtung.mjs; Ausgaben unter docs/forschung/formeln/ und zufall/

## Entscheidungen

- Sprungprofil: Sperre nach Mindestlast statt 5,8-%-Regel. Grösste Zusatzlast ≥ 0,5 × Körpermasse − 2,5 kg. KYDON-Festlegung. Nur gerechneter Wert mit Vorbehalt, keine Deutung, keine Aufforderung zu mehr Last, keine Bestleistung, kein Ziel.
- Das Aufwärmen heisst «nicht eingerechnet».

## Offene Fehler

1. b-texte-pflicht: falscher Grund, wenn die Gerade nicht fällt; Text dimsNoReference («keine Vergleichswerte» statt «ohne Einstufung»).
2. b-uebungsnamen: sieben Namen, Liste im Bericht.

## Schon geprüfte Wege

- 5,8 % stimmen mit Lindberg 2021, Tab. 3 überein (10.1371/journal.pone.0245791). Als Sperre verzerrt die Regel Pmax nach unten, weil sie nach dem Ergebnis auswählt. Nicht erneut prüfen.
- Bei der Mindestlast bleibt die Streuung der Einzelwerte gross. Die Simulation nimmt unabhängige Fehler je Sprung an und ist eher zu streng; Eichung in der Ausgabe.
- a11y-axe und Reflow auf bcc6760f: mit einem Arbeiter mehrere Minuten je Fall. Abgebrochen nach fünf von 26 Fällen ohne Fehler, gilt nicht als bestanden.

## Reproduzierbare Fälle

- Falscher Grund: fv_profile_jump, 80 kg, Abdruckweg 35 cm, 40 cm ohne Last, 24 cm mit 20 kg. Nach der Mindestlast ist das schon wegen der Last gesperrt; für den Fall «Gerade fällt nicht» neue Werte suchen.
- Mindestlast: 80 kg mit 0/37,5 kg gibt ein Profil, mit 0/37 kg keines; 81 kg mit 0/40 kg gibt eines.

## Nächster Schritt

1. b-texte-pflicht nach Neulieferung: nur Zuwachs lesen, Mindestlast und beide Gründe prüfen, dazu a11y-axe und Reflow vollständig.
2. b-uebungsnamen: prüfen, ob die sieben Änderungen drin sind.
3. b-belegzuordnung 6ccddaa2 (BEL-1): neue Hinweise zu K2, K6, TS8 und TS19 in acht Sprachen. Von mir NICHT gelesen; noch kein Leseauftrag dafür.

Wartet auf andere:
- Betreiber: Lizenzzeile der Handballstudie und Feld «License» auf osf.io/rmbqv von Hand ansehen; Versand der Rechteanfragen freigeben.
- Fachperson: 50 % Zusatzlast für Jugendliche und Ungeübte, Messfehler beim CMJ, sechs gesperrte Übungstexte, Handkraft bei Achtjährigen.

Regeln: Rohdaten und das Forschungspaket nie ins Repository. NC, ND und ungeklärte Rechte nicht in die App. cloud/s-varianten nicht lesen.
