# R13.21-R – Marktübersicht: kommerzielle SDKs und Alternativen für Posen und Wiederholungszählung

Stand 20.12.2026. Auftrag: [auftrag-r13-20.md](auftrag-r13-20.md), «Ergänzung R13.21», P2. Rechte der frei
verfügbaren Modelle: [r13-21-modellrechte.md](r13-21-modellrechte.md).

**Nur berichtet, nicht bewertet.** Keine Konten, keine Testzugänge, keine Kontaktaufnahme, keine kostenpflichtigen
Abrufe. Preise und Bedingungen stammen von den öffentlichen Seiten der Anbieter (Abruf 20.12.2026); sie sind
Anbieterangaben und nicht nachgeprüft. Ob KYDON ein SDK einsetzt, ist **Betreiberentscheidung** (neue Abhängigkeit,
Datenschutz, Kosten). Genauigkeitszahlen der Anbieter sind **keine** Validierungsbelege im Sinne von
`produktdoktrin.md`; unabhängige Studien wurden für keinen Anbieter gefunden.

## Kurzfassung

- **Web/PWA** nennen nur **KinesteX** (iframe-Einbindung, laut Doku «Internet connection» Voraussetzung) und
  **PoseTracker** (Web-SDK, Punkte auf dem Gerät, Zählung über kostenpflichtige API-Aufrufe). QuickPose, Sency,
  ML Kit und Apple Vision sind **nur nativ** (iOS/Android) und passen nicht zur heutigen PWA.
- **Auf dem Gerät** laut Anbieter: QuickPose («All processing happens on the device»), KinesteX («Camera video is
  processed on the user's device and never leaves it»), Sency («Edge computing»), PoseTracker (Punkte; Zählung
  unklar), ML Kit, Apple Vision. **Offline** ist nur für QuickPose, ML Kit und Apple Vision aus den Quellen
  ableitbar; KinesteX nennt Internet als Voraussetzung; PoseTracker koppelt Zählung an API-Aufrufe.
- **Unterbau:** QuickPose nennt MediaPipe, PoseTracker MoveNet (Standard) bzw. ein eigenes Modell – also dieselben
  Modelle, die KYDON schon nutzt bzw. H misst. Der Mehrwert der SDKs liegt in Übungslogik und Oberfläche, nicht in
  einem anderen Posenmodell.
- **Preise öffentlich:** QuickPose (nach Geräten/Monat, 0–1 000 USD), Sency (nach aktiven Nutzern, ab 99,99 USD),
  PoseTracker (nach API-Aufrufen, 0–800 EUR). KinesteX und Kemtai: nur auf Anfrage.

## 1. Übersicht

