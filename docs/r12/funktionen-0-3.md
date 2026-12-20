# R12.1a – Funktionen in Zustand 0–3 der Funktionsmatrix

Stand 20.12.2026, Basis `4ec35fa` (Zweig `kydon-redesign`), Arbeitszweig `worktree-agent-af90c0ebb41d96866`.
Zustände wie in R11 (`docs/r11/funktionsmatrix.md`, «Methode»): 0 vorgesehen · 1 Platzhalter · 2 teilweise ·
3 technisch implementiert · 4 integriert und über die Oberfläche erreichbar · 5 im Nutzerablauf geprüft ·
6 auf Echtgerät verifiziert. Ein Ablauf, der nur gegen einen **nachgebildeten Server** läuft, bleibt bei 4.
Die Matrixdateien selbst führt R12.1b nach; hier steht je Funktion eine Zeile und darunter die Begründung.

## Übersicht

| ID | Funktion | R11 | R12 | Belege | Verbleibende Lücke | Abhängigkeit (genau) |
|---|---|---|---|---|---|---|
| K03 | Passwort vergessen / neu setzen | 2 | **4** | `tests/r12-funktionen.spec.ts` «K03 …» (4), `tests/r11-sicherheit.spec.ts` «Passwort zurücksetzen: der Rücksprung aus der Mail (S-02)» | Kein Durchlauf gegen das echte Projekt (Mailversand, Link, neues Passwort) | Freigabe für einen Prüflauf gegen Supabase (Schreibzugriff, in R12 untersagt); Rücksprungadresse `…/profil` muss in der Redirect-Liste des Supabase-Projekts stehen (Betreiberkonfiguration) |
| M25 | Sprunghöhe per Kamera | 0 | — | — | — | gehört zum Sprungpaket (R12.12); hier nicht angefasst |
| E12 | Community-Kohortenvergleich | 1 | **1** | `src/domain/communityCohort.ts`; `tests/r12-funktionen.spec.ts` «E12 Kohortenregeln (ohne Server)» (9) | Kein Server, der Beiträge sammelt und Verteilungen liefert; keine gespeicherte Einwilligung; keine Oberfläche (Platzhalterseite bleibt) | Servertabelle + RLS + Aggregationsfunktion (Servermigration, in R12 untersagt); Einwilligungsfeld im lokalen Bestand (Schema, Paket R12.9); fachliche Festlegung der Mindest-Stichprobe; Rechtsgrundlage/Einwilligungstext (A6) |
| N06 | USDA-/BLS-Lebensmitteldaten | 0 | **2** | `scripts/buildFoodCore.mjs`, `scripts/foodCore.proposals.json`; `tests/foodCore.spec.ts` (23 grün, davon 5 neu) | Kuratierte Zuordnung `scripts/foodCore.curation.json` ist leer, daher kein USDA-Eintrag im Bestand; BLS nicht eingebunden | Menschliche Bestätigung jeder Zuordnung (Vorschläge sind keine Zuordnung); Produktentscheidung, ob BLS 4.0 (CC BY 4.0, Namensnennung) zusätzlich oder statt USDA eingebunden wird; BLS-Download liegt hinter einer Bot-Prüfung (OpenAgrar) |
| Z03 | Stripe-Kasse, Kundenportal, Stufenwechsel, Webhook | 3 | **3** | `tests/r12-funktionen.spec.ts` «Z03 …» (5, Oberfläche mit eingeschaltetem Bezahlweg gegen nachgebildeten Dienst); `tests/r11-bezahlweg.spec.ts`, `tests/billing.spec.ts` | Im Auslieferungsbau aus (`VITE_BILLING`); keine Echtzahlung | A4 (Stripe-Konto, Preise, Geheimnisse), A17 (Webhook-Ereignisse, Server-Patches ausrollen), A7 (Deployment), A8 (Schranken), A6 (Rechtstexte) |
| Z04 | Gründerpreis −30 % für die ersten 100 Trainer | 3 | **3** | `tests/r12-funktionen.spec.ts` «Z04 Gründerpreis» (4, reine Logik) | Gutschein nicht angelegt; Hinweis im Auslieferungsbau aus | A4: Gutschein `STRIPE_COUPON_FOUNDER` mit `max_redemptions=100`; für Monatsabos `duration=repeating`, `duration_in_months=12` («erstes Jahr»); dann `VITE_FOUNDER_OFFER=on` **und** `VITE_BILLING=on` |
| Z05 | Termin-Pass: Zielwerte des Einstellungstests | 0 | **0** | — | Nicht gebaut | A2 (Versprechen streichen oder neu fassen); widerspricht dem Beschluss vom 27.10. «keine Dienst- oder Behördenstandards» |
| Z06 | Mehrere Athleten in einem Athletenkonto | 2 | **2** | — (Trainerumschalter belegt in R11) | Kein Weg zu weiteren Athleten im Einzelmodus; Grenze `athletes: 3` nicht ausgewertet | A3 (Weg bauen oder Merkmal streichen); bei «bauen» zusätzlich A6 (Daten Dritter, Minderjährige im Einzelmodus) |
| Z07 | Konversionshinweis «belegte Referenz – Plus zeigt dir, wo du stehst» | 0 | **0** | — | Nicht gebaut | A8 (Perzentil-Schranke durchsetzen) und A4 (kaufbares Plus); vorher wäre der Hinweis falsch, weil das Perzentil frei angezeigt wird |
| R02 | Impressum mit Betreiberangaben (§ 5 DDG) | 2 | **2** | `tests/legal.spec.ts` «Ein unvollständiges Impressum sagt es» | Alle Betreiberfelder leer | A1 (Betreiberangaben); Darstellung optionaler Felder zusammen mit A1/A6 klären (siehe unten) |
| X06 | App-Store-Version (Capacitor) mit Brustgurt | 0 | **0** | Machbarkeit unten | Nicht gebaut | Freigabe neuer Abhängigkeiten (Capacitor, BLE-Plugin); Apple-/Google-Entwicklerkonto (kostenpflichtig); Mac mit Xcode und Echtgeräte; A7 |
| X07 | Wearable-/Gesundheitsanbindungen | 0 | **0** | Machbarkeit unten | Kein Client-Code | Setzt X06 voraus (HealthKit/Health Connect nur nativ); Garmin/Strava über Konto-Anbindung nur mit A5/F4 und Serverteil; Doktrin §43 «später und selektiv» |

