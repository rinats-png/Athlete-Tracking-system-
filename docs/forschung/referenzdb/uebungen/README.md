# Übungsvorschläge

`vorschlaege.json`: 57 Übungen, die im Bestand fehlen, mit eigener Beschreibung. Entwurf (`DRAFT_UNREVIEWED`), von keinem Menschen geprüft, noch nicht in der App.

| `stand` | Zahl | Bedeutung |
|---|---|---|
| `entwurf` | 43 | Text steht, die Ausführung ist in einer lesbaren Quelle ganz oder teilweise beschrieben (`ausfuehrung`) |
| `quelle_fehlt` | 8 | Text steht, aber keine lesbare Quelle beschreibt die Ausführung ausreichend: 1, 8, 9, 11, 21, 22, 23, 26 |
| `erst_nach_fachperson` | 6 | Nage-komi, drei Fallübungen, Granby-Rolle, Kopfgeschirr: nicht einbauen, bevor ein Judo- oder Ringertrainer sie geprüft hat und die App Aufsicht und Alter abbilden kann |

- **Prüfung:** Die Befunde aus `UEBUNGEN-PRUEFUNG.md` (Zweig `cloud/s-wissenschaft-ad`, `d5bf84d`) sind eingearbeitet. KI-Prüfung, keine Freigabe.
- **Rang 20:** war die Ringerbrücke. Sie ist aus Sicherheitsgründen gestrichen (`entfallen`), die Nummer bleibt frei.
- **Quellen:** Fremde Sammlungen zeigen nur, dass es die Übung gibt (`anlass`) und wie sie geht (`ausfuehrung`). Texte und Bilder daraus sind nicht übernommen. Open Exercise ist aus wger abgeleitet, beide
  zählen als eine Quelle; seine Anleitungen sind maschinell erzeugt und nicht von Menschen geprüft.
- **Hinweise:** `hinweise` enthält Schwangerschaft (britischer Gesundheitsdienst, Seite gelesen am 22.12.2026) und gesundheitliche Vorbehalte. Letztere sind Vorschläge ohne eigene Quelle und gehören in die Fachprüfung.
- **Ersatzvorschläge:** Kein Drill trägt mehr das Muster `CONDITIONING_CYCLIC_MIXED`; sonst könnte Schattenboxen als Ersatz für das Rudergerät erscheinen. `ACCESSORY_ISOLATION` allein löst in
  `substitutes()` (`src/domain/library.ts`) keinen Vorschlag aus, außer bei eingetragener Regression oder Progression.

**Vor jedem Einbau zu lösen:** Fachprüfung; Texte in 8 Sprachen für `cervical_load`, `partner_contact`, `head_contact_fall`, `fall_from_height` und für die neuen Geräte; ein Platz für `hinweise`, Aufsicht und Alter
in der App; Regressionen, Progressionen und Bilder.