| Anbieter / Produkt | Funktionsumfang laut Anbieter | Plattformen | Web/PWA | Verarbeitung / offline | Datenschutz, Telemetrie | Preis (öffentlich) | Lizenz / Bedingungen | Validierung |
|---|---|---|---|---|---|---|---|---|
| **QuickPose SDK** (UK) | «Automated rep counting, real-time form feedback, and exercise detection», Bewegungsumfang, Yoga [Q1] | iOS (SwiftPM), Android (Gradle), React Native [Q1, Q2] | nicht genannt | «All processing happens on the device. No video leaves the app, no network round-trips» [Q1]; Basis MediaPipe [Q1] | Abrechnung nach «monthly active device» → Gerätezählung durch das SDK nötig (Umfang der Übermittlung nicht beschrieben) [Q3]; SDK-Schlüssel an Bundle-ID gebunden [Q5] | Personal 0 USD (10 Geräte/Monat) · Builder 25 · Starter 50 (1 000) · Launch 100 (2 000) · Scale 200 (5 000) · Growth 400 (10 000) · Agency 1 000 USD (100 000) · darüber auf Anfrage; alle Funktionen in allen Stufen [Q3] | AGB: SDK «licensed to the User under the Apache 2.0 license»; britisches Recht; Kündigung durch Anbieter «with or without cause»; «does not offer medical advice» [Q4] | Anbieterzahlen («3M+ Sessions», «500+ Apps»), keine Studie [Q1] |
| QuickPose JointTrack API | Bildanalyse als Dienst | API | – | **Server** (Bilder werden hochgeladen; Antwortzeit 24–72 h) [Q2] | Bild-Upload | 0 USD (100 Bilder) bis 500 USD/Monat (50 000) [Q2] | wie oben | – |
| **KinesteX** | White-Label-Workouts, «Every rep counted», Formrückmeldung, Scores, REST-APIs für Übungsbibliothek und Sitzungen; 19 Sprachen [K1] | iOS, Android, Flutter, React Native (Expo), React, HTML/JS [K1] | **ja**: «plain HTML/JavaScript iframe integration for any web page or PWA» [K2] | «Camera video is processed on the user's device and never leaves it» [K1]; Doku nennt «Internet connection» als Voraussetzung [K2] → **nicht offline** | laut Seite erhält KinesteX nur pseudonymisierte Bewegungsdaten und Trainingsergebnisse (sinngemäß), AV-Vertrag für Partner, HIPAA/GDPR-Seiten [K1] | nicht öffentlich (Demo) [K1, K2] | nicht öffentlich | Anbieter: «97.2% accuracy across its supported exercises» ohne Studie [K1] |
| **Sency Motion SDK** | Bewegungsanalyse, Echtzeit-Rückmeldung, Bewertung; Zählung nicht ausdrücklich genannt [S1, S2] | «mobile camera device and our SDK» [S1]; Plattformliste nicht auf der Seite | nicht genannt | «Edge computing, no videos or photos are stored in the cloud» [S2]; offline unklar | nur Verweis auf Datenschutzerklärung | Testphase bis 100 MAU; 99,99 USD/Monat bis 100 Nutzer; 101–500: 499 USD … 5 001–10 000: 5 500 USD; > 10 000: «up to $0.10 per active user» [S3] | nicht geprüft | Anbieterzahlen (487 Mio. Bewegungen), keine Studie [S1] |
| **PoseTracker** (FR/EU, Preise in EUR) | Punkte (COCO-17, «on-device, no video upload»); Wiederholungen, Winkel, Form-Score über API-Schlüssel [P1, P2] | React Native (Expo), Web, WebView/iframe-API [P1] | **ja** | Punkte auf dem Gerät; Zählung an «tracking API calls» gekoppelt – Ort der Berechnung nicht angegeben [P2] | Website mit optionalem Google Analytics/Ads; Datenumfang der API-Aufrufe nicht beschrieben [P2] | Freemium 0 EUR «Only non-commercial use», 200 Aufrufe/Monat · Developer 50 EUR (1 000) · Business 150–800 EUR · Mehraufrufe 0,01 EUR [P2] | Standardmodell MoveNet; eigenes «PoseTrackerNet» (39 Punkte) «proprietary model, available under the PoseTrackerNet licence» [P1] | nur eigene Geschwindigkeitswerte (Galaxy A13), keine Genauigkeit [P1] |
| **Kemtai** (API und Embeddables) | Übungsspieler mit «live corrective guidance, rep counting, and performance results»; Patienten-/Plan-APIs (Gesundheitsmarkt) [KM1] | Einbettung in Apps/EMR; Browser nicht ausdrücklich [KM1] | unklar | nicht angegeben [KM1] | nur Verweis auf Datenschutzerklärung | nicht öffentlich [KM1] | nicht öffentlich | «field-proven», keine Studie [KM1] |
| **Google ML Kit Pose Detection** (kostenlos) | 33 Punkte; Base und Accurate [M1] | Android, iOS [M1] | nein | auf dem Gerät; Base «~30 fps» Pixel 4, «~45 fps» iPhone X [M1] | **Telemetrie**: Geräteinfo, Paketname/Version, «Per-installation identifiers», Latenz, Bildformat/-auflösung, Fehlercodes; Firebase Remote Config und Installations [M2] | kostenlos | «offered in beta, and is not subject to any SLA or deprecation policy» [M1] | Modellkarte (BlazePose) |
| **Apple Vision** (kostenlos, im Betriebssystem) | 2D: 19 Gelenke (`VNDetectHumanBodyPoseRequest`, ab iOS 14); 3D: 17 Gelenke «relative to the camera» (`VNDetectHumanBodyPose3DRequest`, ab iOS 17) [A1, A2] | iOS, iPadOS, macOS, tvOS, visionOS [A1, A2] | nein | auf dem Gerät (Systemframework) | Apple-Plattformbedingungen | kostenlos | Apple-Entwicklerbedingungen | keine Angaben |
| Qualcomm AI Hub Models (Modellsammlung, kein SDK) | vorexportierte Modelle (u. a. LiteHRNet, MediaPipe-Pose, PoseNet; YOLO-Pose dort AGPL) [QC1] | Android/Snapdragon-Laufzeiten, ONNX/TFLite | ONNX nutzbar | auf dem Gerät | – | kostenlos (Messung auf Geräten nach Anmeldung) | je Modell, s. `r13-21-modellrechte.md` | Geschwindigkeit je Chip, keine Genauigkeit für unseren Zweck |

