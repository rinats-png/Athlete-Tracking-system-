# Betreiberentscheidung: KI-Bildprüfung, Verarbeitungsort, abstrahierte Darstellung, lokale VLM (20.12.2026)

- Externe visuelle KI-Prüfung der MyDeadlift-Originalaufnahmen bleibt **gesperrt**. Keine Kontaktaufnahme mit den Autoren.
  Die offene Frage blockiert keine anderen Arbeiten.
- **Verarbeitungsorte getrennt bewerten:** (1) physischer Lenovo des Betreibers, (2) gehostete Entwicklungsumgebung
  (diese Sitzung), (3) Übermittlung an ein externes KI-Modell, (4) Veröffentlichung/Weitergabe an Dritte. (2) ist nicht
  gleich (1). Bei ungeklärter Zulässigkeit die Pipeline mit synthetischen Testdaten vorbereiten.
- **Abstrahierte Bewegungsdarstellung:** aus Körperpunkten neu gerendert, ohne Originalbild, Gesicht, Haare, Hautfarbe,
  Kleidung, Tätowierungen, Hintergrund, Umgebung, Ton, Dateinamen, identifizierende Metadaten; optional auf ein
  neutrales Referenzskelett normiert; 2D, 3D, neutrales Körpermodell, Kontaktbögen, Winkelverläufe, Diagramme.
  Prüfen, was verloren geht und welche Rückschlüsse auf Personen bleiben (z. B. Gangbild, Proportionen). Abstrahiert
  heißt **nicht automatisch anonymisiert**. Keine externe Übermittlung, solange die Zulässigkeit ungeklärt ist.
  Ein aus MediaPipe erzeugtes Skelett prüft MediaPipe nicht unabhängig.
- **Lokale Vision-Language-Modelle** (Qwen-VL, Gemma mit Bild, InternVL, SmolVLM, LLaVA, Moondream u. a.) untersuchen:
  Video-/Bildverständnis, zeitliche Analyse, Wiederholungen, Hardware, Quantisierung, CPU/GPU, offline, kommerzielle
  Lizenz, tatsächliche Eignung; Laufzeiten llama.cpp, Ollama u. a.; vollständig lokal für Lenovo P15 Gen 2 (i7-11850H,
  WSL2 Ubuntu 24.04, 48 GB, 14 vCPU), GPU vor Modellwahl ermitteln. Keine externen Modell-APIs, keine Cloud, nichts Kostenpflichtiges.
- Vergleichsverfahren fortsetzen: MediaPipe, RTMPose, optischer Fluss, neuronal, DTW, Winkel, Segmentierung, Referenz.

## Umsetzung in dieser Sitzung (Koordination)
- Ort (2): Algorithmische Verarbeitung der öffentlich unter CC BY 4.0 bereitgestellten Datensätze im Container bleibt
  zulässig fortgeführt (Download aus dem öffentlichen Archiv, lokale Rechnung, nur aggregierte Ergebnisse ins Repo).
- Ort (3): Kein Agent und kein Koordinator betrachtet aus Datensatzvideos abgeleitete Bilder (Einzelbilder, Kontaktbögen,
  Overlays **und** abstrahierte Renderings) mit dem eigenen Bildverständnis, solange `kiBildpruefung` nicht `zulaessig`
  ist. Bildprüfungen in dieser Sitzung nur an synthetischen Testbildern.
- Paket **R13-L**: abstrahierte Darstellung, Restrisiko-Analyse, lokale VLM-Studie und Lenovo-Vorbereitung.