## Begründung je Funktion

**K03 (2 → 4).** Der zweite Teil (Link aus der Mail → neues Passwort setzen → angemeldet) war mit R11 S-02
schon gebaut und geprüft; die Matrixzeile war veraltet. Im ersten Teil fehlte die Ehrlichkeit: die Anmeldeseite
meldete «Nachricht unterwegs» auch ohne Adresse, ohne Netz und bei Ratenbegrenzung. Jetzt liefert
`requestPasswordReset` ein Ergebnis mit Grund (`invalid_email`, `offline`, `not_configured`, `too_many_requests`);
ein Dienstfehler zu einer Adresse sieht weiterhin wie ein Erfolg aus (keine Kontoauskunft). Zwei neue Texte in
8 Sprachen. Alle Abläufe über die echte Oberfläche, aber gegen gestellte Supabase-Antworten → 4.

**E12 (bleibt 1).** Reine Fachlogik gebaut, nicht eingebunden: wann ein Ergebnis beitragen dürfte (Doktrin §40:
Einwilligung, standardisierter Test nach Protokoll v1.0, Protokollversion, zugelassene Methode, keine
Abweichung/kein Abbruch, Geschlecht, Alter, nie Minderjährige) und wie ein eigener Wert gegen eine
Serververteilung zu lesen wäre (nur gleiche Messung, Stichprobe offen genannt, außerhalb der Perzentilpunkte
keine Hochrechnung, Richtung «kleiner ist besser» beachtet). Der Beitrag ist de-identifiziert (Dekade, Jahr).
Die **Mindest-Stichprobe hat bewusst keinen Vorgabewert** — ohne ausdrückliche Angabe wirft die Funktion. Die
Oberfläche bleibt Platzhalter, deshalb kein höherer Zustand.

**N06 (0 → 2).** Netz und Lizenz sind geklärt: USDA FoodData Central ist gemeinfrei (CC0 1.0, an der Quelle
geprüft). Das Werkzeug erzeugt jetzt Vorschläge aus Foundation Foods (2026-04-30; die Fassung 2026-10-29 ist
im Download unvollständig) und SR Legacy, schließt Proben- und Einkaufszeilen aus, prüft beim Zusammenführen
mehrerer Bestände die Nährstoffzuordnung und zeigt je Kandidat die Werte je 100 g. Alle 56 Suchbegriffe haben
Kandidaten. Die Zuordnung bestätigt ein Mensch; bis dahin bleibt der Bestand unverändert. BLS: seit Version 4.0
(Dezember 2025) CC BY 4.0 — der Registertext «nicht lizenziert» war falsch und ist berichtigt; eingebunden ist
nichts.

