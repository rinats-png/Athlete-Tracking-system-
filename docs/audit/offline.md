> Lokaler Prüfbericht vom 22.12.2026, bereinigt (Pfade, Modellbezeichnungen). Belege sind Quelltextstellen im Produktcode; Befunde ohne Nachweis sind als solche gekennzeichnet.

# Audit offline (Auftrag G) - Stand: drei schwere Verlustfälle behoben

Worktree wt/offline (Zweig umbau/sp-offline, umbau/integration eingemischt), KYDON_PORT=4748. Pfade relativ zu src/.
Prüffälle: tests/umbau-offline.spec.ts (gefälschter Server mit Zustand, synthetische Daten). 

## Belegt (rot vor dem Fix, danach grün) und behoben
1. Gelöschte Trainings / geleerte Tagebuchtage blieben auf Server und zweitem Gerät (35958dac). Ursache: Holen nur `updated_at > seriesSyncedAt`, Grabstein verlangte `<=`. Jetzt Vormerkung `deletedEntries` beim Löschen. Mahlzeit: gleicher Weg, kein eigener Prüffall.
2. Eintrag während eines Abgleichs ging nie hoch (cfada247). Ursache: Gerätezeit gegen Serverzeit. Jetzt `seriesPushedAt`. Stände ohne Marke schieben einmal alles hoch.
3. Platzhalter `athlete-1` verdeckte den Serverstand (zweites Gerät, nach Einstieg, nach «alles löschen»); Plan/Notiz/Vorlage galt als leer.

## Verhalten, das sich ändert (abnehmen)
- Beim ersten Abgleich eines Geräts, das nur Profil/Gewicht/Termin trägt, gilt das Profil vom Konto; eigene Profilantworten entfallen, Gewicht am selben Tag ebenso.
- Wird während eines Laufs eine Athletenlöschung vorgemerkt, bleibt sie jetzt erhalten (derselbe Code, ohne eigenen Prüffall).

## Offen (nur aus dem Code gelesen, nicht belegt)
- sync.ts: Antwort bei 1000 Zeilen gekappt (keine Seitenabfrage) - weiterer möglicher Verlustfall auf neuen Geräten.
- Übergebene/importierte Athleten: alte Serien-Einträge gehen nicht hoch.
- importJson (Restore): `seen` bleibt, alter Stand überschreibt neueren Server ohne Konflikt.
- Konflikt kennt nur «lokal behalten» und überschreibt dabei den Server.
- features/shared/useAutoSync.ts: bei Konflikt report.ok=false, Hinweis erst nach Neustart; kein Wiederholversuch nach Serverfehler.
- offline: getUser-Fehler ergibt `not_signed_in`; currentUser null -> «abgemeldet».
- Alte Serverdokumente laufen nicht durch MIGRATIONS; handover.importAthlete ohne Migration/Prüfung.
- Noch nicht geprüft: Offline-Kaltstart, Neuanmeldung, Netzabbruch beim Speichern, 12 Wochen, Migration/Export, Backup.
