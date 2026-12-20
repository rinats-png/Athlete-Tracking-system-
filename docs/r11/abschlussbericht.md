# R11 – Abschlussbericht

Zweig `kydon-redesign`, Stand am Ende von R11 (Commit siehe §9). Kein Merge in den Hauptzweig, kein Deployment, keine Servermigration, keine Schreibzugriffe auf das Supabase-Projekt.
Bildbudget: 16 von 30 Credits verbraucht.

Alle Zahlen stammen aus den Paketberichten in `docs/r11/` und den dort genannten Prüffällen. Schätzungen sind als solche gekennzeichnet.

## 1. Kurzfassung

- **Technisch weitgehend fertig, fachlich und rechtlich nicht freigegeben.**
  - 178 von 190 Funktionen sind integriert und über die Oberfläche erreichbar.
  - 116 Funktionen sind im Nutzerablauf durch Prüffälle belegt (`funktionsmatrix.md`).
  - Am echten Gerät ist keine Funktion verifiziert.
- **R11 hat echte Fehler gefunden und behoben**, darunter einen kritischen und mehrere hohe:
  - Shuttle-Run-VO2max lag bis −37 % daneben.
  - Ein Abo lief nach der Kontolöschung weiter.
  - Zwei Tabs überschrieben sich gegenseitig.
  - Das Satz-Log zeigte «1» statt «100» kg.
  - Doppelabos waren möglich.
  - /training brauchte an der Speichergrenze 5 s.
  - Rekorde wurden aus 30er-Sätzen hochgerechnet.
- **Bis zu einem kommerziellen Betrieb fehlen vor allem Entscheidungen und Freigaben, kaum Code:**
  - Impressum, Rechtsprüfung, Stripe-Konto
  - Trainerfreigabe der Regeln und Bilder
  - Echtgeräteprüfung
  - Ausrollen der Server-Patches

## 2. Was funktioniert (belegt)

| Bereich | Stand | Beleg |
|---|---|---|
| Messen ohne Netz | Testlauf, Ergebnis, Protokoll und Einordnung nur gegen den Messfehler (Regel 7), alles offline | `r11-integritaet.spec.ts` (Training komplett offline), `messenAblauf.spec.ts` |
| Formeln | 68 Formeln geprüft: A 30 · B 18 · C 20. Shuttle-Run, Cooper, Sayers, e1RM-Grenze und Sinclair korrigiert | `sportwissenschaft.md` §1 |
| Datenhaltung | Migrationen, Quarantäne beschädigter Sätze, Zwei-Tab-Abgleich, Notsicherung in IndexedDB bei vollem Speicher, Export↔Import identisch | `datenintegritaet.md`, `performance.md` |
| Abgleich | Holen vor Schreiben, kein Scheinkonflikt bei verlorener Antwort, nur ein Abgleich zugleich über alle Tabs | `r11-integritaet.spec.ts` |
| Langzeit | 24 Profile über 6–12 Monate simuliert; Rekord-, Steigerungs- und Zusammenfassungsfehler behoben | `langzeitsimulation.md` |
| Leistung | /training an der Speichergrenze 5,0 s → 0,55 s, 59 755 → 1 234 DOM-Knoten, unabhängig vom Bestand | `performance.md`, `r11Performance.spec.ts` |
| Oberfläche | 2 442 Ansichten abgetastet (12 Breiten, 8 Sprachen, hell/dunkel). Kein bleibender Überlauf, keine abgeschnittenen Texte. Erfassen mit einem Tipp je Satz in 5 Lagen | `ux-ui.md` |
| Kamera/Sensoren | Wiederholungszähler, Lauf- und Hantelanalyse mit Fehlerband aus künstlicher Prüfung; B1–B6 behoben | `bewegungsanalyse.md` |
| Sicherheit | S-01 bis S-10 behoben, ausser S-06 (`npm audit`, Entscheidung). RLS-Prüfung ohne Befund, keine Geheimnisse im Client | `sicherheit.md`, `npm run security` |
| Bezahlweg (Code) | Kein Doppelabo, Stufenwechsel anteilig, Webhook liest Abos frisch, SEPA-Nachzahlung, Laufzeitende in `phrase`, ein Stripe-Kunde je Nutzer | `monetarisierung.md`, `r11-bezahlweg.spec.ts` |
| Übungen | 128/128 bebildert, KI-Vorprüfung A 92 · B 36 · C 0 · D 0. 54 Katalogkorrekturen als Entwurf | `bildabnahme.md`, `uebungskatalog-pruefung.md` |
| Sprachen | 8 Sprachen schlüsselvollständig (`checkLocale`) | `src/i18n` |

