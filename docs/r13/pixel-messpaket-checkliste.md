# Pixel-Messpaket: Checkliste mit dem geringsten manuellen Aufwand

Gilt für das Google Pixel 10 Pro XL am Lenovo ThinkPad P15 Gen 2 (WSL2, Weg A, USB). Grundlage: [pixel-pruefung.md](pixel-pruefung.md) §11,
Schritt für Schritt: [pixel-lenovo-anleitung.md](pixel-lenovo-anleitung.md).

**Stand: Nichts davon ist am Gerät gelaufen.** Der Simulationslauf und die Prüffälle sind die einzigen Belege (siehe unten,
«Nur simuliert / Extern abhängig»). Jede Zahl aus einem Lauf am Gerät gehört in den Ordner dieses Laufs, mit der Kennzeichnung
«Gerätemessung», und ist nie eine Simulation.

## 1. Was neu gemessen wird

| Messgröße | Wo | Wie gekennzeichnet |
|---|---|---|
| Netz aus (Flugmodus), Messung ohne Netz | Abschnitt `offline` | Status «fertig» nur bei eingeschaltetem Flugmodus (per adb geprüft), genug Bildraten-Ablesungen und Netzwächter aktiv |
| Netzprotokoll der Seite (Anfragen nach außen, nur Hostnamen) | jeder Lauf | Anzahl und Hostnamen, alle Anfragen abgewiesen |
| Browser-Tab gegenüber installierter App | jeder Lauf, `--anzeige browser` oder `pwa` | Feld «Anzeige» im Bericht und in der CSV-Zeile «lauf/anzeige»; der Lauf bricht ab, wenn die Anzeige nicht passt |
| Bildrate, Verarbeitung je Bild, Inferenzrate | Leistungstest und Dauerlauf | wie bisher |
| Latenz (Aufnahme bis Ende der Verarbeitung) | Dauerlauf, aus der App-Telemetrie | App-Definition: Erkennung inkl. Bildaufbereitung, Zählung und Perspektive; Zeichnen nicht |
| Drosselung | Dauerlauf | nur als Indiz: Bildrate letztes gegen erstes Drittel, zusammen mit dem Thermalstatus |
| Temperatur (Akku) und Thermalstatus | Dauerlauf, alle 60 s | nur mit Kabel und nur was Android liefert; Prozessortemperatur nicht lesbar |
| Stabilität | Dauerlauf | Lücken in der Bildrate nach dem Einlauf und Fehlermeldungen der App |
| Strom, Leistung, Batteriestatistik | Dauerlauf | Strom aus `/sys` nur, wenn lesbar; Batteriestatistik seit Zurücksetzen; am Kabel ausdrücklich «nicht verwertbar» |
| Tatsächlich verwendete Hardwarebeschleunigung | Dauerlauf | aus der Laufzeit der App (Rechenweg am Ende des Durchgangs, Rückfälle), nicht aus der Vorgabe |
| Speicher | Dauerlauf (wie bisher) | JS-Heap der Seite; PSS des Chrome-Prozesses per adb alle 30 s |

## 2. Einmalig (vor dem ersten Lauf, etwa 15 Minuten)

Die Schritte 0 bis 4 der [Lenovo-Anleitung](pixel-lenovo-anleitung.md) gelten unverändert. Zusätzlich:

- [ ] Telefon: Chrome aktualisiert; Entwickleroptionen an, USB-Debugging an; Bildschirm bleibt beim Lauf an (das Skript setzt das selbst).
- [ ] Kamerazugriff für Chrome am Telefon einmal erlauben, falls das Telefon danach fragt («Bei Nutzung der App zulassen»).
- [ ] Nur für den PWA-Lauf (Abschnitt 3B): In Chrome die App installieren, einmal von Hand prüfen, ob sie vom Startbildschirm öffnet.
- [ ] Trockenlauf ohne Gerät, damit die Befehle stimmen:
      `scripts/pixel/start.sh leistung --trocken --mit-offline` und `scripts/pixel/start.sh leistung --trocken --anzeige pwa`
      (zeigt nur den Aufruf, misst nichts).

## 3. Messung: drei Läufe, je nur wenige Handgriffe