**Nicht erreicht / nicht geprüft:** VAY (`vay.ai`, Namensauflösung in dieser Sitzung gescheitert – Host müsste in
den Netzwerkeinstellungen freigegeben werden); weitere Namen aus der Suche (Endkunden-Apps wie RepVision, Reptivity)
sind keine SDKs und wurden nicht aufgenommen.

## 2. Was das für KYDON heißt (Sachstand, keine Kaufempfehlung)

- **PWA-Tauglichkeit** ist der Engpass: Nur KinesteX (iframe zu einem Fremdangebot, online) und PoseTracker (Web-SDK,
  Zählung über Fremd-API) bedienen das Web. Beides widerspräche ohne Weiteres §19 Regel 3 «Messen funktioniert ohne
  Netz» und brächte einen Auftragsverarbeiter in den Datenfluss (Betreiber-/Datenschutzentscheidung).
- **Gleicher Unterbau:** QuickPose (MediaPipe) und PoseTracker (MoveNet) bauen auf Modellen auf, die KYDON bzw. H
  bereits frei nutzen und messen. Ein SDK ersetzt eigene Zähllogik, nicht die Posenerkennung.
- **Validierungsbelege fehlen** bei allen Anbietern; die genannten Quoten (z. B. 97,2 %) sind nicht nachvollziehbar
  definiert. Für eine Entscheidung wären dieselben Prüfsätze wie in R13.20-V nötig – das setzt einen Testzugang
  voraus (nicht angelegt).
- **Kostenlose native Alternativen** (ML Kit, Apple Vision) kämen nur bei einer nativen App in Betracht; ML Kit
  überträgt Diagnosedaten an Google und ist Beta.

## 3. Quellen (alle abgerufen 20.12.2026)

| K | Quelle |
|---|---|
| Q1 | `https://quickpose.ai/` |
| Q2 | `https://quickpose.ai/pricing` (JointTrack API) |
| Q3 | `https://quickpose.ai/sdk-pricing` |
| Q4 | `https://quickpose.ai/terms-and-conditions/` |
| Q5 | `https://github.com/quickpose/quickpose-ios-sdk` (über Websuche: «free SDK key … usage limits may apply», Schlüssel an Bundle-ID gebunden) |
| K1 | `https://www.kinestex.com/` |
| K2 | `https://www.kinestex.com/docs` (Preisseite `/pricing`: 404) |
| S1 | `https://www.sency.ai/` |
| S2 | `https://www.sency.ai/motion-sdk` |
| S3 | `https://www.sency.ai/pricing` |
| P1 | `https://www.posetracker.com/` |
| P2 | `https://www.posetracker.com/pricing` |
| KM1 | `https://kemtai.com/kemtai-api-and-embeddables/` |
| M1 | `https://developers.google.com/ml-kit/vision/pose-detection` |
| M2 | `https://developers.google.com/ml-kit/android-data-disclosure` |
| A1, A2 | `https://developer.apple.com/tutorials/data/documentation/vision/vndetecthumanbodyposerequest.json`, `…/vndetecthumanbodypose3drequest.json`, Gelenklisten `…/vnhumanbodyposeobservation/jointname.json`, `…/vnhumanbodypose3dobservation/jointname.json` |
| QC1 | `https://huggingface.co/api/models?author=qualcomm&search=pose`; `https://huggingface.co/qualcomm/LiteHRNet` |

Zusammenfassungen der Anbieterseiten wurden mit einem Abrufwerkzeug erstellt, das Seiten in Text umwandelt; wörtliche
Zitate sind in Anführungszeichen, alles andere ist sinngemäß wiedergegeben.
