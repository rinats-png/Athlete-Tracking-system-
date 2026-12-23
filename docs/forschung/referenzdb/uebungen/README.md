# Übungsvorschläge

`vorschlaege.json`: 56 Übungen, die im Bestand fehlen, mit eigener Beschreibung. Entwurf (`DRAFT_UNREVIEWED`), von keinem Menschen geprüft, noch nicht in der App.

| `stand` | Zahl | Bedeutung |
|---|---|---|
| `entwurf` | 50 | Text steht, die Ausführung ist in einer lesbaren, von Menschen geschriebenen Quelle ganz (33) oder teilweise (17) beschrieben (`ausfuehrung`). Das ist kein wissenschaftlicher Beleg für eine Wirkung |
| `quelle_fehlt` | 0 | Text steht, aber keine lesbare Quelle beschreibt die Ausführung ausreichend |
| `erst_nach_fachperson` | 6 | Nage-komi, drei Fallübungen, Granby-Rolle, Kopfgeschirr: nicht einbauen, bevor ein Judo- oder Ringertrainer sie geprüft hat und die App Aufsicht und Alter abbilden kann |

- **Prüfung:** Die Befunde aus `UEBUNGEN-PRUEFUNG.md` (Zweig `cloud/s-wissenschaft-ad`, `d5bf84d`) sind eingearbeitet. KI-Prüfung, keine Freigabe.
- **Nachtrag 22.12.2026:** Für 15 der 16 Übungen ohne Beleg ist eine Quelle eingetragen (1, 6, 8, 9, 11, 21, 22, 23, 25, 26, 36, 41, 42, 47, 55). Was dort nicht steht, nennt `bemerkung` als eigene Ergänzung. Das gilt für `beschreibung`;
  die Fehlerhinweise (`errors`) sind, soweit nicht anders vermerkt, eigene Ergänzung.
  Rang 25 und 26 nennen keine Tritte mehr, Rang 36 beschreibt nur noch die Form mit gebeugten Knien. Rang 29 (Sit-through) ist gestrichen: keine frei lesbare Quelle gefunden.
- **Praxisquellen:** 2, 22, 25 und 47 stützen sich auf Beiträge von Anbietern oder Trainern, 8, 10 und 26 bis 28 auf Wikipedia. Diese zuerst in die Fachprüfung.
- **Rang 20:** war die Ringerbrücke. Sie ist aus Sicherheitsgründen gestrichen (`entfallen`), die Nummer bleibt frei.
- **Quellen:** Fremde Sammlungen zeigen nur, dass es die Übung gibt (`anlass`) und wie sie geht (`ausfuehrung`). Texte und Bilder daraus sind nicht übernommen. Open Exercise ist aus wger abgeleitet, seine Anleitungen
  sind maschinell erzeugt: Verweise darauf stehen in `beschreibung_maschinell` und zählen nicht als Beleg.
- **Hinweise:** `hinweise` enthält Schwangerschaft (britischer Gesundheitsdienst, Seite gelesen am 22.12.2026) und gesundheitliche Vorbehalte. Letztere sind Vorschläge ohne eigene Quelle und gehören in die Fachprüfung.
- **Ersatzvorschläge:** Kein Drill trägt mehr das Muster `CONDITIONING_CYCLIC_MIXED`; sonst könnte Schattenboxen als Ersatz für das Rudergerät erscheinen. `ACCESSORY_ISOLATION` allein löst in
  `substitutes()` (`src/domain/library.ts`) keinen Vorschlag aus, außer bei eingetragener Regression oder Progression.

**Vor jedem Einbau zu lösen:** Fachprüfung; Texte in 8 Sprachen für `cervical_load`, `partner_contact`, `head_contact_fall`, `fall_from_height` und für die neuen Geräte; ein Platz für `hinweise`, Aufsicht und Alter
in der App; Regressionen, Progressionen und Bilder.
