# Technische Entscheidungen zu R12.19/R13 (Betreiber, 20.12.2026)

Alle Aufträge bleiben bestehen; laufende Agenten arbeiten weiter.

1. **Videoanalyse und Auslieferungsbedingungen:** `media-src 'self' blob:` bleibt. Übergreifende Nachprüfung: reproduzierbare
   lokale Prüfung des tatsächlichen Auslieferungsbaus mit den vorgesehenen HTTP-Headern und Laufzeitbedingungen – CSP,
   Permissions-Policy, Kamera, Mikrofon, Standort, lokale Videos, Blob-URLs, WebAssembly, MediaPipe-Modelle, Worker,
   Service Worker, Offline-Cache, Modellnachladung, Dateiimport/-export, Berechtigungen, Build-Konfigurationen. Keine
   pauschale Lockerung. Dauerhafte Regressionstests unter Auslieferungsbedingungen; systematisch suchen, was nur wegen
   abweichender Testumgebung funktioniert. → **R12.19h**
2. **Biomechanische Abweichungen:** Handabstand und Hantelweg (Kreuzheben, Hüftscharnier, KB-Schwung) intern weiter
   berechnen; solange außerhalb der nachgewiesenen Unsicherheit **nicht** als verlässliche Messwerte in der Nutzeransicht;
   im Entwicklungs-/Prüfmodus mit vollständiger Fehlerkennzeichnung sichtbar. Ursachen untersuchen und korrigieren
   (Perspektive, Segmentverhältnisse, Tiefe, Koordinatentransformation, Skalierung/Kalibrierung, Gelenkpunktdefinition,
   Seitenverwechslung, Hand vs. Hantel, 2D-Projektion vs. Raum); prüfen, ob die Skelettintegration (R12.19a) hilft;
   Verfahren an identischen Referenzbewegungen vergleichen. Keine pauschale Erweiterung von u; Anpassung nur empirisch.
   Die fünf Winkelabweichungen (Liegestütz, Rudern) eigenständig untersuchen und korrigieren. → **R12.19i**
3. **GPU und Speicher:** Leck bei GPU-Ausfall während der Erkennung beheben (Modellinstanzen, WebGL-Kontexte,
   GPU-Ressourcen, Video, MediaStreams/Tracks, Listener, Animation Frames, Worker, Zwischenspeicher, abgebrochene
   Initialisierung, GPU↔CPU). Belastungstests mit ≥ 20 Öffnungs-, Analyse- und Schließvorgängen und simulierten
   Fehlern; Speicherverlauf, Spitze, dauerhafter Rest; Leck von verzögerter Freigabe unterscheiden. Prüfen, welche
   Akku-/Wärmeinformationen der Browser tatsächlich bietet; nichts simulieren oder als gemessen ausweisen. → **R12.19e**
4. **Pixel-Test:** Weg A (USB, Chrome Remote Debugging) für die technische Vorbereitung freigegeben; B und C
   zurückgestellt. Alles für Lenovo, Windows 11 + WSL2 vorbereiten, Start möglichst mit einem Befehl. → **R12.19d**
5. **Priorität reale Daten:** sobald geeignete Videos da sind, sofort repräsentativ durch den echten KYDON-Code;
   erster vollständiger Ablauf zuerst (laden, Bedingungen prüfen, dekodieren, echtes Modell, Punkte, produktiver Zähler,
   Vergleich mit unabhängiger Referenz, Fehlerprotokoll, reproduzierbarer Prüffall); dann gesamter Entwicklungsbestand.
   MyDeadlift-Testgruppe (60) bleibt gesperrt. → **R13-P**
6. **Wiederherstellbarkeit:** Download-Skripte, Versionen, Prüfsummen, Manifeste, Importadapter, Modellversionen,
   Testkonfigurationen, Abhängigkeiten, aggregierte Ergebnisse, Wiederanlauf, WSL2-Installationsskripte sichern; keine
   fremden Rohvideos oder personenbezogenen Daten in GitHub. → **R13-D, R13-W**
7. Weiterarbeiten, fertige Agenten nachbesetzen; keine kostenpflichtigen Dienste, kein Merge in main, kein Deployment,
   keine Servermigration.