## 3. Teilweise, Vorschau oder nur nachgebildet geprüft

- **Trainingspläne:** 37 Methodenregeln sind «ungeprüft», 18 davon ohne Quelle.
  - Pläne laufen nur hinter dem Vorschauschalter (Regel 11).
  - Ohne fachliche Prüfung ist die Schleife Test → Regel → Plan kein Alleinstellungsmerkmal, sondern ein Risiko.
- **Hantel-m/s, Kontaktzeit, IPF-Tiefe:** nur Vorschau, Fehlerbänder aus künstlicher Prüfung.
- **Abgleich, Teams, Planzuweisung, Freigaben, Kalender-Abo, KI-Umformulierung:** nur gegen nachgebildete Server geprüft, kein Live-Durchlauf.
- **Bezahlweg:** Im Auslieferungsbau ist er aus (`VITE_BILLING`); heute ist für alle alles frei.
  - Sechs bezahlte Merkmale haben keine Schranke (A8).
- **Server-Patches:** Kontolöschung, M-06, M-07, M-10 und M-13 sind im Code, aber nicht ausgerollt.
- **Übersetzungen:** vollständig, aber nicht muttersprachlich abgenommen.

## 4. Was externe Freigabe braucht

Vollständig mit Folgen in `offene-entscheidungen.md`.

| Wer | Was | Kennung |
|---|---|---|
| Betreiber | Impressum, Termin-Pass-Versprechen, «3 Athleten», Stripe-Konto und -Preise, Strava/Garmin-Wortlaut, Schranken für bezahlte Merkmale, Termin-Laufzeit, Zahlungsverzug, `npm audit fix`, Nachrechnen gespeicherter Altwerte | A1–A5, A8–A12 |
| Betreiber | IndexedDB als Hauptspeicher, Speicher-Vorwarnung, Satz-Fokus beim Start, Ausrollen der Server-Patches und Webhook-Ereignisse, Querformat im Training | A14–A18 |
| Betreiber | Merge, Deployment, Umzug auf IONOS | A7 |
| Recht | Datenschutzerklärung (auch Kamera/Mikrofon/Standort), Nutzungsbedingungen, AVV, Art. 9 DSGVO, Abgrenzung MDR | A6, A13 |
| Trainer/Sportwissenschaft | 128 Übungsbilder, 37 Regeln, 18 Regeln ohne Quelle, Rekordregel, Rückkehr nach Pause, Plausibilitätsschwelle, Katalog-Dubletten, Trendwort/Leave-one-out, Sinclair-Koeffizienten | B1–B13 |
| Muttersprachler | 7 Übersetzungen | B4 |
| Echtgeräte | Kamera, Sensoren, Push, Kalender-Abo, Bildschirmleser, Systemschriftgröße, Messgerätevergleich | `echtgeraete-pruefplan.md` |
| Supabase | Live-Durchlauf mit zwei Testkonten (Schreibzugriff nötig) | D |

## 5. Risiken

1. **Fachliche Haftung:** Ungeprüfte Trainingsregeln, Fehlerbänder aus künstlicher Prüfung und KI-geprüfte Übungsbilder.
   - Die KI-Prüfung ersetzt keine Trainerfreigabe.
   - Gegenmittel heute: Vorschauschalter und «ungeprüft»-Kennzeichnung.
2. **Recht:** Gesundheitsnahe Daten (Art. 9), Nähe zur Medizinprodukte-Verordnung, ungeprüfte Rechtstexte, fehlendes Impressum.
3. **Gerätespeicher:** localStorage endet bei rund 2 650 Einheiten.
   - Danach greift nur noch die Notsicherung.
   - Fotos im Bestand beschleunigen das.
