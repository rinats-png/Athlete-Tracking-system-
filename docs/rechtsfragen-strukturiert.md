# Rechtsfragen, strukturiert

Stand: 21.12.2026 · Auftrag D08 (Gesamtfreigabe der Entwicklungsrunde) · Branch-Basis `kydon-redesign` (30ded73)

> **Keine Rechtsberatung und keine Rechtsfreigabe.** Dieses Dokument ordnet Fragen, die sich aus dem Repository
> ergeben, und zeigt, wo der Stand im Code und in den Texten liegt. Es beantwortet keine Rechtsfrage. Keine
> Rechtstexte wurden geändert. Antworten stehen aus, bis ein Jurist oder der Betreiber sie gibt.

## Legende

- **Stand im Repo:** was der Code und die Texte heute tun (mit Fundstelle).
- **Offene Frage:** was ein Jurist oder der Betreiber entscheiden muss.
- **Zuständig:** **J** = Jurist (Fachanwalt Datenschutz bzw. Medizinprodukterecht), **B** = Betreiber (Entscheidung
  über Geschäftsmodell, Impressum, Vertragspartner), **T** = technische Umsetzung nach Entscheidung.
- Fundstellen nennen Dateien im Repo. Die Daten selbst (Testgruppen, `/home/user/kydon-daten`) sind nicht gelesen worden.

## 0. Widersprüche, die zuerst zu klären sind

| # | Widerspruch | Fundstellen | Zuständig |
|---|---|---|---|
| W1 | **Mindestalter.** Die Einwilligung in Gesundheitsdaten und KI setzt 16 Jahre voraus (Art. 8 DSGVO). Der Gesundheitsbereich (S5-Tor) und das Trainer-Minderjährigenrecht setzen 18 Jahre. Der Marktstart (D10) sieht 18 Jahre vor. | `src/features/legal/texts.ts` (Zeilen zu «Mindestalter von 16», DE und EN); `src/lib/store/schema.ts` (`HEALTH_MIN_AGE = 18`); `src/domain/minor.ts` (18) | J, B |
| W2 | **Zielmarkt.** Die Produktdokumente nennen DACH als Primärmarkt. D12 legt Deutschland zuerst fest, dann DACH. | `docs/prd.md` (Zeile 49), `docs/kydon-gesamtumfang.md` (Zeile 35) | B |
| W4 | **Konto.** `CLAUDE.md` nennt Konto-Pflicht; `docs/store-weg.md` nennt die App «ohne Konto benutzbar». Das bestimmt Datenschutzangaben und Store-Prüfung. | `CLAUDE.md`, `docs/store-weg.md` | B, J |
| W3 | **Kreatinkinase.** Die Datenschutzerklärung sagt sinngemäß «keine Gesundheitsdaten zu diagnostischen Zwecken». Die Erfassung ist ausgesetzt (`retired: 'art9'`), der Text nennt den CK-Wert aber weiter als Datenkategorie. | `docs/rechtspruefung-art9-mdr.md` §1, §9; `src/features/legal/texts.ts` (Zeilen zu «der CK-Wert») | J |

