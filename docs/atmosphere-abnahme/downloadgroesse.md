# Downloadgröße und erster PWA-Aufruf

## Wiederholung für `0f08202`

Dasselbe Messskript prüfte den aktualisierten Build `index-1Lgr-tp4.js`. Chromium startete erneut mit leerem Cache, Deutsch und Gzip. Der Build enthielt die synthetischen Testschalter der Browserverifikation.

| Erstaufruf | Übertragene Body-Bytes |
| --- | ---: |
| Sichtbare Anmeldung ohne Offline-Vorabdownload | 479.381 |
| Sichtbares Heute mit vorbereiteter synthetischer Sitzung | 761.223 |
| Anmeldung mit vollständig installiertem Offline-Cache | 3.926.708 |

Das Vorab-Manifest umfasst 423 Einträge für 417 eindeutige URLs. Der Login benötigte 4.729 Byte mehr als die Ausgangsmessung. Die Messung belegt übertragene Datenmengen. Der Abgleich mit realer Mobilfunkbandbreite sowie ein Budget für Lade- und Cachezeiten bleiben unter [R36](offene-arbeit.md) offen. Die Archive unten gehören weiterhin zum gesicherten Ausgangsstand.

## Ausgangsmessung und Archivgrößen

Stand `9bc198d`, produktionsartig gebündelte lokale Entwicklungsfassung `index-BJYXrvd8.js`. Die Zahlen unten verwenden dezimale MB und kB. Messwerte sind Body-Bytes ohne HTTP-Header und TLS, da ein anderer Host, eine andere Kompression oder ein abweichender Cache andere Übertragungsgrößen ergeben können.

| Was | Bytes | Größe | Einordnung |
| --- | ---: | ---: | --- |
| Vollständiges Abnahme-ZIP | 99.929.980 | 99,93 MB | Gebündelte PWA, Startskript, Git-Bundle, Berichte, Galerie und Prüfnachweise |
| Separates PWA-ZIP | 49.244.714 | 49,24 MB | Archiv des vollständigen statischen Builds und lokaler Starter. Enthält auch optionale Modelle und Medien. |
| Git-Bundle | 1.037.912 | 1,04 MB | Inkrementelle Quellsicherung gegen die Produktbasis, kein Browserdownload |
| Kaltstart bis sichtbare Anmeldung | 474.652 übertragen | 475 kB | Neun Antworten, leerer Chromium-Browserkontext, Deutsch und Service Worker für diese separate Messung blockiert |
| Kaltstart bis Heute mit lokal vorbereiteter synthetischer Demo-Sitzung | 755.708 übertragen | 756 kB | 19 Antworten, separater leerer Cache, Worker blockiert. Anmeldung beim Server ist darin nicht enthalten. |
| Kaltstart inklusive abgeschlossenem Offline-Cache | 3.911.747 übertragen | 3,91 MB | Anmeldung mit frisch aktiviertem Service Worker. Enthält den Erstaufruf. |
| Manifest des Offline-Vorab-Caches | 10.899.912 unkomprimiert | 10,90 MB | 420 Manifestpositionen, 414 unterschiedliche URL-Namen. Gzip-Summe je Manifestposition separat 3.902.767 Byte. |
| JS-Einstieg allein | 382.900 übertragen | 383 kB | Unkomprimiert 1.274.513 Byte. Zusätzliche Assets und CSS sind in den sichtbaren Startmessungen berücksichtigt. |

Beim normalen Erstaufruf beginnt die Service-Worker-Registrierung bereits parallel zur React-Oberfläche. Die Messung bis zur Anmeldung isoliert deshalb den sichtbaren Start ohne Offline-Vorabdownload. Die kombinierte Messung zeigt den tatsächlich beobachteten ersten Aufruf mit vollständigem Offline-Cache. Die beiden Werte werden nicht addiert. Weitere Sprachen, andere Ansichten oder eine andere Locale können die Startlast verändern. Modelle/WASM, Sprachansagen und archivierte Testbilder sind im bestehenden [Vite-/Workbox-Build](../../vite.config.ts) vom Vorab-Cache ausgenommen. Sie werden bei dem jeweiligen Bedarf separat angefragt.

## Reproduzieren

Der lokale Messserver bindet auf Loopback. Er verwendet Gzip für JS, CSS, HTML, JSON, Manifest und SVG und liefert Medien/Schriften in ihrer vorhandenen Kodierung. Chromium lief mit 390 × 844 Pixeln, DPR 2, Deutsch und drei getrennten Browserprofilen. Der Server summiert die gelieferten Antworten und simuliert keine Bitrate. Externe Verbindungen sind per Content Security Policy unterbunden. Hardware- und Netzanlaufzeit wurden nicht gemessen.

```bash
npm ci
VITE_DEMO_MODE=true VITE_TRAINING_PLAN=preview npm run build
node docs/atmosphere-abnahme/downloadmessung.cjs dist
```

Der archivierte Prüfbuild hat zusätzlich einen synthetischen Kontokontext und Feature-Flags für bestehende lokale Prüfungen. Exakte Entrypoint-Größe und Hash gelten für diesen Build. Builds mit anderen Flags oder Werkzeugversionen können andere Asset-Hashes haben. [Messskript](downloadmessung.cjs) · [Rohmesswerte und Hash](downloadmessung.json)

| Historisches Archiv | SHA-256 |
| --- | --- |
| Abnahme-ZIP | `c37bc7aee12dcc0ef90c8e3f287ac3887ce3c0a0dcc3c38790e42c57aa8fd124` |
| PWA-ZIP | `aea1e822dfb817901759b2ae149b2991146e71c9dfb6d1d39ec2e05efcabcb37` |
| Git-Bundle des App-Stands | `e02617bf13353bbc8701fa48a4d71beae9c9fc998debace63fb395f7c7ffdc5a` |
