# Glossar M1 (einheitliche Definitionen)

Stand: 21.12.2026. Gilt für alle Pakete, die Annahmenprüfung (`annahmen-pruefung.md`) und das Finanzmodell in `modell/`.
Trennzeichen der CSV-Dateien: Semikolon. Dezimaltrennzeichen im Text: Komma.

## 1. Nutzerstufen (Trichter)

| Begriff | Definition | Zählt in KYDON als |
|---|---|---|
| Installation | Erstes Öffnen der App aus dem Store (Gerät). Store-Kennzahl, nicht Nutzer. | Store-Messung (Apple/Google). Nicht KYDON-Konto. |
| Registrierung | Anlegen eines KYDON-Kontos (Anmeldung). Pflicht laut Produktdoktrin: „Konto Pflicht“. | Basis der Modelle H und ChatGPT. |
| Aktiver Nutzer | Registriertes Konto mit mindestens einer Messung/Sitzung im Betrachtungsmonat. | Platzhalter 35 % (H) – nicht belegt. |
| Testabonnent | Nutzer mit kostenloser Probephase (Trial). KYDON hat im Repo derzeit **keine** Probezeit. | Nicht im Modell H, nicht im ChatGPT-Modell. |
| Zahlender Kunde | Aktives Abo im Betrachtungsmonat (bezahlte Periode). | Zähler für Umsatz, Kündigung, Renewal. |

Die Modelle verwenden die Begriffe nicht einheitlich: H zählt „Registrierte Nutzer“ und „Aktive Nutzer“; ChatGPT zählt „Registrierungen“ und „Kaufquote aller Registrierungen“. Kennzahlen aus App-Store-Benchmarks (K01–K03) beziehen sich dagegen auf **Installationen**. Daraus folgt: Konversionswerte sind nur mit gleicher Basis vergleichbar.

## 2. Abo-Kennzahlen

| Begriff | Definition | Hinweis |
|---|---|---|
| Kündigungsrate (Churn) je Monat | Anteil der zahlenden Kunden zu Monatsbeginn, die im Monat nicht mehr zahlen: Verlust ÷ Bestand zu Monatsbeginn. | Stets „je Monat“ angeben. Basis: Bestand, nicht Kohorte. |
| Monatliche Verbleibsrate | 1 − Kündigungsrate. | Umrechnung siehe Abschnitt 4. |
| Erste Verlängerungsrate (Renewal-Rate, RevenueCat) | Anteil der Abonnements, die die **erste** Verlängerung erreichen (Kohorte: Neuabschlüsse einer Laufzeit). Der Zeitbezug ist die Laufzeit (Woche, Monat, Jahr). | **Nicht** gleich Kündigungsrate. RevenueCat definiert sie im Artikel nicht formal (K05, geprüft 21.12.2026). |
| Kohorte | Gruppe der im selben Monat Neu-Abgeschlossenen, über die Zeit verfolgt. | Notwendig für Lebensdauer- und Renewal-Werte. |
| Kundenlebensdauer (undiskontiert) | 1 ÷ monatliche Kündigungsrate (bei konstanter Kündigung). | Jahresabos: erwartete Zahl bezahlter Jahre = 1 ÷ (1 − Erstverlängerungsrate), bei konstanter Verlängerung. |
| LTV | Deckungsbeitrag je zahlendem Kunden über die erwartete Lebensdauer, undiskontiert. | Muss gemeinsam mit Gebühren und variablen Kosten gerechnet werden. |
| Jahresabo-Anteil | Anteil der Jahresabos an den zahlenden Kunden (Stückzahl). | K04 nennt Umsatz- und Planvolumenanteile; diese sind nicht dasselbe. |

## 3. Akquisition

