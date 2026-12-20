# Betreiberentscheidung: API-Recherche, neue Referenzdatensätze, Abrufschutz

Stand: 20.12.2026. Ergänzt [entscheidungen-2026-12-20.md](entscheidungen-2026-12-20.md)
und [entscheidungen-verarbeitungsort.md](entscheidungen-verarbeitungsort.md).

## 1. API-Nutzung (freigegeben unter Bedingungen)

Die automatisierte Recherche über die offiziellen Schnittstellen von Zenodo, OSF
und NCBI ist freigegeben, wenn:

- ausschließlich offiziell dokumentierte Schnittstellen benutzt werden;
- Nutzungsbedingungen und Abrufbeschränkungen eingehalten werden;
- bei widersprüchlichen Vorgaben (z. B. robots.txt gegen API-Richtlinie) nur
  weitergemacht wird, wenn die konkrete automatisierte API-Nutzung ausdrücklich
  vorgesehen ist;
- ein eindeutiger User-Agent gesendet wird (ohne persönliche Kontaktdaten);
- Rate-Limits, `Retry-After`, exponentielle Wartezeiten, Zwischenspeicher und
  Deduplizierung beachtet werden;
- keine technische Zugriffsbeschränkung umgangen wird.

**NCBI bleibt abgeschaltet**, solange die verlangte Kontaktadresse fehlt.
Kontaktdaten werden weder erfunden noch eigenständig übermittelt.

## 2. Priorität der neuen Datensätze

1. **Zenodo 23979972** (Kurzhantel-Kniebeugen bis zur Ermüdung) zuerst: Lizenz
   prüfen, laden, auswerten. Vorher feststellen, welche Rohdaten tatsächlich
   vorliegen; Markerkoordinaten, synchrone Videos und Kraftmessplatten getrennt
   bewerten. Ohne Video keine Aussage über Kameravalidierung.
   Auswerten: Zählung über ganze Sätze, Beginn/Ende/tiefster Punkt je
   Wiederholung, Bewegungsumfang, konzentrische/exzentrische Phase,
   Ermüdungs- und Geschwindigkeitsverlauf, Fehlerentwicklung in langen Sätzen,
   Unterschiede zwischen Personen, Vergleich mit unabhängigen Referenzen.
2. ARKit gegen Vicon, Drop Jump gegen Kraftmessplatte, FreeMoCap gegen
   Qualisys, Sana-Übungswinkel, weitere unabhängige Referenzen.
3. Recherche für Hantelgeschwindigkeit, Klimmzug, Kettlebell fortsetzen.

## 3. Validierung

- Entwicklungs-, Kalibrier- und Testdaten strikt nach Personen getrennt.
- Gesperrte Testdaten erst, wenn die endgültigen Auswertungsverfahren
  festgelegt sind. Das gilt auch für Merkmale wie Fingerabdrücke oder
  Ähnlichkeiten; erlaubt ist nur die Prüfsumme der Datei.
- Fehler getrennt ausweisen: Posenerkennung, Bewegungsregel,
  Wiederholungszählung, Winkelberechnung, zeitliche Auswertung,
  Perspektiverkennung.
- Keine Optimierung auf einzelne Testpersonen oder bekannte Testvideos.

## 4. Lizenz, Datenschutz, Abrufschutz

- Bisher gesperrte Quellen bleiben gesperrt; die visuelle KI-Prüfung der
  MyDeadlift-Videos bleibt gesperrt.
- Bei Prüfungen fremder Repositories werden Videos, Modellgewichte und
  Git-LFS-Dateien technisch am Herunterladen gehindert. Zuerst nur Dateibaum,
  Lizenz und benötigter Quellcode, z. B.:
  ```bash
  GIT_LFS_SKIP_SMUDGE=1 git clone --filter=blob:none --no-checkout --depth 1 <url> <ziel>
  git -C <ziel> sparse-checkout set --no-cone 'LICENSE*' 'README*' '<benötigte Pfade>'
  git -C <ziel> checkout
  ```
  oder nur die Baum-/Inhalts-API des Anbieters. Vorher die Dateiliste auf
  Video-, Gewichts- und Archivendungen prüfen.

## 5. Weiterarbeit

Alle R12.19- und R13-Pakete laufen weiter; zurückgestellte
Betreiberentscheidungen bleiben zurückgestellt.