## 1. Datenschutz für Videos und Gesundheitsdaten

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Sind Videos und Kamerabilder personenbezogen und verarbeitet die App sie nur lokal? | Kamera-, Lauf- und Hantelweg-Auswertung laufen im Gerät. Videos liegen als `blob:`-Adresse im Speicher und werden beim Verlassen freigegeben. Details: `docs/r13/lokale-verarbeitung-pruefung.md`. Text: «Nichts davon wird hochgeladen» (`texts.ts`, Abschnitt Kamera). | Ist die Aussage «keine Bilder und kein Video gespeichert» auch für die Prüfmodus-Rohdaten (Körperpunkte, lokal, bis 1 MB) zutreffend, oder ist das eine Speicherung, die im Text zu nennen ist? | `src/lib/camera/deviceCheckStore.ts`, `src/lib/camera/telemetry.ts` | J, T |
| Welche Werte sind Gesundheitsdaten nach Art. 4 Nr. 15 und ab wann liegt Art. 9 vor? | Liste der Kategorien im Text (Schlaf, Energie, Stress, Muskelkater, Herzfrequenzvariabilität, Ruhepuls, Körperfett, Magen-Darm, Schmerzmarke, CK). | Welche davon sind Gesundheitsdaten? Gilt das schon für Wellness-Verläufe? (Frage 1 in `rechtspruefung-art9-mdr.md` §8) | `src/features/legal/texts.ts` (Zeile zu «Einzelne Angaben können…») | J |
| Ist die Gesundheitsschicht (Einwilligung je Kategorie, lokal statt Server) rechtlich ausreichend? | Gebaut: Einwilligung je Kategorie, Fassung und Zeitpunkt werden gespeichert, Ende-zu-Ende-Verschlüsselung der Server-Ablage (`src/lib/health/crypto.ts`, `src/lib/supabase/healthSync.ts`). | Genügt die Mechanik Art. 7 und Art. 9 Abs. 2 lit. a? Ist eine Ende-zu-Ende-Verschlüsselung mit Phrase eine Maßnahme nach Art. 32, und ist der Phrasenverlust hinreichend aufgeklärt? (Fragen 2 und 6) | `src/features/health/`, `src/lib/store/schema.ts` | J |
| Ist eine DSFA für den Gesundheitsbereich nötig, und muss ein Datenschutzbeauftragter bestellt werden? | `docs/dsfa.md` ist laut Plan «vor S5» anzulegen und nicht vorhanden. | Pflicht und Umfang (Frage 4). | – | J, B |
| Ist die Datenschutzerklärung für die Store-Fassungen vollständig? | Erweiterung um App-Stores, HealthKit/Health Connect, Bluetooth und Store-Abrechnung ist in `docs/native-app.md` (Phase 0) als offen markiert. | Welche Angaben verlangen Apple («App Privacy») und Google («Data safety») konkret? | `src/features/legal/texts.ts`, `docs/native-app.md` | J, T |

## 2. Einwilligungen

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Einwilligung in Gesundheitsdaten | Freiwillig, nicht vorausgewählt, mit Bestätigung des Mindestalters (`SensitiveConsent.tsx`). Fassung und Zeitpunkt werden gespeichert. | Siehe Abschnitt 1, Zeile 3. | `src/features/shared/SensitiveConsent.tsx`, `src/features/auth/AuthScreen.tsx` | J |
| KI-Einwilligung (Coach Copilot) | Eigene Einwilligung mit Mindestalter 16 (`AiConsent.tsx`). | Mindestalter gemäß W1 festlegen. | `src/features/shared/AiConsent.tsx` | J, B |
| Widerruf | Der Zustand `withdrawn` wird gespeichert; die Synchronisation trägt einen Grabstein (`src/domain/health.ts`, `src/lib/health/sync.ts`). Der Text nennt den Widerruf als Nachweisfeld. | Ob Server-Daten nach Widerruf sofort gelöscht werden, ist im Code nicht geprüft. Rechtliche Frist offen (Art. 7 Abs. 3). | `src/lib/health/sync.ts`, `src/features/legal/texts.ts` | J, T |
| Einwilligung der Erziehungsberechtigten | Der Trainer bestätigt sie in der App oder schriftlich (`texts.ts`, Abschnitt Auftragsverarbeitung). | Reicht die Selbstbestätigung des Trainers? KYDON kann sie nicht prüfen. | `src/features/legal/texts.ts`, `src/features/plan/PlanOffersPanel.tsx` | J |