| Begriff | Definition | Hinweis |
|---|---|---|
| Kosten je Installation (CPI) | Werbeausgabe ÷ Installationen aus Werbung. | K01/K02 (USA, App Store Search Ads). |
| Kosten je Tap (CPT) | Werbeausgabe ÷ Tippvorgänge auf die Anzeige. | Nicht gleich Registrierung. |
| Install-zu-Zahler-Konversion | Zahlende Kunden ÷ Installationen derselben Kohorte. | K03: 7,80 % (USA, Health & Fitness, C). |
| Registrierung-zu-Zahler-Konversion | Zahlende Kunden ÷ Registrierungen. | Basis des ChatGPT-Modells („Kaufquote“). Für KYDON nicht belegt. |
| CAC (paid) | Werbeausgabe ÷ neue zahlende Kunden, **die einer bezahlten Kampagne zugerechnet werden**. | Zuordnung braucht Tracking; in M1 nicht belegt. |
| CAC (blended, Modell H) | Gesamtes Marketing eines Jahres ÷ **alle** neuen zahlenden Kunden im Jahr (inkl. organisch). | Modell H, Blatt Kennzahlen B11 = Marketing × 12 ÷ Summe neuer Zahler Monate 1–12. Kein Kanal-CAC. |
| Werblicher CAC (ChatGPT) | Kosten je werblicher Registrierung ÷ Kaufquote (3 € ÷ 5 % = 60 €). | Formal konsistent, aber die 3 € je Registrierung sind nicht belegt. |
| Organische Registrierung | Registrierung ohne bezahlte Werbung. | Reichweite ist nicht unbegrenzt; Wachstum ist eine Annahme. |

## 4. Umrechnungen (Formeln)

- Monatsverlust ↔ monatliche Verbleibsrate: Verbleib = 1 − Verlust. Verbleib nach n Monaten = (1 − Verlust)^n.
- Mittlere Lebensdauer (Monate) = 1 ÷ Verlust.
- Erste Verlängerungsrate r (Jahresabo) → erwartete bezahlte Jahre = 1 ÷ (1 − r), nur bei konstanter Verlängerung und nur für Jahresverlängerungen.
- Erste Verlängerungsrate r (Monatsabo) ist **keine** Monatsrate. Für eine Monatsrate fehlt die Kohortenkurve; sie ist daher nicht in eine Kündigungsrate umrechenbar (siehe Prüfung).
- CAC aus CPI und Konversion: CAC = CPI ÷ Install-zu-Zahler-Konversion (nur wenn Install-Basis und Zahler-Basis übereinstimmen).

## 5. Preise und Währung

- Alle Preise im Modell sind **Brutto inkl. USt** (DE 19 %), sofern nicht anders vermerkt. Netto = Brutto ÷ 1,19 (DE-Satz).
- Jahresbetrag vs. Monatsbetrag: Ein Preis „je Jahr“ wird nie als Monatspreis gelesen, außer als ausdrücklich gekennzeichnetes Monatsäquivalent (Jahr ÷ 12).
- Währung: USD-Quellen werden nur mit einem belegten Kurs und Datum in EUR umgerechnet. Ohne Kursquelle steht `U` (unbekannt) bzw. der Platzhalter `[Kurs U]`.
- Im Repo-Feld `monthlyEur` (src/data/pricing.ts) stehen Werte wie 4,9 (Plus), 9,9 (Pro), 19,9 (Elite) – offenbar Jahresbetrag ÷ 10, kein echter Monatspreis. Ob das Feld bewusst so ist, bleibt zu klären.

## 6. Zeitbezug

- Monatswerte: je Kalendermonat, Ende des Monats.
- Jahreswerte: Summe oder Ende des Jahres, im Text stets genannt.
- Quellenzeitbezug: Jede Zahl trägt den Erhebungs- oder Erscheinungszeitraum laut Quelle. „2026“ im Titel ist kein Datenjahr (K05 Veröffentlichung laut Abruf 13.10.2022).

## 7. Kennzeichnung

- Belegt: Quelle mit ID, Stufe A–D.
- Annahme: Stufe E, ausdrücklich benannt.
- Unbekannt: `U` (keine Quelle, keine Annahme).
- Herkunft (H oder ChatGPT) ist kein Beleg.
