# Netz-Audit: Anfragen der App an Supabase während der Pixel-Messung

Stand 21.12. · Basis `kydon-redesign` (30ded73) · Befund aus `docs/offen.md`: „Pixel-App sendet während Messung 22 Anfragen an den Konto-Dienst, obwohl Abgleich im Profil aus ist“.

Maschinenlesbare Fassung: [netz-audit-supabase.json](netz-audit-supabase.json).
Gesamtprotokoll vorher/nachher: [netzprotokoll-vorher-nachher.json](netzprotokoll-vorher-nachher.json).

## 1. Was die Zahlen sind

| Lauf | Quelle | Anfragen nach außen | Was protokolliert war |
|---|---|---|---|
| `sim/2026-12-21_094029` | Simulation (Chromium, kein Gerät), Stand 146a812 | **22** | nur Anzahl und Hostname |
| `sim2/2026-12-21_094441` | Simulation, gleicher Ablauf | **42** | nur Anzahl und Hostname |

Beide Läufe zeigen nur den Hostnamen `bsbionvnsvqghaqijmpl.supabase.co`. **Die 22 Anfragen sind nicht einzeln rekonstruierbar**: die Protokolle enthielten weder Methode noch Pfad noch Zeitpunkt. Die Zahl 42 in `sim2` (nicht 22) weicht vom Auftrag ab; es ist derselbe Host, derselbe Ablauf, aber ein längerer Lauf mit mehr Wiederholungen. Beides ist unten belegt, soweit reproduzierbar.

Damit die 22 künftig einzeln prüfbar sind, protokolliert der Netzwächter jetzt je Anfrage Methode, Host, Pfad (ohne Abfrage, ohne Körper) und Zeit (`scripts/pixel/lib/ablauf.mjs`, Feld `netz.anfragen`).

## 2. Methode

- Ein Prüfbau mit Quellkarte (`scripts/pruefbau.sh`-Schalter, `vite build --sourcemap`), Chromium über Playwright, Zustände wie im Messablauf (`vorbereiten()`): lokales Testkonto, Sitzungsstub `kydon.auth`, Abgleich aus oder an (`kydon.sync.enabled`), Einwilligung verweigert oder erteilt (`kydon.analytics.consent.v1`).
- Erfasst über die Chrome-DevTools-Netzwerkdomäne mit asynchronen Aufrufstapeln; die Stapel wurden über die Quellkarte den Dateien unter `src/` zugeordnet.
- Alle fremden Anfragen werden abgewiesen (wie im Messlauf). Keine Zugangsdaten, keine Körper, keine Abfrageparameter werden gespeichert.
- **Einschränkung:** Der Sitzungsstub ist kein gültiges Konto. Abrufe, die erst nach erfolgreicher Prüfung der Sitzung stattfinden (der eigentliche Abgleich mit `athlete_*`, `health_*`, `calendar_feeds`, `push_*`), sind deshalb **nicht beobachtet**, sondern nur aus dem Code abgeleitet (Tabelle, Zeilen R05–R13).
- Nicht getestet: echter Flugmodus (Netz aus am Gerät), Abrechnung eingeschaltet (`VITE_BILLING=on`), Trainerrolle.

## 3. Tabelle der Anfragen

Beobachtet heißt: im Protokoll der Reproduktion gesehen. Statisch heißt: aus dem Code abgeleitet, nicht ausgelöst.