4. **Verkauf ohne Schranken:** Mit eingeschaltetem Bezahlweg zahlten Kunden teils für frei Verfügbares (A8).
   - Der Termin-Pass verspricht eine nicht gebaute Leistung (A2).
5. **Abhängigkeiten:** 10 bekannte Befunde aus `npm audit`, davon 2 kritisch. Teils betreffen sie nur Entwicklungswerkzeuge.
6. **Ungeprüfte Live-Pfade:** Abgleich und Teams sind nie gegen den echten Server gelaufen.
7. **iOS-PWA:** Push, Kamera und Speicherquote verhalten sich unter Safari anders. Ungeprüft.

## 6. Voraussetzungen für eine Veröffentlichung (Reihenfolge)

1. A1 Impressum, A6/A13 Rechtsprüfung. Ohne sie kein öffentlicher Betrieb.
2. A7 Freigabe für Merge und Deployment, Server-Patches ausrollen (A17).
3. Live-Durchlauf gegen Supabase mit zwei Testkonten (D).
4. Echtgeräteprüfung, Mindestsatz laut Prüfplan: ein iPhone, ein schwaches Android, ein Tablet.
5. Für den Verkauf zusätzlich:
   - Stripe (A4)
   - Schranken- und Versprechensentscheidungen (A2, A3, A8, A9, A10)
   - Testkauf je Stufe im Stripe-Testmodus
6. Für Trainingspläne ausserhalb der Vorschau: Fachfreigabe B2/B6.

## 7. Wettbewerbswert und Abstand zu einer kommerziellen Fassung

Quelle: `wettbewerbsvergleich.md`.

**Stärken.** Bei keiner der untersuchten Apps ist Folgendes belegt:

- ein Veränderungsurteil nur gegen den eigenen Messfehler;
- Referenzwerte mit Quelle und Qualitätsstufe, und Schweigen, wo es keine gibt;
- eine breite Feldtest-Batterie mit Protokoll;
- ein Wirksamkeitsnachweis für Trainer;
- Offline-Diagnostik für Gruppen;
- Ehrlichkeitsregeln: Prognose mit Band, keine Prozent-Chance.

**Lücken gegenüber dem Markt:**

- keine Store-App;
- keine Uhr-App;
- keine Anbindung an Apple Health oder Health Connect;
- keine Konto-Anbindung an Strava oder Garmin, nur Dateiimport.

Bewusst nicht gebaut: Lastvorschläge je Satz und ein Feed (Doktrin).

**Abstand zur kommerziellen Fassung.** Der Code ist kein Engpass. Es fehlen vor allem die Schritte in §6:

- Freigaben, Recht und Echtgeräte, geschätzt 2–4 Wochen Kalenderzeit, abhängig von Dritten;
- dazu die Entwicklungsarbeit in §8.

## 8. Restarbeiten, priorisiert

Aufwand als grobe Schätzung in Personentagen (PT) Entwicklung. Wartezeit auf Dritte ist nicht enthalten.

| Prio | Arbeit | Aufwand | Abhängig von |
|---|---|---|---|
| 1 | Server-Patches ausrollen, Webhook-Ereignisse abonnieren, Live-Durchlauf Supabase mit zwei Testkonten, gefundene Fehler beheben | 2–3 PT | A7, A17, Schreibzugriff |
| 1 | Echtgeräteprüfung nach Plan (Kamera, Sensoren, Push, Bildschirmleser, Schriftgrösse), Befunde beheben | 3–5 PT | Geräte, Messgerät für m/s |
| 1 | Impressum und Rechtstexte einpflegen | 0,5 PT | A1, A6, A13 |
| 2 | Schranken für bezahlte Merkmale oder Bereinigung der Paketliste; Termin-Pass und «3 Athleten» angleichen | 2–4 PT | A2, A3, A8, A9 |
| 2 | IndexedDB als Hauptspeicher, Fotos als Blob, Speicher-Vorwarnung | 4–6 PT | A14, A15 |
| 2 | `npm audit fix` mit Regressionstest | 1 PT | A11 |
| 2 | Nachrechnen gespeicherter Altwerte (Shuttle-Run, Sinclair) als Migration | 1 PT | A12 |
| 3 | Regeln mit Quellen nachtragen oder Pläne ausblenden; Katalogkorrekturen übernehmen | 2–3 PT plus Fachzeit | B2, B6, B10 |
| 3 | Satz-Fokus beim Start in den Blick holen | 0,5 PT | A16 |
| 3 | Flaches Querformat im Training: Pausenverlängerung und Gewichtsverstellung erreichbar machen, Prüffälle für das Querformat-Projekt angleichen | 0,5–1 PT | A18 |
| 3 | Kurzfristige Wettbewerbspunkte: «Letztes Mal» im Satz-Log, Verlängerungserinnerung, Messfehler im Share-Text | 2–3 PT | Produktentscheidung |
| 4 | Store-App (Capacitor), Health-Anbindung, Strava-Konto | je 5–15 PT | F4, Produktentscheidung |

