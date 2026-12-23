# Aufbewahrung von Löschvermerken: 90 Tage

**Vorlage für die Rechtsprüfung, keine Rechtsberatung.** Technischer Stand: `cloud/p0-gesamt` df2e758e. Es geht nur um
Löschvermerke. Nutzungsstatistik und Versandprotokoll haben eigene Zusagen in der Datenschutzerklärung.

## Kurz

1. Der Vermerk selbst ist nötig, damit andere Geräte vom Löschen erfahren. Für Messungen, Tagebuch und Einheiten
   genügten technisch auch weniger als 90 Tage; für Gesundheitsangaben heute nicht.
2. Fast alle Vermerke sind schon ohne Inhalt. **Eine Ausnahme:** wird eine Person ohne Phrase gelöscht, liegen ihre
   verschlüsselten Gesundheitszeilen bis zu 90 Tage vollständig da.
3. Vorschlag: für diese Ausnahme 30 Tage, sonst vorerst 90. Danach die Lücke bei Gesundheitsangaben schliessen und die
   Frist insgesamt auf 30 Tage senken.

## Was in den 90 Tagen noch da ist

| Vermerk | Lesbar für den Betreiber | Für jemanden mit der Phrase |
|---|---|---|
| Gelöschte Person (Dokument) | Zufallskennung, Gerätekennung, Zeitpunkte. Inhalt geleert | dasselbe |
| Gelöschter Tagebuchtag, Einheit, Entscheidung, Mahlzeit | **Art und Kalendertag**, Kennung, Zeitpunkte. Inhalt geleert | dasselbe |
| Gelöschter oder widerrufener Gesundheitseintrag | Zeile und Zeitpunkte, stumme Kennung | nur die Kennung des Eintrags, kein Wert (gemessen: R2) |
| Person gelöscht, Gerät **mit** Phrase | eine Zeile oder keine | welche Einwilligungen widerrufen waren, ohne Angaben |
| Person gelöscht, Gerät **ohne** Phrase, oder nur durch Migration `20261222150000` vermerkt | Anzahl der Zeilen und Zeitpunkte | **alles**, bis ein Gerät mit Phrase sich meldet, längstens 90 Tage |
| Einzellöschung durch die alte App (Schema 42) | wie oben | aus dem Code gelesen: der Inhalt bleibt im Vermerk. Läuft mit der Zeit aus |

Verschlüsselt heisst nicht anonym: die Zeilen hängen am Konto und bleiben personenbezogen. Sicherungen des Hosters
kommen dazu; ihre Dauer ist hier nicht bekannt. Beim Löschen des **Kontos** gibt es keine Frist, die Zeilen gehen sofort.

## Wofür die Frist nötig ist

**Abgleich lange abwesender Geräte.** Gemessen am echten Stack (`tests/real/aufbewahrung.real.ts`, R1 bis R3,
je 2 Läufe): Gerät 1 löscht, der Vermerk wird geräumt, erst dann meldet sich Gerät 2 mit dem alten Stand.

| Gelöscht wurde | Nach dem Räumen |
|---|---|
| Messung, Tagebuchtag | bleibt gelöscht. Der Server führt einen Zähler, bis wohin geräumt ist; das Gerät weiss, dass es die Zeile kannte |
| **Einzelner Laborbefund** | **kommt zurück**, auf den Server und auf alle Geräte. Für `health_entries` gibt es keinen solchen Zähler |
| Widerrufene Angaben, auch einer gelöschten Person | bleiben weg (P6, P9, K4) |

Die 90 Tage sind also keine Sicherheit, sondern eine Wette, dass kein Gerät länger weg ist. Wie lange Geräte
tatsächlich fehlen, wissen wir nicht. Eine alte App kennt den Zähler nicht; für sie zählt allein der Vermerk.