| Nr | Endpunkt, Methode | Auslösende Funktion und Kette | Zeitpunkt | Wiederholung | Abhängigkeit | Technisch nötig für die Messung? | Status |
|---|---|---|---|---|---|---|---|
| R01 | `GET /auth/v1/user` (+ CORS-OPTIONS) | `checkAdmin` (`lib/supabase/analyticsAdmin.ts:18`) ← `useIsAdmin` ← `AdminBar` in `AppShell` (`routes/AppShell.tsx`) | beim Einhängen der App-Hülle; bei Anmelde-Ereignissen | je Einhängen 2 Abrufe (beobachtet); kein Wiederholen nach Fehler | Konto-Sitzung im Speicher; **keine Einwilligung** | nein | beobachtet · **nach Fix auf der Prüfseite 0** |
| R02 | `GET /auth/v1/user` | `currentUser` (`lib/supabase/auth.ts:188`) ← `SyncPanel` (`profile/SyncPanel.tsx:47`), `PricingScreen`, `JoinTeamScreen` | beim Öffnen des Profils | je Bildschirm 1–2 Abrufe | Konto-Sitzung | nein | beobachtet |
| R03 | `POST /rest/v1/rpc/push_my_athletes` | `myLinkedAthletes` (`lib/push.ts:281`) ← `CoachPushPanel` (`push/CoachPushPanel.tsx`), eingehängt **ohne Rollenprüfung** in `ProfileScreen.tsx:539` | beim Öffnen des Profils | 1 je Profil-Öffnen | Konto-Sitzung; Push-Schalter nicht nötig | nein (nur Trainer braucht die Liste) | beobachtet · Athleten-Rollenprüfung offen (Betreiber, §5) |
| R04 | `POST /functions/v1/track` (`sendBeacon`, `text/plain`) | `trackEvent` (`lib/analytics.ts:144`) ← `trackSessionStart` und `page_leave` (`features/shared/usePageTracking.ts:20`, `:52`) | Sitzungsstart, Seitenwechsel, Verlassen | keine Wiederholung (Beacon) | **Einwilligung erteilt**; Konto-Token optional | nein (Statistik) | beobachtet nur bei Einwilligung · **auf der Prüfseite 0** |
| R05 | `GET/POST /rest/v1/athlete_documents`, `athlete_series`, `accounts`, `health_entries`, `health_shares`, `shared_checkins` | `syncOnce` (`lib/supabase/sync.ts`) ← `useAutoSync` (`features/shared/useAutoSync.ts`) ← `AppShell` | 2 s nach Start, 12 s nach Änderung, bei Netz zurück, nach 5 min Rückkehr | Auslöser-gesteuert, keine Schleife | Abgleich **an**, Sitzung gültig, Demo aus | nein für die Messung (Zweck: Sicherung) | statisch · **nicht beobachtet** (Stub besteht `getUser` nicht) |
| R06 | `POST /functions/v1/push`; `push_due`, `push_agenda`, `push_training`, `push_subscriptions`, `push_prefs` | `syncPushDue`, `syncPushAgenda`, `syncPushTraining` (`lib/push.ts`) ← `usePushDueSync`, `useTrainingReminders` ← `AppShell` | bei Änderung von Terminen | ereignisgesteuert | Push-Schalter an, Konto | nein | statisch · nicht beobachtet |
| R07 | `calendar_feeds` (select, upsert, update); `calendar-feed` | `refreshCalendarFeed` ← `useCalendarFeedRefresh` ← `AppShell` | bei Planänderung, höchstens 1× je Minute | `wait`-Schleife mit Frist | Abo angelegt, Konto, Netz | nein | statisch · nicht beobachtet |
| R08 | `entitlements` (select); `rpc/my_coach_plan_grant` | `refreshBillingState` (`lib/billing.ts:108`) ← `BillingProvider` (`App.tsx:348`) | beim Start, nur wenn Abrechnung eingeschaltet | 1× je Aufruf des Anbieters | **Abrechnung eingeschaltet** (`VITE_BILLING=on` oder Speicherschalter); im Prüfbau aus | nein | statisch · nicht beobachtet (Prüfbau: `VITE_BILLING=off`) |
| R09 | `rpc/my_coach_status` | `fetchCoachStatus` (`lib/coachStatus.ts:118`) ← `BillingProvider` | zusammen mit R08 | 1× je Aufruf | nur Trainerrolle und Abrechnung an | nein | statisch · nicht beobachtet |
| R10 | `POST /auth/v1/token` (Erneuerung) | Sitzungsaktualisierung des Clients (`autoRefreshToken`, `lib/supabase/client.ts`) | nur kurz vor Ablauf der Sitzung; Zeitgeber alle 30 s | keine Schleife | Konto-Sitzung | nein | statisch · nicht beobachtet · **auf der Prüfseite angehalten** |
| R11 | `POST /auth/v1/signup`, `/token?grant_type=password`, `/recover`, `PUT /auth/v1/user` | `signUp`, `signInWithPassword`, `resetPasswordForEmail`, `updateUser` (`lib/supabase/auth.ts`) | nur auf Nutzeraktion | Bremse nach Fehlversuchen (`supabase/throttle.ts`) | Nutzeraktion | nicht nötig für Messung | statisch |
| R12 | `functions/v1/delete-account`, `create-checkout`, `billing-portal`, `phrase` | `auth.ts:259`, `billing.ts:170,195`, `phrase.ts:32` | nur Nutzeraktion; `phrase` nur mit KI-Einwilligung | keine Schleife | Nutzeraktion, Einwilligung | nein | statisch |
| R13 | `accounts` (DPA, Schlüsselumschlag), `ai_consents`, `sensitive_consents`, `checkin_shares`, `coach_athlete_links`, Teamfunktionen | `dpa.ts`, `healthSync.ts`, `aiConsent.ts`, `sensitiveConsent.ts`, `checkinShare.ts`, `planAssign.ts` | nur Nutzeraktion oder Trainerfunktion | keine | Konto, Einwilligung | nein | statisch |
| R14 | Dritte außerhalb Supabase: `world.openfoodfacts.org`, `geocoding-api.open-meteo.com`, `api.open-meteo.com` (`lib/openFoodFacts.ts`, `lib/openMeteo.ts`) | nur Suche und Wetterabruf auf Nutzeraktion | nur Nutzeraktion | Abbruch bei Nutzerwechsel | keine | nein | statisch · nicht im Messlauf |
| R15 | Service Worker (`lib/pwaUpdate.ts`, `public/push-sw.js`) | Workbox-Vorladen nur vom eigenen Ursprung; Push-Worker | beim Installieren, bei Versionswechsel | keine | — | ja (Offline-Start), aber nur lokal | beobachtet: keine fremden Anfragen (Service Worker in der Reproduktion abgeschaltet, siehe §6) |
| R16 | Schriften | Inter wird vom eigenen Ursprung geladen (`assets/inter-latin-wght-*.woff2`) | Start | — | — | — | beobachtet: keine Google-Font-Anfrage (Prüffall `tests/pixelAblauf.spec.ts`) |