## 9. Abschlussprüfung (R11.13)

**Unabhängige Prüfung.** Ein eigener Prüfagent hat den integrierten Stand geprüft, ohne die Paketberichte zu kennen.
Es gab keine kritischen Befunde. Fünf mittlere Befunde wurden behoben (3f3c6e2), jeweils mit Regressionstest:

| Befund | Behebung |
|---|---|
| Die Trainingszusammenfassung rechnete die e1RM-Grenze anders als das Trainingslog | Überall gilt dieselbe Grenze: Wdh + RIR ≤ 10 (`e1rmReliable`) |
| Abgeleitete Werte hatten sich geändert, die Version aber nicht | `DERIVE_VERSION` 2026.12.1 |
| Freies Training und Suche boten Bibliothekspläne mit ungeprüften Regeln an (Regel 11) | Dieselbe Sperre `libraryPlanUsable` an allen Stellen; ein Wächtertest prüft das |
| Nach «alles löschen» in einem Tab schrieb die zurückgehaltene Zweitschrift eines anderen Tabs die Daten zurück | `dropPendingBackup` beim Löschereignis |
| Stripe-Webhook nach einer Kontolöschung: Fremdschlüsselfehler, Stripe wiederholt endlos | Antwort 200 mit `ignored` |

Zusätzlich:
- toter Code (`changeBeyondError`) entfernt;
- Typprüfungshinweis in `push` an die richtige Stelle gesetzt;
- fehlende Formelnamen in 8 Sprachen ergänzt;
- «heute» und alle Tageszuordnungen auf den Ortstag umgestellt (8ec4392, 100 Stellen in 81 Dateien).

**Volllauf** gegen den endgültigen Bau (`VITE_TRAINING_PLAN=preview`) auf Telefon, Tablet und Desktop.
Das sind 6 912 Prüffälle, gelaufen mit 2 Workern in 45,5 min:

- **6 869 bestanden.**
- **3 fehlgeschlagen:** jeweils derselbe Fall «Service Worker wartet» je Gerät.
  - Ursache: Der Prüffall las ein liegengebliebenes `dist/sw.js` statt des geprüften Baus.
  - Das war kein Fehler der App. Der geprüfte Bau enthält `SKIP_WAITING`.
  - Die Ursache ist in R12.0 behoben (4ec35fa): Der Prüffall liest jetzt `KYDON_DIST`.
- **40 übersprungen,** alle bedingt und schon vor R11 vorhanden:
  - 18 brauchen Live-Zugang zu Supabase (`authz-live`).
  - Die übrigen gelten nur für eine Layoutbreite, z. B. die schwebende Leiste unter lg.

**Querformat-Telefon** (eigenes Projekt, nicht Teil der drei Geräteklassen): 5 Abläufe im Training scheiterten.
Sie klickten Knöpfe, die die Vollbild-Bühne im flachen Querformat bewusst ausblendet («nur Phase und Zahl»).
Das ist kein Fehler der App. In R12.0 prüfen die Abläufe dort den Blickmodus und bedienen dann hochkant.
Die fehlenden Bedienmöglichkeiten im Querformat sind Entscheidung A18.

Endstand R11: Commit f928850 (Bericht), danach R12.