**Wiederherstellung.** Dafür taugt die Frist kaum: die meisten Vermerke sind leer. Zurückgeholt wird aus Sicherungen auf
dem Gerät. Nur bei einer Person, die ohne Phrase gelöscht wurde, leben die Gesundheitszeilen wieder auf.

## Grundsatz der Speicherbegrenzung

Zu prüfen sind vor allem Art. 5 Abs. 1 Bst. c und e, Art. 9, Art. 17 und Art. 25 DSGVO. Technische Sicht:

- **Dafür spricht:** Ohne Vermerk käme Gelöschtes zurück. Der Vermerk setzt die Löschung erst auf allen Geräten durch.
- **Dagegen spricht:** Der volle verschlüsselte Inhalt ist für diesen Zweck nicht nötig, der Kalendertag im Vermerk auch
  nicht. Die Zahl 90 ist im Code mit «lange genug, dass jedes Gerät den Grabstein gesehen hat» begründet, nicht mit Daten.

## Möglichkeiten

| | Lösung | Gewinn | Preis |
|---|---|---|---|
| A | so lassen | nichts zu tun | Inhalt ohne Phrase bis 90 Tage; R2 bleibt |
| B | Frist überall kürzen | weniger Dauer | R2 trifft mehr Geräte. **Nicht empfohlen**, solange die Lücke offen ist |
| C | 30 Tage nur für die Gesundheitszeilen **gelöschter Personen** | kürzt genau die Ausnahme mit Inhalt | mit ihnen geht auch früher die Zeile, welche Einwilligungen widerrufen waren. Geräte, die es wussten, behalten es; ein ganz neues mit alter Sicherung weiss es nicht |
| D | Vermerk ohne Gesundheitsinhalt: je Konto ein Zeitpunkt «bis hierher geräumt», wie bei den Zeitreihen; Kalendertag im Vermerk leeren | schliesst R2, danach sind 30 Tage überall vertretbar | kleine Migration und Änderung im Abgleich, eigene Prüfung |

**Vorschlag: C zusammen mit der nächsten Migration, D danach, dann 30 Tage überall.** Nichts davon ist gebaut.
Sofort leeren kann der Server die Zeilen einer Person nicht: er erkennt nicht, welche den Widerruf festhält.

## Fragen an die Rechtsprüfung

1. Genügt der Zweck «Löschung auf allen Geräten durchsetzen» für 30 oder 90 Tage, wenn der Inhalt geleert ist?
2. Gilt für das verschlüsselte Vollbild einer gelöschten Person dasselbe, oder muss es unverzüglich weg?
3. Darf der Vermerk eines Widerrufs länger bleiben als der übrige, weil er den Widerruf erst durchsetzt?
4. Die Datenschutzerklärung sagt unter «Aufbewahrung» nichts zu diesen Vermerken. Muss sie das?

## Nachtrag 23.12.2026: R2 ohne Migration schliessen

Es genügt das Muster, das der Abgleich für fehlende Einträge schon hat (C2): fragen statt neu senden. Gemessen in R2: Gerät 2 hat zwei
lebende Zeilen gemerkt, eine davon gibt es auf dem Server nicht mehr. Genau sie legt es heute neu an. Vorschlag für die Abgleich-Sitzung:

- Fehlt eine **gemerkte** Zeile auf dem Server, wird sie nicht neu angelegt, sondern erfragt: «behalten oder endgültig löschen».
  Nach einer neuen Phrase greift das nicht fälschlich: die Kennungen der Zeilen hängen am Schlüssel und sind dann andere.
- Ohne gemerkten Stand (erster Lauf nach Schema 42) ist «geräumt» nicht von «nie gesendet» zu unterscheiden. Dort hilft die alte Zeitmarke `since`:
  was älter ist und auf dem Server fehlt, ebenfalls erfragen. Das kann zu viele Fragen geben; Prüffall nötig.
- Variante D aus der Tabelle oben braucht es dann nicht. Das ist aus dem Code und einer Messung abgeleitet, nicht gebaut.
