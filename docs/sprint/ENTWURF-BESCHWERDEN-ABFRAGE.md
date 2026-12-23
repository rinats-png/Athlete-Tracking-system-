# Entwurf: «nicht gefragt» ist nicht «keine Beschwerden»

Stand 23.12.2026. Entwurf, **nicht gebaut**. Einbau nach dem Abgleich als eigene
Schemafassung; die Nummer vergibt die Koordination (53–55 sind vergeben).

## Heute

`completions[].pain: boolean`, Vorgabe `false`. Ein nicht angekreuztes Kästchen,
eine nie gestellte Frage und ein bewusstes Nein sehen gleich aus.

## Feld

Neu `completions[].painAsked: boolean` (ebenso in der gemerkten Meldung,
`PendingReport`). `pain` bleibt unverändert.

| `painAsked` | `pain` | Bedeutung |
|---|---|---|
| beliebig | `true` | Beschwerden |
| `true` | `false` | ausdrücklich keine |
| `false` | `false` | unbekannt |

`painAsked: true` entsteht nur durch eine Antwort. Ein leeres Kästchen ist keine
Antwort; dafür braucht der Abschluss die Wahl «ja / nein / keine Angabe»,
vorbelegt mit «keine Angabe».

## Migration

Alle vorhandenen Einträge bekommen `painAsked: false`. Alte Daten mit
`pain: false` sind damit **unbekannt**, nie «keine».

## Verhalten

- Sperren und Absenkungen hängen weiter nur an `pain: true`; keine wird lockerer.
- Anzeigen, Berichte, Traineransicht und Export nennen «keine Beschwerden» nur
  bei `painAsked && !pain`, sonst «keine Angabe».
- Zusammenführen: `pain: true` gewinnt immer. Geht `painAsked` auf einem alten
  Gerät verloren, wird daraus «unbekannt», nie «keine».
- Steigerungen: die App schlägt heute ohnehin keine vor.

## Offen

- Fachperson: soll «unbekannt» selbst etwas bremsen?
- Koordination: Schemanummer; Abgleich und Einwilligung wie bei `pain`.