Alle Läufe: Telefon fest hinstellen, Kamera auf einen ruhigen Raum, niemand im Bild, Telefon am Kabel.

### 3A. Browser-Tab mit Netz-aus (Hauptlauf)

```
scripts/pixel/start.sh usb
scripts/pixel/start.sh leistung --mit-offline --dauer 6
scripts/pixel/start.sh export
scripts/pixel/start.sh zusammenfassung
```

| Wann | Was der Betreiber tut | Rest macht das Skript |
|---|---|---|
| Aufgabe 1 (Leistungstest) | Nichts. Telefon stehen lassen. | 5 Einstellungen, etwa 2 Minuten |
| Aufgabe 2 (Dauerlauf) | Nichts. Niemand im Bild. | 6 Minuten, Proben alle 5 s |
| Aufgabe «Flugmodus EINSCHALTEN» | Oben wischen, Flugmodus antippen. | Wartet bis zu 90 s und prüft am Gerät |
| Ende des Netz-aus-Fensters | Nichts. | Zählt 120 s, Netzwächter zählt alle Anfragen |
| Aufgabe «Flugmodus wieder AUSSCHALTEN» | Flugmodus ausschalten. | Prüft am Gerät, schreibt Bericht |

Ergebnis: Ordner unter `kydon-daten/_ergebnisse/pixel/<Datum>_<Zeit>/`. Prüfen: `Anzeige: Browser-Tab`, Abschnitt `offline` steht auf «fertig»
oder nennt den Grund, Netzprotokoll mit Hostnamen.

Hinweis: Die App fragt Supabase an, auch wenn der Abgleich im Profil aus ist (in der Simulation 22 Anfragen). Das zeigt das Netzprotokoll
und ist ein Befund über die App, nicht über das Telefon.

### 3B. Installierte App (Standalone)

```
scripts/pixel/start.sh leistung --anzeige pwa --dauer 6
```

| Wann | Was der Betreiber tut |
|---|---|
| Aufgabe «Installierte App öffnen» (120 s) | In Chrome ⋮ → «App installieren», dann die App vom Startbildschirm öffnen und in ihr bleiben. |

Wird das Standalone-Fenster nicht gefunden, bricht der Lauf mit der Meldung «Installierte App nicht gefunden» ab. Das ist ein
ehrlicher Befund: Ob Chrome die installierte App über das Fernsteuerungsprotokoll zeigt, ist nicht geprüft. Dann bleibt die
Messung an der installierten App «extern abhängig» (siehe unten).

Der Bericht trägt «Anzeige: installierte PWA». Die Ergebnisse dieses Laufs nie mit 3A zusammenrechnen.

### 3C. Energie ohne Kabel (optional, von Hand)

Der Hauptlauf hängt am Kabel. Verbrauch ohne Kabel misst das Skript nicht. Von Hand: Telefon ohne Kabel, volle Ladung, eine Viertelstunde
Kamerazählung wie im Dauerlauf, Akkustand vorher und nachher ablesen (Einstellungen → Akku). Den Wert nur als Notiz zum Lauf 3A eintragen,
nicht als Messung des Skripts.

## 4. Nach dem Lauf: was prüfen

- [ ] `Anzeige` im Bericht passt zum Lauf (Browser-Tab bei 3A, installierte PWA bei 3B).
- [ ] Ziele «erreicht / nicht erreicht / nicht gemessen» wie bisher; «nicht gemessen» bei fremdem Gerät bleibt.
- [ ] Abschnitt `offline`: «fertig» nur mit Flugmodus-Bestätigung. Sonst den Grund im Bericht lesen.
- [ ] Netzprotokoll: Hostnamen lesen; wenn Fremdhosts auftauchen, die nicht zur App gehören, notieren.
- [ ] Energie: am Kabel steht «nicht verwertbar». Das ist richtig so.
- [ ] Hardwarebeschleunigung: steht auf GPU oder CPU mit Grund. Bei «nicht gelesen» ist der Durchgang unvollständig.
- [ ] Der Ordner wird zurückgegeben (Anleitung §7). Nicht ins Repository legen.

## 5. Nur simuliert / Extern abhängig

**Nur simuliert** (Chromium mit künstlicher Kamera, kein Gerät; Ergebnisse nicht auf das Pixel übertragbar):