**Z03 (bleibt 3).** Der Weg ist vollständig, aber im Auslieferungsbau aus; erreichbar nur über den Schalter. Neu
belegt über die Oberfläche: Kasse anlegen und weiterleiten, Rückkehr nach Abbruch, Kassenfehler, kein Netz,
nicht angemeldet, Kundenportal. Gefunden und behoben: ein Netzfehler beim Aufruf der Funktion wurde als
«fehlgeschlagen» statt «keine Verbindung» gemeldet (supabase-js liefert dann `FunctionsFetchError`, wirft aber
nicht). Zustand 4 erst, wenn der Bezahlweg im ausgelieferten Bau erreichbar ist.

**Z04 (bleibt 3).** Der Hinweis auf den Gründerpreis erschien mit `VITE_FOUNDER_OFFER=on` auch bei
ausgeschaltetem Bezahlweg — ein Angebot, das niemand kaufen kann. Jetzt nur mit beiden Schaltern. Die
Gutscheinregel an der Kasse ist als reine Funktion herausgelöst und geprüft (nur Trainerstufen, nur mit
hinterlegtem Gutschein, Eingabe unverändert; ist er aufgebraucht, folgt ein Versuch ohne ihn). Zahlen unverändert.

**Z05 (bleibt 0).** Hängt vollständig an A2. Technisch läge eine neu gefasste Zusage nahe am vorhandenen
selbst gesetzten Ziel je Test (`src/domain/testGoal.ts`); gebaut wird nichts, weil das die Entscheidung vorwegnähme.

**Z06 (bleibt 2).** Mehrere Athleten gibt es heute in der Trainerrolle (Coach Free: 3 Athleten im Jahr). Einen Weg im
Einzelmodus zu bauen oder die Grenze auszuwerten nähme A3 vorweg; eine Grenzprüfung ohne Weg wäre toter Code.

**Z07 (bleibt 0).** Solange das Perzentil frei angezeigt wird, wäre «Plus zeigt dir, wo du stehst» unwahr.

**R02 (bleibt 2).** Der technische Ort ist vollständig (Felder in `src/data/operator.ts`, Warnung bei fehlenden
Pflichtangaben, Prüffall). Inhalte trägt nur der Betreiber ein (A1). Für A1 zu wissen: (1) optionale Zeilen
(Telefon, Vertretungsberechtigte, Register, USt-IdNr.) erscheinen leer ebenfalls als «noch nicht hinterlegt» in
Warnfarbe — auch wenn sie für den Betreiber gar nicht zutreffen; (2) das Feld `dataContact` wird nirgends
angezeigt. Beides betrifft die Rechtsseite und ist deshalb nicht geändert.

**X06/X07 (bleiben 0).** Siehe Machbarkeit.

## Machbarkeit X06/X07 (keine Abhängigkeit eingebaut)

Geprüft am 20.12.2026 im npm-Verzeichnis (Version, Lizenz):

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android` | 9.2.0 | MIT | Hülle für iOS/Android um den bestehenden Bau |
| `@capacitor-community/bluetooth-le` | 9.0.0 | MIT | Brustgurt (Herzfrequenz-Dienst 0x180D) auf dem iPhone, wo Web Bluetooth fehlt |
| `@capgo/capacitor-health` | 9.0.1 | **MPL-2.0** | HealthKit / Health Connect (in `docs/native-app.md` vorgesehen) |
| `capacitor-health` | 8.4.0 | MIT | Alternative zu oben, eine Hauptversion zurück |

- **Naht im Code ist vorhanden:** `src/lib/bluetooth/heartRate.ts` (`connectHeartRate`, `bluetoothSupport`,
  `HeartRateConnection`). Eine native Umsetzung wäre eine zweite Implementierung hinter derselben Schnittstelle;
  die Oberfläche bliebe unverändert.
- **X07** braucht zusätzlich die Tabelle `health_connections` (mit RLS bereits angelegt) und eine Einwilligung
  je Datenart; Garmin/Strava als Konto-Anbindung bräuchte OAuth über den Server (A5/F4).
- **Kosten/Zugänge, die nur der Betreiber hat:** Apple Developer Program, Google-Play-Konto, Mac mit Xcode,
  Echtgeräte; Store-Texte und Datenschutzangaben (A6, A13). Die Landingpage kündigt die App als «bald verfügbar» an.
- **MPL-2.0** ist eine Datei-Copyleft-Lizenz: Änderungen an den Dateien des Plugins wären offenzulegen, eigener
  Code nicht. Vor einer Freigabe bewusst entscheiden oder die MIT-Alternative prüfen.
