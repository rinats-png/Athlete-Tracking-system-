# Entwurf: Team-Eigentum übertragen

Stand 23.12.2026. Datenbankteil entworfen und am lokalen Stapel geprüft (`team-uebertragung.sql`, `-pruefung.sql`).
**Keine Oberfläche, keine Migration im Bau**, solange der Abgleich offen ist. Bis dahin schützt `delete-account`:
Mit weiteren Mitgliedern wird nicht gelöscht.

## Was wohin geht

| Sache | Nach der Annahme | Im SQL-Entwurf |
|---|---|---|
| Athleten des Teams (Dokumente, Zeitreihen) | Kopie beim neuen Inhaber, beim alten Grabstein ohne Inhalt | geprüft |
| Eigener Athlet des alten Inhabers (`isSelf`) | bleibt beim alten | geprüft |
| Gesundheitsschicht (`health_entries`) und Freigaben | **nie** übertragen; bleiben, wo sie sind | geprüft (nicht angefasst) |
| Gesundheitsnahe Felder **in** Dokumenten und Zeilen (Liste in `src/domain/sensitiveData.ts`) | dürfen nicht mit | **fehlt** |
| Abo und Freischaltungen | bleiben bei der Person. Der neue Inhaber braucht vorher selbst eine Teamstufe mit genug Plätzen; der alte kündigt selbst | Prüfung geprüft (Platzzahl ergänzt, ohne eigenen Fall) |
| Zähler der Stufe (`coach_usage`, automatisches Hochstufen) | nicht übertragen; beim neuen Inhaber neu berechnet, Hochstufen aus | nicht angefasst, Berechnung ungeprüft |
| Offene Einladungen | verfallen, der neue Inhaber lädt neu ein | geprüft |
| Mitglieder | bleiben; der alte Inhaber wird Trainer oder verlässt das Team | Rollen geprüft, «verlassen» ist der vorhandene Weg |
| Verknüpfungen zu Athletenkonten, zugewiesene Pläne, Push, Kalender | bleiben am Trainerkonto | nicht angefasst |

**Zu den gesundheitsnahen Feldern:** Empfehlung: Die Funktion entfernt sie beim Kopieren nach der benannten Liste,
und ein Prüffall vergleicht beide Listen. Ohne diesen Teil wird nicht gebaut.

## Offene Abgleiche

- **Neuer Inhaber:** Sein Gerät wechselt vom Teambestand in den eigenen. Heutiges Verhalten beim Wechsel: nicht
  Gesendetes kommt in eine Kopie, nicht zum Server. Deshalb nimmt er nur an, wenn das Gerät online und fertig
  abgeglichen ist. Andere Geräte von ihm behalten eine Kopie.
- **Alter Inhaber:** Sein Gerät kennt den Wechsel nicht. Der Grabstein verhindert, dass es Athleten still neu anlegt.
  Was mit nicht Gesendetem zu einem übertragenen Athleten geschieht (Frage zur Person, Kopie), ist **nicht gemessen**.
  Deshalb bietet er nur fertig abgeglichen an.
- **Übrige Mitglieder:** Teambestand wechselt wie bei jedem Bestandswechsel; nicht Gesendetes liegt danach in einer
  Kopie. Ob das reicht, gehört in dieselbe Messung.

## Bildschirme in Worten

**Inhaber** (Profil → Team → Mitglied → «Team übergeben»): Ein Blatt nennt, wer übernimmt, wie viele Athleten
wechseln, was bleibt (eigener Athlet, Gesundheitsdaten, Abo) und dass offene Einladungen verfallen. Darunter die Wahl
«Team verlassen» (vorgewählt) oder «Als Trainer bleiben» mit dem Satz, dass der eigene Athlet dann im Team nicht zu
sehen ist. Knopf «Angebot senden», gesperrt bis fertig abgeglichen. Danach Zeile «Angebot an … bis <Datum>» mit
«Zurückziehen».

**Empfänger** (Karte auf der Startseite und im Team): «… möchte dir das Team übergeben.» Sie nennt: Du wirst
verantwortlich für die Daten von N Athleten; Plätze und Stufe, die du brauchst; Gesundheitsdaten kommen nicht mit.
Ohne passende Stufe führt der Knopf zu den Preisen. Häkchen «Ich übernehme das Team und die Verantwortung», erst dann
«Annehmen». Daneben «Ablehnen». Ohne ausdrückliche Annahme geschieht nichts; das Angebot verfällt nach 7 Tagen.

**Fehler**, je ein Satz: Angebot abgelaufen, Stufe reicht nicht, gleiche Athletenkennung auf beiden Seiten (nichts
wurde geändert), keine Verbindung.

## Vor dem Bau zu entscheiden

1. Müssen die Athleten informiert werden oder zustimmen (Wechsel des Verantwortlichen)? Rechtlich zu prüfen.
2. Darf der alte Inhaber seine Gesundheitseinträge zu abgegebenen Athleten behalten, oder werden sie auf seinen
   Wunsch gelöscht? Sie sind nach der Übergabe in der App vermutlich nicht mehr erreichbar (nicht geprüft).
3. Bestehende Gesundheitsfreigaben an den alten Inhaber: stehen lassen (Vorschlag) oder widerrufen?