## 3. Kinder und Jugendliche

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Mindestalter für die Nutzung des Kontos | Keine allgemeine Altersangabe in den Nutzungsbedingungen. Bei der Registrierung wird kein Geburtsdatum erfragt (Name, E-Mail, Passwort). Das Geburtsdatum im Profil ist freiwillig und hat keine Untergrenze. | Gilt 18 als Nutzungsvoraussetzung (D10)? Dann fehlen Registrierung und Nutzungsbedingungen. Siehe `docs/markt-altersgrenze.md`. | `src/features/auth/AuthScreen.tsx`, `src/features/profile/ProfileScreen.tsx` | B, J |
| Trainer mit minderjährigen Athleten | Plan-Versand und Freigaben werden für Athleten unter 18 Jahren gesperrt, soweit das Geburtsdatum bekannt ist (`minor.ts`, Entscheidung des Inhabers vom 5.10.2026). Puls-Freigabe ist für Minderjährige technisch ausgeschlossen. | Frage 5 in `rechtspruefung-art9-mdr.md` §8: Was gilt für Trainerkonten, die Minderjährige führen, wenn S5 für den Trainer freigeschaltet ist? Ist eine Sperre ohne Geburtsdatum vertretbar? | `src/domain/minor.ts`, `src/features/plan/` | J, B |
| Store-Altersfreigabe | Apple-Altersfragebogen und IARC-Fragebogen sind offen (`docs/native-app.md`, Abschnitt 2). | Antworten nach Gesundheits- und Trainingsfunktionen. | `docs/native-app.md` | B |

## 4. Modelllizenzen

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Dürfen die Posenmodelle kommerziell in der App laufen? | Geprüft für MediaPipe und MoveNet (Apache-2.0, ausdrücklich). RTMPose, ViTPose+ und LiteHRNet sind ungeklärt oder nicht kommerziell (MPII und COCO-WholeBody). YOLO-Pose (AGPL) und OpenPose sind ausgeschlossen. | Juristische Bewertung, ob ein Gewicht die Bedingungen seiner Trainingsdaten übernimmt (Vorbehalt K2). | `docs/r13/r13-21-modellrechte.md` | J, B |
| Ausgelieferte Modelle in `public/` | MediaPipe und Modelle liegen unter `public/mediapipe` und `public/models` (vom Offline-Cache ausgenommen). Drittlizenzen stehen in `public/third-party-notices.txt`. | Ist die Hinweisdatei vollständig für alle ausgelieferten Dateien (inklusive Lizenztext Apache-2.0)? | `public/third-party-notices.txt` | J, T |
| Prüfsummen für Modelle | `gewichte.json` enthält SHA-256-Werte (`zipSha256`, `onnxSha256`). Die Herkunft dieser Werte ist im Repo nicht belegt (`docs/r13/r13-21-modellrechte.md` §4 nennt die Liste ohne Quellenprüfung). | Nur verifizierte Prüfsummen führen; Herkunft je Eintrag nachweisen. | `tools/motion-validation/altpose/gewichte.json` | T |
| Lizenz Datensätze für Trainingsregeln | Trainingsregeln brauchen Quelle und Prüfstatus (Regel 11 in `CLAUDE.md`). | Ob Quellen der Regeln Lizenzrechte berühren, ist nicht geprüft. | `src/data/library`, `docs/trainingsbibliothek.md` | J |

## 5. Preisangaben

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Preise und Steuerhinweis | Preise liegen in `src/data/pricing.ts`. Ein Hinweis zu Umsatzsteuer, Endpreis und Laufzeit ist im Repo nicht gefunden. | Preisangabenverordnung (Endpreis inkl. USt, Laufzeit, Kündigung) für jeden Zielmarkt prüfen. Nach `docs/store-weg.md` darf ein Abo, das außerhalb der App abgeschlossen wird, in der App nicht beworben werden. | `src/data/pricing.ts`, `src/features/legal/texts.ts` | J, B |
| Store-Preis gilt in Euro? | Store-Preise der Marktanalyse gelten je Storefront (Paket D1, US-Storefront). | Preisbildung je Markt (D06, D12). | `research/kydon-marktanalyse-m1` (Paket D1) | B |
| Abo in der App | Stripe-Abrechnung über `stripe-webhook` und `change-plan` (Doktrin, §19 Regel 5). | In der nativen Fassung Apple-Regel 3.1.1 und Google-Billing prüfen (Abrechnung innerhalb der App). Vgl. `docs/store-weg.md`. | `supabase/functions/`, `docs/store-weg.md` | J, B |

