# Lesung der Quellen zu Liste A

Stand 22.12.2026. **KI-Lesung; freigegeben ist damit nichts.** Werte mit Fundstelle: `liste-a.json`.

Ausgelesen wurde per Skript aus den Originalen (PMC- bzw. Verlags-XML, bei Kjær zusätzlich Anhang und Rohdaten),
bevor die Werte der Dossiers geöffnet wurden. Die Dossiers waren vorher nur auf Fundstellen durchsucht.

**Zählung:** Für Kjær (App-Tests), DAFIS 4×10, Portella und Marušič stehen in den Dossiers keine Werte. Das sind
**Erstlesungen**, keine zweiten. Bei Kjær liegt Table 2 auch in `sprung-mobilitaet.json` (216/216 Felder gleich).

## Passung je Tabelle

| Quelle, Tabelle | App-Test | Passung | Auflage / Abweichung |
|---|---|---|---|
| Kjær T2, Vertical jump (cm) | `vertical_jump_reach` | **mit Auflage** | nur aus dem Stand, Verfahren Reichhöhe; Versuchszahl und Armeinsatz nicht genannt |
| Kjær T2, Kraftplatte (cm) | `countermovement_jump` | **offen** | Hände an der Hüfte, 3 Versuche; Ausholbewegung nicht genannt |
| Kjær T2, mod. Liegestütz + Knievariante | `modified_push_up_test` | **passt nicht** | UKK, 40 s; App ohne Zeit und Ausgangsposition |
| Kjær T2, Handkraft | `grip_strength` | **passt nicht** | Arm gestreckt hängend, dominante Hand (App: 90°) |
| Kjær T2, Rückenstrecker | `trunk_extension_endurance` | **offen** | 15-cm-Bank, Deckel 240 s; Arme und Fixierung nicht beschrieben |
| DAFIS T3, 4×10 m (s), 6–18 J. | `shuttle_4x10m` | **passt nicht** | Schwammwechsel; nach Protokolländerung mit Auflage (nur Handzeit) |
| Portella T4, 10/20/30 m, m 11–16 J. | `sprint_10m/20m/30m` | **mit Auflage** | Lichtschranke, 0,5 m; Zwischenzeiten eines 40-m-Laufs; 2 statt 3 Versuche |
| Portella T4, CMJ | `countermovement_jump` | **mit Auflage** | Kontaktmatte; 2 statt 3 Versuche |
| Portella T4, Weitsprung | `standing_broad_jump` | **mit Auflage** | Messpunkt und Armschwung offen |
| Marušič T4, Adduktion (Nm/kg) | `isometric_adduction_single_leg` | **passt nicht** | Moment je Körpermasse, Mittel beider Beine |
| Lesinski T-Test, Kursmaße | `t_test_agility` | **offen** | Protokollquelle nicht lesbar (s. u.) |

Lizenzen (Lizenzfeld im XML): Kjær CC BY 4.0, Daten CC0; DAFIS und Marušič CC BY; Portella CC BY 4.0.

## Befunde mit Handlungsbedarf

1. **Liste A Nr. 5 (Sprint) ist mit Portella nicht zu lösen.** Die Quelle nennt **keine Grenzen** der Reifegruppen
   und hat vier Gruppen (−1/0/+1/+2), die App drei Stufen. Verwendet wird die Formel von Moore 2015. Die Zuordnung
   bleibt eine eigene fachliche Entscheidung.
2. **DAFIS 4×10: Die Perzentile laufen umgekehrt** (P5 = schnellste Zeit). Ebenso bei den Sprintzeiten von Portella.
   n je Alter fehlt; Mädchen ab 16 J. werden wieder langsamer.
3. **Liste A Nr. 9 (Adduktion) reicht der Hebelarm nicht.** Nötig wären auch Körpermasse (`requiresBodyWeight: false`)
   und das Mittel beider Beine statt der schwächeren Seite. Die Quelle gibt nur Mittel ± SD mit einer Nachkommastelle
   (1,1 ± 0,2 / 1,0 ± 0,2). Vorschlag: aus Liste A streichen.
4. **Liste A Nr. 3 (Liegestütz):** Die Frauenwerte der gestreckten Variante stammen nur von denen, die sie konnten
   (150; 196 auf den Knien). Nicht als Norm für alle Frauen verwenden.
5. **App, widersprüchliche Anleitung:** `vertical_jump_reach` ist im Katalog ein Reichhöhensprung; `testProcedureLibrary.ts`
   beschreibt «Jump-System/Kraftplatte» und «CMJ nach Standard». `src/` wurde nicht geändert.
6. **Nebenbefund DAFIS:** Table 2 (Körperhöhe Jungen) ist auch im Verlags-PDF defekt. In Table 3, 4×10, ist nichts
   Vergleichbares zu sehen.

## Übersprungen (von anderen bereits zweitgelesen)

Die eigene Auslese lag schon vor; sie dient nur als Kontrolle und zählt nicht als weitere Lesung.

- **Nikolaidis**, Wingate (`kraft-tactical`, `sportarten`): 385/385 Felder gleich.
- **Ramos**, Medizinball (`sportarten`): 69/69 Felder gleich. Ergänzung: Beinstellung und Messpunkt nennt die Quelle
  nicht; 2 Wertungsversuche (App: 3).
- **Petrič**, Seitstütz (`kraft-tactical`): Table 4 gleich. Ergänzung: Werte je Seite, der App-Hauptwert ist die
  schwächere Seite.

## Offen

**T-Test-Kursmaße.** Lesinski zitiert Pauole u. a. 2000 (J Strength Cond Res 14:443, 10.1519/00124278-200011000-00012).
Die Arbeit ist kostenpflichtig und wurde **nicht gelesen**; ein freies Exemplar ist nicht verzeichnet. Aus Sekundärquellen
wurde nichts übernommen. Lesinski selbst nennt keine Maße (nur: T aus vier Kegeln, Start ohne Signal, Doppellichtschranke,
bester von 2). Nötig: Zugang über eine Bibliothek – das entscheidet der Nutzer.

## Grenzen

- Verlags-PDF gegengeprüft: DAFIS, Portella, Nikolaidis, Ramos. Marušič nur XML.
- Korrektur/Rückzug: Europe PMC führt für keine der acht Arbeiten einen Vermerk. Die Crossref-Abfrage gelang nur
  teilweise (Abfragelimit).