**Telemetrie** ist R04. Sie hängt an der Einwilligung und sendet nichts ohne sie (`consentState()`), auf den Pfaden `/gesundheit`, `/peakweek`, `/freigaben` nie.

**Zu den im Auftrag genannten Stellen:**
- *BillingProvider* und *refreshBillingState*: R08/R09. Im Prüfbau aus, also nicht ausgelöst. Im Messbetrieb durch die Sperre ohnehin gesperrt.
- *fetchCoachStatus*: R09; nur Trainer.
- *useAutoSync*: R05; die Schaltung ist korrekt (aus = keine Anfragen, gemessen). Mit Abgleich an und Konto läuft der Abgleich; das ist der Zweck, nicht die Messung. Die Sperre verhindert ihn auf der Prüfseite.
- *useCalendarFeedRefresh*: R07; nur mit angelegtem Abo.
- *usePushDueSync*: R06; nur mit eingeschaltetem Push.
- *usePageTracking*: R04; nur mit Einwilligung.
- *Sitzungsaktualisierung*: R01/R02 (Abfragen des Kontostatus) und R10 (Erneuerung). Die Erneuerung wird auf der Prüfseite angehalten.
- *Service Worker*: R15, keine externen Anfragen.
- *Telemetrie*: R04.

## 4. Vorher-Nachher

Vorher: Netzwächter der Reproduktion, Anfragen ohne Vorab-Prüfung (OPTIONS). Auf den Seiten `/`, `/profil`, `/profil/pruefmodus` (`netzprotokoll-vorher-nachher.json`):

| Zustand | vorher (ohne OPTIONS) | nachher | davon auf der Prüfseite vorher → nachher |
|---|---|---|---|
| angemeldet, Abgleich aus, Einwilligung verweigert | 9 | 7 | 2 → 0 |
| angemeldet, Abgleich an, Einwilligung verweigert | 9 | 7 | 2 → 0 |
| angemeldet, Abgleich an, Einwilligung erteilt | 13 | 10 | 3 → 0 |

Die Anfragen auf `/` und `/profil` bleiben. Sie entstehen vor dem Messbetrieb (Abschnitt 5).

Offizieller Messlauf nach der Änderung (`scripts/pixel/pixel-messung.sh --simulation --kurz`, Protokoll `netz` im Ergebnis `2026-12-21_105944_simulation`): **Anfragen nach außen 0**, lokal 548, Hosts keine. Vorher: 22 bzw. 42 (Host-Ebene).