## 6. Impressum und Betreiberangaben

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Betreiberangaben | `OPERATOR` ist leer ausgeliefert. Pflichtfelder: Name, Anschrift, Ort, E-Mail. Die Rechtsseiten benennen die Lücke. | Angaben eintragen (§ 5 DDG für Deutschland, § 5 ECG für Österreich). Ob eine Gesellschaft mit USt-IdNr. gilt, entscheidet der Betreiber. | `src/data/operator.ts`, `tests/legal.spec.ts` | B |
| Impressumspflicht für Store-Fassung | Store-Eintrag verlangt eine feste Adresse und Support-Seite (`docs/native-app.md`). | Welche Angaben beide Stores verlangen. | `docs/native-app.md` | B, T |

## 7. Auftragsverarbeitung

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| AV-Vertrag für Trainerkonten | `dpaDocument` in den Rechtstexten, Seite `/auftragsverarbeitung`, Annahme mit Fassung und Datum (Migration `dpa_acceptance`). Der Text ist laut Plan anwaltlich zu prüfen. | Form und Inhalt nach Art. 28; gemeinsame Verantwortlichkeit bei der Trainer-Athlet-Freigabe (Art. 26, Frage 3). | `src/features/legal/texts.ts`, `supabase/migrations/` | J |
| Unterauftragsverarbeiter | Supabase (Frankfurt, AWS eu-central-1), Stripe (eigener Verantwortlicher für die Zahlung), Anthropic als Auftragsverarbeiter für den Coach Copilot (`texts.ts`, Abschnitt KI). | Drittlandübermittlung: Der Text nennt für den Coach Copilot mögliche Verarbeitung in den USA. Welche Garantie gilt (Art. 44 ff.), und ist das im Einwilligungstext genannt? | `src/features/legal/texts.ts` (Abschnitte Unterauftragsverarbeiter und KI) | J, B |
| Analytik | Eigener Endpunkt `track` (Supabase-Funktion), keine Werbe-SDK (Text: «no third-party analytics»). Einwilligung über `AnalyticsConsent.tsx`. | Ist der Umfang der Zählung ohne Personenbezug? Einwilligungspflicht prüfen. | `src/lib/analytics.ts`, `src/features/shared/AnalyticsConsent.tsx` | J, T |

## 8. MDR-Abgrenzung

| Frage | Stand im Repo | Offene Frage | Datei | Zuständig |
|---|---|---|---|---|
| Medizinprodukt? | Prüfung liegt vor (Entscheidungsvorlage S5). Red-Flag-Triage der Peak Week und REDs-Screening gelten als Medizinprodukt-Software und sind nicht gebaut. | Fragen 7 bis 10 in `docs/rechtspruefung-art9-mdr.md` §8 (Grenze «Darstellung» gegen «Interpretation», Vermarktungsbegriffe «Gesundheitsschicht» und «Elite», Weg bei späterer Triage). | `docs/rechtspruefung-art9-mdr.md` | J |
| Formulierungen in Store und Preisseite | `docs/produktdoktrin.md` §2.2 (was KYDON nicht sagen darf); `docs/store-weg.md`. | Welche Wörter sind in Store-Texten zu vermeiden. | `docs/produktdoktrin.md` | J, B |

## 9. Was dieser Auftrag nicht tut

- Keine Rechtstexte geändert, keine Rechtsfreigabe erfunden.
- Keine Entscheidung über das Mindestalter (W1), den Zielmarkt (W2) oder die CK-Formulierung (W3).
- Keine externen Anfragen an Fachanwälte, Behörden oder Rechteinhaber.

## 10. Bündel für den Betreiber

1. Mindestalter: 16 oder 18 für die Nutzung, für Gesundheitsdaten und für Trainerkonten (W1, Abschnitt 3).
2. Zielmarkt: DE → DACH nach D12 gegen DACH als Primärmarkt in den Produktdokumenten (W2).
3. Juristische Beauftragung: Art. 9, Einwilligung, Drittlandübermittlung, MDR-Fragen 1–10, Impressumsprüfung.
4. Betreiberangaben (`src/data/operator.ts`) für Deutschland oder Österreich.

Verwandte Dokumente: [rechtspruefung-art9-mdr.md](rechtspruefung-art9-mdr.md), [store-weg.md](store-weg.md),
[native-app.md](native-app.md), [markt-altersgrenze.md](markt-altersgrenze.md), [r13/r13-21-modellrechte.md](r13/r13-21-modellrechte.md).
