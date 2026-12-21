# Native Vorbereitung Android und iOS (D13)

Stand: 21.12.2026 · Auftrag D13 · Basis `kydon-redesign` (30ded73)
Vollständiger Arbeitsplan: [native-app.md](native-app.md) · Begründung Capacitor: [store-weg.md](store-weg.md) · PWA: [pwa-vollendung.md](pwa-vollendung.md)

> **Nur Vorbereitung.** Keine Konten angelegt, keine Gebühr bezahlt, nichts gebaut, nichts eingereicht. Kosten sind nur
> mit Quelle angegeben; alles andere ist **U** (unbelegt) und muss vor einer Entscheidung geprüft werden.

## 1. Entscheidung und Stand

- Weg: Capacitor-Hülle um die bestehende PWA (`docs/store-weg.md`). Nicht React Native, nicht Flutter.
- Build: `npm run build` (Produktionsbau, 21.12.2026 erfolgreich). `npx cap` ist nicht eingerichtet; kein `ios/` oder
  `android/`-Ordner im Repo.
- Store-Hinweis aus der Plattform-Praxis (`docs/native-app.md` §0): Apple prüft Apps mit reiner Website-Hülle streng
  (Richtlinie 4.2). Ohne native Funktionen (Bluetooth, HealthKit, Widget) ist die erste Version gefährdet.

## 2. Technische Vorbereitung

| Thema | Stand | Nächster Schritt | Zuständig |
|---|---|---|---|
| Hülle | nicht angelegt | `npm install @capacitor/core @capacitor/cli` und Plattformen anlegen, sobald Entscheidung fällt | T |
| Datenhaltung | `localStorage` und IndexedDB; in WebView unter Speicherdruck löschbar (`native-app.md` Phase 2) | Bestand zusätzlich nativ speichern hinter `localStore.saveData` | T |
| Service Worker in der Hülle | nicht vorgesehen | in der nativen Fassung abschalten; die App liegt lokal im Paket | T |
| Bluetooth (Brustgurt) | Web Bluetooth nur Chrome auf Android und Desktop (`src/lib/bluetoothHr.ts`) | zweite Implementierung über `@capacitor-community/bluetooth-le` in `src/lib/bluetooth/heartRate.ts`; Fachlogik unverändert | T |
| Apple Health / Health Connect | nicht umgesetzt | `@capgo/capacitor-health` (lesen Ruhepuls, HRV, Schlaf, Gewicht, Workouts); HRV-Typen getrennt führen (SDNN ≠ RMSSD) | T, J (Einwilligung) |
| Erinnerungen | Web Push (VAPID, `src/lib/push.ts`, `public/push-sw.js`) | APNs und FCM über `@capacitor/push-notifications`; Schlüssel nur im Supabase Vault | T |
| Universal Links und App Links | nicht eingerichtet (Anmelde-Mails führen auf `kydon.app`) | `apple-app-site-association` und `assetlinks.json` auf der Website; Weiterleitungs-URLs in Supabase | T, B |
| Export und Teilen | Download-Links funktionieren in der WebView nicht | `@capacitor/filesystem` und `@capacitor/share` | T |
| Kamera und Fotos | Browser-Zugriff (`getUserMedia`) | `@capacitor/camera` mit Berechtigungstexten in `Info.plist` und `AndroidManifest.xml` | T |
| Externe Links | Stripe-Portal und Rechtstexte | `@capacitor/browser` | T |
| Content Security Policy | Ausnahme für `capacitor://localhost` (iOS) bzw. `https://localhost` (Android) fehlt | `public/_headers` prüfen; die Hülle hat eigene Herkunft | T |
| Abrechnung | Stripe-Abrechnung über Webhook (`stripe-webhook`) | In der Store-Fassung nach Plattformregeln prüfen (siehe §3) | J, B |
| Konto-Pflicht oder ohne Konto nutzbar | **Widerspruch:** `CLAUDE.md` sagt «Konto Pflicht»; `docs/store-weg.md` sagt «Die App bleibt ohne Konto benutzbar». Die Entscheidung bestimmt Store-Prüfung und Demo-Zugang. | Betreiber klärt den Widerspruch; danach Prüfer-Zugang mit Demo-Daten (keine Testgruppen-Daten) | B |

## 3. Wirtschaftliche Vorbereitung

### 3.1 Gebühren mit Quelle (abgerufen 21.12.2026)

