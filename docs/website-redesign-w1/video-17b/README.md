# KYDON Motion 17B · Auftrag für Claude

Setze die freigegebene Gestaltung aus [index.html](index.html) auf dem Branch `kydon-website-light` in der bestehenden Website unter `landing/` um. Öffne die Referenz lokal im Browser. Die Medien liegen daneben in `media/`. Erhalte lokale Arbeiten sowie die bisherige W1-Umsetzung einschließlich QR-Route, Tests und Barrierefreiheit.

## Verbindliches Design

- Orientiere dich bei 390 und 1440 px an der tatsächlich gerenderten Referenz. Übernimm die helle Sandfarbe, grüne Akzente, Typografie, Abstände und Reihenfolge der elf Abschnitte. Nutze das Signet und die gezeichnete Wortmarke aus `landing/public/brand/17b/` im Kopf und Fuß. Kein zweites Logo und keine Handys im Hero.
- Links „Measure. Benchmark. Develop.“, „Dein Training. Dein Fortschritt.“, Einleitung und beide Aktionen. Rechts echte Videos mit weichem Übergang zum Hintergrund. Mobil stehen die Videos unter dem Text. Die Navigation muss auch per Tastatur und Touch funktionieren.
- Spiele Berglauf, Kraft, Boxsprung und Judo in dieser Reihenfolge ab. Die vier stummen MP4s und JPEG-Startbilder sind enthalten. Verwende pro Motiv das passende Startbild. Alle 5,5 Sekunden sanft überblenden. Keine feststehenden Gelenkpunkte. Behalte Pause, Fortsetzen, manuelle Wahl, Wischen und Fortschrittsanzeige bei. Bei reduzierter Bewegung nur auf Nutzeraktion starten. Außerhalb des Sichtbereichs und in inaktiven Tabs pausieren. Bei gesperrtem Autoplay oder Medienfehlern ein Startbild und bedienbare Steuerelemente zeigen.
- Merch zeigt ausschließlich „KYDON Merch“ und „Coming soon“. Keine Produktbilder, Produktdetails, Shoplinks, Bestellbuttons, Preise oder Countdown. Das gilt auch bei gesetzter VITE_MERCH_URL. Navigation und Footer dürfen zum Abschnitt springen. Bestehende QR-Infrastruktur erhalten.
- Setze Sportauswahl, Kameraabschnitt, Beispielwoche, interaktiven Messvergleich, Trainerfilter, Datenfreigaben, Pakete, FAQ und Abschluss wie gezeigt um. Beispieldaten als solche kennzeichnen. Produktangaben gegen den App-Stand prüfen. Preise bleiben in der App.

## Integration und Abnahme

Nutze bestehende echte App- und Rechtslinks sowie alle acht Sprachen. Die Offline-Dialoge dienen nur der Vorschau. Behalte bestehende Funktionen und zusätzliche fachliche Inhalte bei. Vermeide doppelte Downloads und lade Folgeclips bedarfsgerecht. Nutze die bestehenden lokalen Fonts und die vorhandene Projektstruktur. Die Referenz selbst gehört nicht in den Produktionsbuild.

Prüfe alle W1-Breiten, Browser, Sprachen und den hellen Modus bei dunklem System. Teste insbesondere die Schleife inklusive Judo → Berglauf, Touch, Tastatur, reduzierte Bewegung, Autoplay-Sperre, langsames Netz, fehlerhafte Medien, die Merch-Sperre mit und ohne Shop-URL und die /go/-Route. Führe Build, bestehende Tests, axe und Lighthouse aus. Vergleiche Screenshots aller Bereiche mit der Vorlage, behebe Abweichungen und dokumentiere verbleibende Unterschiede und fehlende Messungen. Committe und pushe die geprüften Änderungen auf den Website-Branch.

## Videoquellen

Gekürzte, stumme Pexels-Aufnahmen mit 1280 × 720 Pixeln. Die Quelllinks sind auch im Footer der Vorschau verfügbar.

- [Berglauf](https://www.pexels.com/video/aerial-footage-of-a-person-running-on-the-mountain-8241449/)
- [Kraft](https://www.pexels.com/video/side-view-of-a-man-doing-barbell-squats-5319759/)
- [Sprung](https://www.pexels.com/video/woman-doing-box-jump-6390165/)
- [Judo](https://www.pexels.com/video/people-doing-judo-6266887/)

Die Inter-Lizenz ist in index.html enthalten.