**Widerspruch, offen:** In der offiziellen Simulation zählt der Netzwächter für den ganzen Lauf 0 Anfragen, auch auf `/` und `/profil`, während die Reproduktion dort Anfragen zeigt. Mögliche Ursache: der Service Worker. Er ist in der Reproduktion abgeschaltet, im Messlauf im echten Chrome aktiv, und seine Anfragen gehen am Netzwächter vorbei (`context.route` fängt sie nicht). Das ist noch nicht belegt; siehe §6.

## 5. Umsetzung in dieser Runde

- `src/lib/supabase/client.ts`: `lokalerMessbetrieb()` prüft den Pfad `/profil/pruefmodus`. Solange er gilt, gibt `getSupabase()` `null` zurück und `supabaseConfig()` ebenfalls. Damit ist jeder Zugang zum Konto-Dienst und zur Nutzungszählung gesperrt, auch der Abgleich und die Kalenderfunktion. Die Sperre hängt am Pfad, nicht an einem Schalter.
- `src/lib/supabase/client.ts`: `sitzungsaktualisierungAn()` hält die Sitzungserneuerung auf der Prüfseite an und setzt sie danach wieder in Gang.
- `src/routes/AppShell.tsx`: ruft `sitzungsaktualisierungAn` bei jedem Seitenwechsel auf.
- `scripts/pixel/lib/ablauf.mjs`: Netzwächter protokolliert je Anfrage Methode, Host, Pfad und Zeit (Feld `netz.anfragen`, höchstens 300). Keine Abfrage, kein Körper.
- `tests/netz-messbetrieb.spec.ts`: 8 Prüffälle auf dem Phone-Projekt. Vier Zustände über den Sprung aus dem Profil, drei Kaltstarts auf der Prüfseite, eine Gegenprobe auf der Startseite. Gegen den Bau vor der Änderung: 4–5 Fehlschläge; gegen den Bau nach der Änderung: 8 bestanden (zweimal).

Keine neuen Oberflächentexte; `checkLocale` nicht betroffen.

Nicht gesperrt, mit Absicht: Anfragen vor dem Betreten der Prüfseite (Startseite, Profil), Abrechnungs- und Trainerfunktionen außerhalb der Messung.

## 6. Offene Punkte

1. **Widerspruch Simulation (0) gegen Reproduktion (Start-Anfragen).** Prüfen, ob der Service Worker die Anfragen am Netzwächter vorbeiführt: Reproduktion mit `serviceWorkers: 'allow'`, dann Netzwächter-Zählung gegen Chrome-Netzprotokoll vergleichen.
2. **Trainer-Panel für alle Rollen.** `CoachPushPanel` ruft `push_my_athletes` auch für Athleten ab. Rollenprüfung ist eine Produktentscheidung (Betreiber).
3. **Abgleich standardmäßig an.** `syncEnabled()` ist an, solange nichts Gegenteiliges gespeichert ist. Der Auftrag verlangt „nur nach Nutzereinstellung“. Das ist eine Betreiberentscheidung, nicht geändert.
4. **Echter Abgleich nicht beobachtet.** Ein gültiges Testkonto ist nötig (kein Konto in dieser Umgebung). R05–R09 bleiben statisch, bis ein Lauf mit Konto vorliegt.
5. **Flugmodus am Gerät.** Der Messablauf schaltet ihn selbst; das ist eine Betreiberhandlung am Telefon.
6. **Abrechnung eingeschaltet** nicht geprüft (R08/R09).

## 7. Prüfergebnisse

- `npm run lint` (tsc -b): grün.
- `tests/netz-messbetrieb.spec.ts` gegen Prüfbau nach Änderung: 8 bestanden, zweimal.
- Gegen Prüfbau vor Änderung: Fehlschläge (siehe §5).
- Regressionsläufe Phone: `analytics-client`, `analytics`, `autoSync`, `sync`, `push`, `deviceCheck`, `billing`, `auth`, `kalenderErinnerung` zusammen mit dem neuen Prüffall: 128 bestanden, 1 Fehlschlag durch Wettlauf im Prüffall, behoben (Abwarten der Profil-Anfragen vor dem Zählen); zweiter Lauf: 8 von 8.
- `scripts/pixel/pruefung/messpaket.test.mjs`: 16 von 16.