| Posten | Betrag | Quelle |
|---|---|---|
| Apple Developer Program | 99 USD je Mitgliedsjahr (oder Landeswährung, wo verfügbar) | developer.apple.com/programs/whats-included |
| App-Store-Provision für digitale Güter und Abos, Standard | 30 % | dieselbe Seite |
| App-Store-Provision, reduziert (Small Business Program oder qualifizierte Abos) | 15 % | dieselbe Seite. Teilnahme ist Betreiberentscheidung |
| Abweichende Sätze in Brasilien, EU, Japan, Niederlande, Russland, Südkorea | U (Seite nennt nur, dass es abweicht) | dieselbe Seite |
| Google Play Developer (einmalige Registrierung) | 25 USD | support.google.com/googleplay/android-developer/answer/6112435 |

### 3.2 Ohne Quelle (aus `docs/native-app.md` übernommen, **nicht bestätigt**)

| Posten | Angabe im Repo | Status |
|---|---|---|
| D-U-N-S-Nummer für Firmenkonto | kostenlos, bis zu ca. 2 Wochen | U; die Apple-Seite nennt sie nicht (sie verweist auf die Anmeldeseite) |
| Google-Testpflicht für private Konten | geschlossener Test mit 12 Testern über 14 Tage | U; die Google-Seite verweist auf eine Detailseite, die nicht abgerufen wurde |
| Mac für iOS-Build | Mac mini ca. 700 € | U |
| iPhone und Android-Gerät zum Test | ca. 250 € und ca. 150 € | U |
| Polar H10 | ca. 90 € | U |
| RevenueCat | 0 € bis 2 500 USD Umsatz je Monat, danach ca. 1 % | U |
| Cloud-Build (Codemagic, MacinCloud) | Freikontingente bzw. ca. 30–50 € je Monat | U |

### 3.3 Abrechnung (größte offene Frage)

- Nach `docs/store-weg.md`: Ein Abo, das in der App verkauft wird, verlangt die Plattformabrechnung. Eine Abrechnung
  nur außerhalb der App ist zulässig, darf aber in der App nicht beworben werden.
- Die Provision (30 % oder 15 %) trifft die Abo-Einnahmen. Bei einem Abo-Preis von 9,90 € je Monat (Beispiel aus dem
  Repo, nicht geprüft) sind das 2,97 € oder 1,49 € je Monat und Kunde vor Steuern (rechnerisch aus den Quellenwerten).
- Zu prüfen (J, B): Apple-Richtlinie 3.1.1 zu Zahlungen in der App und die Google-Regeln zur Abrechnung. Die Regeln sind
  nicht abgerufen worden.

### 3.4 Kosten für den ersten Schritt (Mindestumfang)

| Posten | Betrag | Status |
|---|---|---|
| Apple Developer Program | 99 USD je Jahr | Quelle (3.1) |
| Google Play | 25 USD einmalig | Quelle (3.1) |
| Rest (Geräte, Mac, Dienste) | U | nicht geschätzt |

## 4. Store-Anforderungen mit Bezug zu KYDON

- **Keine medizinischen Aussagen** (§82 und Produktdoktrin §2.2). Store-Texte dürfen keine Diagnose oder Risikoaussage enthalten.
- **Belegbare Angaben** (§81): «wissenschaftlich validiert» nur mit Quelle.
- **Datenangaben:** Apple «App Privacy», Google «Data safety». Angaben zu Konto, Messwerten, Gesundheitsdaten und Nutzungsstatistik
  (Abgleich mit `src/features/legal/texts.ts`). Juristische Prüfung (J).
- **Altersfreigabe:** Apple-Fragebogen und IARC. Antworten hängen von D10 ab (`docs/markt-altersgrenze.md`).
- **Kein nachgeladener Code** (Richtlinie 2.5.2, siehe `docs/native-app.md` §0): Die Hülle lädt keine Funktion
  nach. Die Ansagen und Modelle liegen im Paket.

## 5. Gerätetest (Voraussetzung, nicht in dieser Runde)

- Mindestens ein iPhone und ein Android-Gerät mit Bluetooth-Brustgurt. Ohne Gerät keine Aussage zu Bluetooth und Health.
- Prüffälle: Bestand überlebt App-Neustart und «Speicher freigeben»; Universal Link öffnet die Anmeldung; Export als Datei.

## 6. Entscheidungen des Betreibers

1. Firmen- oder Privatkonto (Empfehlung im Repo: Firma; D-U-N-S klären).
2. Abrechnung in der App über die Stores oder nur außerhalb der App (Provision 30 % oder 15 %).
3. Konto-Pflicht oder Nutzung ohne Konto (Widerspruch CLAUDE.md und store-weg.md).
4. Termin für den ersten Gerätetest.
5. Zeitpunkt und Umfang der Capacitor-Hülle (Umsetzungsrunde nach D13).
