# Training starten — ein Knopf, Vollbild, Uhr immer sichtbar

Stand 28.10.2026. Entscheidungen des Auftraggebers zu den offenen Fragen
stehen unter «Beschlossen». Verbindlich zusammen mit
`docs/vollbild-workout.md` und `docs/design-ruhig.md`.

## Problem

Bis ein Training läuft, braucht es zu viele Schritte, und die Wege sind
uneinheitlich: «Training starten», Timer-Auswahl, Startvorschläge im
Player, «Vollbild» in der Satzkarte. Kraft startet in der Karte statt im
Vollbild; gemischte Einheiten landen im Player ohne sichtbare Uhr; eine
vergessene Sitzung läuft stundenlang weiter. Im Kraft-Vollbild stand ein
fremdes Bild (Bankdrücken bei Front Squat → Thruster), das Gewicht auf
0 kg statt vom letzten Mal, der Supersatz-Titel über zwei Zeilen.

## Anforderungen

**A1 Ein Einstieg.** Jede Einheit hat genau einen Hauptknopf «Training
starten». Der freie Timer bleibt als eigener Eintrag unter «Training»
(F7), steht aber nicht im Startweg. Höchstens 2 Tipps von Heute, Plan
oder Katalog bis zur laufenden Uhr (Einheiten ohne Einstellungen).

**A2 Beschreibung → Start → Vollbild.** Kein Zwischenbildschirm außer dem
Einstellungsblatt (A3).

**A3 Einstellungen nur, wo sie nützen.** Höchstens ein Blatt, Werte
vorausgefüllt (Plan → letztes Mal → leer), «Start» immer an derselben
Stelle, übernehmen ohne Änderung möglich. Änderungen gelten nur für diese
Einheit; der Plan ändert sich nur über die bestehende Anpassung.

**A4 Vollbild für alle Arten** (Kraft, Lauf, Intervalle, Rundenuhr,
gemischt). Die Satzkarte ist der Weg zum Bearbeiten (✕). Ausnahme nur
über die Einstellung «mit Karte starten» (F6).

**A5 Uhr immer sichtbar.** Gesamtzeit oben mittig in jedem Vollbild, feste
Lage und Größe; bei Phasen zusätzlich groß die Phasen- bzw. Restzeit.
Läuft bei Sperre und App-Wechsel weiter.

**A6 Reduziert.** Uhr, eine Hauptzahl, höchstens eine Nebenzahl,
Hauptknopf, Sperre, ✕, Hinweis «Nächste». Höchstens 6 bedienbare
Elemente. Name höchstens 2 Zeilen; bei Supersätzen nur die aktuelle
Übung. Kamera, Plattenrechner, Verlauf in Karte oder Blatt.

**A7 Richtige Werte und Bilder.** Gewicht/Wiederholungen vom letzten Satz
dieser Übung, sonst Plan. Bild nur der aktuellen Übung, sonst neutrales
Sportbild — nie eine andere Übung.

**A8 Vergessene Sitzung.** Nach 3 h ohne Ende wird die Sitzung mit der
bis dahin erfassten Zeit (letzte Aktivität) gespeichert und beendet; die
Leiste zeigt keine Stundenzahlen weiter (F3).

**A9 Rahmen.** Ohne Netz, 8 Sprachen, Tastatur/Screenreader, «Bewegung
reduzieren».

## Arten und Einstellungen vor dem Start

| Art | Blatt | Felder | Hauptzahl |
|---|---|---|---|
| Kraft mit Last | ja | Gewicht je Übung, Wdh., Sätze; Progressionshinweis (2-für-2, nur Vorschau) | Wdh., darunter Gewicht |
| Kraft Körpergewicht | nur mit Zusatzlast | Wdh., Sätze, Zusatzlast | Wdh. |
| Laufintervalle | ja | Zielpace min/km oder Zielzeit je Abschnitt, Anzahl, Pausenart | Phasenzeit, darunter Pace |
| Dauerlauf | ja | Zielpace oder Zieldauer oder Zielstrecke | Gesamtzeit, darunter Pace |
| Rundenuhr (AMRAP, EMOM, Tabata, Zeitintervalle) | nein | – | Phasenzeit, darunter Runde |
| Gemischt | Blatt des ersten Kraftblocks | wie Kraft | je Block |
| Mobilität, Technik, Erholung | nein | – | Gesamtzeit |
| Rad, Rudern, Schwimmen | ja (F2) | ein Zielwert: Rad Watt, Rudern Zeit/500 m, Schwimmen Zeit/100 m | Gesamtzeit, darunter Zielwert |

## Beschlossen (28.10.2026)

- **F1 Zielpace:** alle drei Quellen. Aus dem Plan; aus einem gemessenen
  Test (abgeleitet nur mit Quelle, Evidenzangabe und Prüfstatus, Regel 11;
  ungeprüft nur hinter dem Vorschauschalter); freie Eingabe.
- **F2** Rad, Rudern, Schwimmen bekommen ein Blatt mit einem Zielwert.
- **F3** Vergessene Sitzung: nach 3 h automatisch speichern mit der bis
  dahin erfassten Zeit.
- **F4** Pace ohne GPS: berechnen, wenn die App es kann (Strecke je Runde
  bzw. Abschnitt bekannt); sonst händisch eintragen, freiwillig.
- **F5** Phasenwechsel werden angesagt — mit fest eingebauten Stimmen
  (weiblich und männlich, 8 Sprachen), siehe `docs/stimmen.md`.
- **F6** Einstellung «mit Karte starten» (für Trainer/Tablet/Kiosk).
- **F7** Freier Timer bleibt eigener Eintrag unter «Training».