- Alle Zahlenwerte aus dem Simulationslauf (`--simulation --kurz`): Bildraten, Latenz, Speicher, Batteriestatistik-Anschluss.
  Der Lauf zeigte nur, dass der Ablauf und der Export funktionieren.
- Netzwächter: an echtem Chromium geprüft, aber der Netzausfall ist nur die Abweisung der Seiten-Anfragen, kein Flugmodus.
- Der Netz-aus-Ablauf (Abschnitt `offline`) wurde mit einer adb-Attrappe gegen echtes Chromium durchlaufen. Das ist kein Beleg für Flugmodus am Gerät.
- Drosselung: nur als Indiz aus den Simulationsdaten berechnet; ohne Temperatur und Thermalstatus.

**Extern abhängig** (braucht das Gerät, Android oder den Betreiber; nicht vorab prüfbar):

- Flugmodus am Gerät: das Umschalten per Hand und die Lesbarkeit von `settings get global airplane_mode_on`.
- Installierte App (Standalone) über Chrome-Fernsteuerung: ob der Browser das Fenster überhaupt als Seite zeigt.
- Strom und Spannung aus `/sys/class/power_supply/battery`: je Gerät verschieden lesbar; Pixel-Fall nicht geprüft.
- Batteriestatistik `dumpsys batterystats --reset`: Verhalten und Zahlenformat auf dem Pixel 10 Pro XL nicht geprüft; ohne Root.
- Temperatur und Thermalstatus (`dumpsys thermalservice`): Format und Schwellen auf dem Pixel nicht geprüft.
- Netzverkehr der Android-Ebene und von Chrome im Hintergrund: nicht erfasst, nur der Verkehr der Seite.
- Tatsächlich verwendete Hardwarebeschleunigung: die App meldet den Rechenweg, das Skript übernimmt ihn ungeprüft. Unabhängig prüfbar nur über GPU-Profiling (nicht Teil des Pakets).
- Adb unter WSL2 (`adb.exe`, Netzwerk «mirrored»): nie gelaufen (siehe pixel-pruefung §11).

## 6. Betreiberentscheidungen (offen)

- Auswertungskonstanten (`AUSWERTUNG` in `scripts/pixel/lib/bericht.mjs`): Schwelle Netz aus (mindestens 6 Ablesungen), Drosselungsschwelle 0,8, Thermalstufe 2. Vorschläge, nicht festgelegt.
- Ob der PWA-Lauf (3B) verbindlich ist oder nur als Befund gilt, falls die Fernsteuerung die App nicht zeigt.
- Ob der Energiewert ohne Kabel (3C) von Hand genügt oder ein eigener Lauf nötig ist.
- Ob die Supabase-Anfragen der App während der Messung (siehe Netzprotokoll) als Befund der App an die Entwicklung gehen.

## 7. Was geprüft ist

| Prüfung | Ergebnis | Belegt |
|---|---|---|
| `node --test scripts/pixel/pruefung/messpaket.test.mjs` (16 Fälle, Stubs, keine Abhängigkeiten) | 16 bestanden | Auswertung, Parser, Netzwächter gegen Fake-Kontext, Anzeige-Suche, Gerätepfad mit adb-Attrappe (Pixel 10 Pro XL und anderes Modell), Startbefehle |
| Simulationslauf mit Chromium (`--simulation --kurz`, Prüfbau aus `/root/.cache/kydon-pixel/dist`, nicht aus diesem Commit gebaut) | Exit 0, Ziele «nicht gemessen» | Ablauf, Netzprotokoll, Anzeige, Batterie-Abschnitt, Export |
| Netz-aus-Ablauf mit echtem Chromium und adb-Attrappe | Status «fertig», 5 Anfragen im Fenster abgewiesen | Logik des Abschnitts `offline` |
| `scripts/pixel/start.sh leistung --trocken` (mit und ohne neue Optionen) | Aufruf korrekt | Optionen durchgereicht |
| Playwright-Prüffälle `tests/pixel*.spec.ts` | **nicht gelaufen** (keine Abhängigkeiten im Worktree) | — |
| Lint (`npm run lint`) | **nicht gelaufen** (keine Abhängigkeiten im Worktree) | — |
