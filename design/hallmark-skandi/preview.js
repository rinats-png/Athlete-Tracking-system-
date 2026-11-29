/* Isolierte Designvorschau. Keine App-Daten, keine API, kein Tracking, kein Service Worker. */
'use strict';

const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  training: '<path d="m6.5 6.5 11 11M4 9l5-5M15 20l5-5M2 6l4-4M18 22l4-4"/>',
  test: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-4"/>',
  chart: '<path d="M3 3v18h18M7 14l4-4 4 2 5-7"/>',
  motion: '<circle cx="13" cy="4" r="2"/><path d="m7 9 4-2 4 4 5 1M11 7l-2 7 5 3-1 5M9 14l-4 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2"/>',
  fuel: '<path d="M12 3c0 5-5 6-5 11a5 5 0 0 0 10 0c0-3-2-5-2-5s-1 3-3 3c1-3 1-6 0-9Z"/>',
  book: '<path d="M4 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1ZM3 18a3 3 0 0 1 3-3h13M7 7h8M7 10h5"/>',
  heart: '<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/><path d="M3 12h5l2-3 3 6 2-3h6"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M21 21v-3a6 6 0 0 0-4-5"/>',
  library: '<path d="M4 3v18M8 3v18M12 3v18m4-18 4 18"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 2 2 3-1 1-3 3-1 2-3-2-2 1-3-2-3-3 1-2-2Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  play: '<path d="m8 4 12 8-12 8Z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrow: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  export: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/>',
  camera: '<path d="M4 6h4l2-3h4l2 3h4v15H4Z"/><circle cx="12" cy="13" r="4"/>',
  run: '<circle cx="15" cy="4" r="2"/><path d="m7 10 4-3 4 4 5 1M11 7l-1 7 5 2-1 5M10 14l-6 5"/>',
};
const icon = (name, size = 20) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.info}</svg>`;
const hydrateIcons = (root = document) => root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
const demo = { screen: 'heute', state: 'full', theme: 'light', day: 29, motion: 'lauf', testFilter: 'Alle', libraryFilter: 'Übungen', timer: 0, timerStarted: 0, interval: null };
const screens = {
  heute: ['Heute', 'Ein klarer Blick auf deinen nächsten Schritt.'],
  training: ['Training', 'Dein Plan. Die nächste Einheit. Alles an einem Ort.'],
  testen: ['Testen', 'Wiederholbar messen, statt nur einen Wert sammeln.'],
  leistung: ['Leistung', 'Deine Entwicklung, mit ihrer Aussagekraft.'],
  bewegung: ['Bewegung', 'Bewegungen sichtbar machen. Grenzen sichtbar lassen.'],
  kalender: ['Deine Woche', 'Plan und Alltag nebeneinander.'],
  fuel: ['Fuel', 'Verpflegung im Kontext deiner Einheiten.'],
  tagebuch: ['Tagebuch', 'Festhalten, was deine Messwerte allein nicht erzählen.'],
  gesundheit: ['Gesundheit', 'Persönliche Angaben bleiben unter deiner Kontrolle.'],
  trainer: ['Trainer', 'Eine gemeinsame Sicht, mit getrennten Zugriffsrechten.'],
  bibliothek: ['Bibliothek', 'Übungen, Pläne und ihre Grundlagen.'],
  mehr: ['Mehr', 'Dein Profil und alle weiteren Bereiche.'],
  workout: ['Deine Einheit', 'Konzentriert trainieren. Den Rest ausblenden.'],
};
const initialToday = document.getElementById('screen').innerHTML;
const row = (title, sub, route, name = 'chevron', label) => `<a href="#${route}" class="action-row"><div><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div>${label ? `<span class="numeric">${label}</span>` : icon(name)}</a>`;
const dialogRow = (title, sub, id, label) => `<button type="button" class="action-row" data-dialog="${id}"><span class="row-copy"><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</span>${label ? `<span class="numeric">${label}</span>` : icon('chevron')}</button>`;
const note = text => `<p class="evidence-note">${icon('info')}${text}</p>`;
const heading = name => `<div class="screen-heading"><div><h1>${screens[name][0]}</h1><p>${screens[name][1]}</p></div>${name === 'kalender' ? '<span class="quiet-date">23. bis 29. November 2026</span>' : ''}</div>`;
const sampleChart = (large = false) => `<svg class="history-chart${large ? ' chart-large' : ''}" viewBox="0 0 550 205" role="img" aria-label="Beispielmessungen: 12. November 35,2 Zentimeter, 19. November 36,1 Zentimeter, 26. November 36,8 Zentimeter. Ausschnitt der Achse von 32 bis 40 Zentimeter."><g class="chart-grid"><line x1="42" y1="20" x2="525" y2="20"/><line x1="42" y1="100" x2="525" y2="100"/><line x1="42" y1="180" x2="525" y2="180"/></g><g class="chart-axis"><text x="0" y="25">40</text><text x="0" y="105">36</text><text x="0" y="185">32</text></g><polyline class="chart-line" points="52,116 282,98 515,84"/><circle class="chart-point" cx="52" cy="116" r="5"/><circle class="chart-point" cx="282" cy="98" r="5"/><circle class="chart-point" cx="515" cy="84" r="5"/></svg><div class="chart-labels"><span>12. Nov.</span><span>19. Nov.</span><span>26. Nov.</span></div>`;

function trainingScreen() {
  return `<div class="split-content"><article class="session-surface scope-dark"><div class="session-top"><span class="plain-label">Beispielplan</span>${icon('training')}</div><h2>Kraft &amp;<br>Beweglichkeit</h2><p>Einheit A aus deinem Trainingsblock.</p><dl class="session-meta"><div><dt>Dauer</dt><dd>45 <small>min</small></dd></div><div><dt>Übungen</dt><dd>4</dd></div><div><dt>Woche</dt><dd>2 <small>von 4</small></dd></div></dl><button type="button" class="button primary" data-route="workout">Trainingsansicht öffnen</button></article><section><div class="section-head"><h2>In dieser Einheit</h2><button type="button" class="icon-button" data-dialog="trainingsregel" aria-label="Planherkunft anzeigen">${icon('info')}</button></div><div class="action-list">${dialogRow('Kniebeuge','Beispielvorgabe, nicht dein Trainingsplan','uebung','3 × 8')}${dialogRow('Klimmzug','Ausführung und Variante im Plan','uebung','3 × 6')}${dialogRow('Liegestütz','Beispiel für Satzdarstellung','uebung','3 × 10')}${dialogRow('Mobilität','Selbst gewählte Bewegungen','uebung','5 min')}</div><p class="notice warning">Planvorschau. Keine individuell geprüfte Trainingsvorgabe.</p><a class="text-link" href="#kalender">Im Kalender ansehen</a></section></div><section class="next-section"><h2>Deine Wege ins Training</h2><div class="action-list">${row('Eigene Einheit','Dein Inhalt, im bekannten Trainingsablauf.','workout')}${row('Einen Plan wählen','Vorlagen mit Quelle und Prüfstatus.','bibliothek')}${row('Deine Woche ordnen','Einheiten und freie Tage zusammen betrachten.','kalender')}</div></section>`;
}
const tests = [
  { name: 'Countermovement Jump', category: 'Kraft', description: 'Sprunghöhe bei standardisiertem Ablauf', meta: 'Sprung', icon: 'motion', dialog: 'test-cmj' },
  { name: 'Cooper-Test', category: 'Ausdauer', description: 'Zurückgelegte Strecke in zwölf Minuten', meta: 'Laufen', icon: 'run', dialog: 'test-cooper' },
  { name: 'Handkraft', category: 'Kraft', description: 'Messung mit geeignetem Dynamometer', meta: 'Dynamometer', icon: 'training', dialog: 'test-hand' },
  { name: 'Reaktionszeit', category: 'Reaktion', description: 'Ergebnisse nur innerhalb gleicher Gerätebasis vergleichen', meta: 'Bildschirm', icon: 'clock', dialog: 'test-reaction' },
];
function testScreen() {
  return `<div class="toolbar"><label class="search-field">${icon('search')}<input type="search" id="catalog-search" name="test-search" autocomplete="off" placeholder="Test suchen" aria-label="Tests durchsuchen"></label><div class="tabs" aria-label="Testkategorien">${['Alle','Kraft','Ausdauer','Reaktion'].map(t => `<button type="button" class="tab" data-test-filter="${t}" aria-pressed="${demo.testFilter === t}">${t}</button>`).join('')}</div></div><div class="catalog-grid" id="test-catalog">${tests.map(t => `<button type="button" class="catalog-item" data-dialog="${t.dialog}" data-category="${t.category}" data-name="${t.name.toLowerCase()}">${icon(t.icon)}<h3>${t.name}</h3><p>${t.description}</p><span class="test-foot"><span>${t.meta}</span><span>Ablauf ansehen</span></span></button>`).join('')}</div><p id="no-test-results" class="notice" hidden>Kein Test passt zur Auswahl. Ändere den Suchbegriff oder wähle „Alle“.</p><div class="next-section"><div class="section-head"><h2>Passend zu deinem Ziel</h2><button type="button" class="text-button" data-dialog="testbatterie">Testbatterien ansehen</button></div><div class="action-list">${row('Laufanalyse','Kameraauswertung mit sichtbaren Messgrenzen.','bewegung')}${row('HRV-Messung','Messbedingungen und Signalqualität festhalten.','gesundheit')}</div>${note('Ein Messwert ist nicht automatisch eine Norm. Fehlende Referenzdaten bleiben als Lücke erkennbar.')}</div>`;
}
function performanceScreen() {
  return `<div class="toolbar"><div class="tabs" aria-label="Leistungsbereich"><button type="button" class="tab" aria-pressed="true" data-dialog="messreihe">Messreihe</button><button type="button" class="tab" aria-pressed="false" data-dialog="bericht">Bericht</button><button type="button" class="tab" aria-pressed="false" data-dialog="quellen">Grundlagen</button></div><button type="button" class="button" data-dialog="export">Bericht ansehen</button></div><div class="split-content"><article class="paper"><div class="section-head"><h2>Countermovement Jump</h2><span class="plain-label">cm</span></div><div class="metric-large">36,8 <small>cm</small></div><p class="measurement-caption">Letzter Beispielwert am 26. November</p>${sampleChart(true)}<p class="notice">Beispielwerte. Achsenausschnitt 32 bis 40 cm.</p></article><aside><h2>Was dieser Verlauf aussagt</h2><dl class="data-list"><div><dt>Messungen</dt><dd class="numeric">3</dd></div><div><dt>Vergleichszeitraum</dt><dd>12. bis 26. Nov.</dd></div><div><dt>Messfehler</dt><dd>Nicht hinterlegt</dd></div><div><dt>Bewertung</dt><dd>Offen</dd></div></dl><p class="notice warning">Keine Aussage „besser“ oder „schlechter“, solange der Messfehler nicht berücksichtigt werden kann.</p><button type="button" class="text-button" data-dialog="messfehler">Einordnung verstehen</button></aside></div><section class="next-section"><div class="section-head"><h2>Die Messungen dahinter</h2><a href="#testen" class="text-link">Neue Messung</a></div><table class="data-table"><thead><tr><th scope="col">Datum</th><th scope="col">Verfahren</th><th scope="col">Wert</th></tr></thead><tbody><tr><td>26.11.2026</td><td>Gleiches Beispielgerät</td><td class="numeric">36,8 cm</td></tr><tr><td>19.11.2026</td><td>Gleiches Beispielgerät</td><td class="numeric">36,1 cm</td></tr><tr><td>12.11.2026</td><td>Gleiches Beispielgerät</td><td class="numeric">35,2 cm</td></tr></tbody></table></section>`;
}
function poseDiagram() {
  return `<figure class="motion-stage scope-dark"><svg viewBox="0 0 420 320" role="img" aria-label="Schematische Gelenkpunkte eines Läufers. Kein Kameraergebnis und keine gemessenen Winkel."><line class="pose-ground" x1="30" y1="288" x2="390" y2="288"/><g class="pose-line"><circle cx="230" cy="49" r="17"/><path d="M222 70 209 113 194 162 164 206 120 246 91 283M194 162l55 39 51 64 39 17M209 113l-44 21-34-24M209 113l40 29 39-15"/></g><g class="pose-point"><circle cx="222" cy="70" r="4"/><circle cx="209" cy="113" r="5"/><circle cx="194" cy="162" r="5"/><circle cx="164" cy="206" r="5"/><circle cx="120" cy="246" r="5"/><circle cx="91" cy="283" r="4"/><circle cx="249" cy="201" r="5"/><circle cx="300" cy="265" r="5"/><circle cx="339" cy="282" r="4"/><circle cx="165" cy="134" r="5"/><circle cx="131" cy="110" r="4"/><circle cx="249" cy="142" r="5"/><circle cx="288" cy="127" r="4"/></g><g class="pose-arc"><path d="M186 185q30 2 42 14M284 245q-9 20 9 29"/><path d="M204 160h86M312 265h55M198 113H86"/></g><g class="pose-annotation"><text x="294" y="165">Hüfte</text><text x="329" y="253">Knie</text><text x="35" y="108">Schulter</text></g></svg><figcaption>Darstellungsschema. Keine Videoanalyse oder Messung.</figcaption></figure>`;
}
function motionScreen() {
  return `<div class="toolbar"><div class="tabs" aria-label="Bewegungsanalyse">${[['lauf','Laufen'],['reps','Wiederholungen'],['hantel','Hantelweg']].map(([k,t]) => `<button type="button" class="tab" data-motion="${k}" aria-pressed="${demo.motion === k}">${t}</button>`).join('')}</div><span class="status-label warning">Nicht validiert</span></div><div class="split-content">${poseDiagram()}<section><h2>${demo.motion === 'lauf' ? 'Bewegung nachvollziehen' : demo.motion === 'reps' ? 'Eine Wiederholung erkennen' : 'Den Hantelweg prüfen'}</h2><p class="notice">${demo.motion === 'lauf' ? 'Gelenkpunkte, Zeitverlauf und Sichtbarkeit bilden die Grundlage der Auswertung.' : demo.motion === 'reps' ? 'Übung und Kameraperspektive bestimmen, welche Bewegung gezählt werden kann.' : 'Skalierung, Bildrate und Scheibenerkennung beeinflussen jede Geschwindigkeitsangabe.'}</p><dl class="data-list"><div><dt>Aufnahme</dt><dd>Nicht geladen</dd></div><div><dt>Ausgewertete Bilder</dt><dd class="numeric">—</dd></div><div><dt>${demo.motion === 'reps' ? 'Wiederholungen' : 'Messqualität'}</dt><dd>Nicht bestimmbar</dd></div><div><dt>Prüfstatus</dt><dd>Fachlich offen</dd></div></dl><p class="notice warning">Keine medizinische Beurteilung. Ergebnisse brauchen eine Prüfung an echten Referenzaufnahmen.</p><button type="button" class="button primary" data-dialog="video">Video auswählen</button><button type="button" class="text-button" data-dialog="kamera">Hinweise zur Aufnahme</button></section></div><section class="next-section"><h2>Nachvollziehbar statt scheinbar genau</h2><div class="action-list">${dialogRow('Bildrate und Auswertung','Aufnahmebildrate und tatsächlich ausgewertete Bilder getrennt zeigen.','videoqualitaet')}${dialogRow('Grenzen der Messung','Verdeckte Gelenke, Kamerawinkel und fehlende Skalierung kenntlich machen.','motiongrenzen')}${row('Gespeicherte Auswertungen','Zusammenfassungen mit Kennzahlen, Fassung und Prüfstatus.','tagebuch')}</div></section>`;
}
function calendarScreen() {
  const days = ['Mo','Di','Mi','Do','Fr','Sa','So'];
  return `<div class="calendar-week" aria-label="Beispielwoche">${days.map((d,i) => `<button type="button" class="day-cell" data-day="${23+i}" aria-pressed="${demo.day === 23+i}"><span>${d}</span><strong>${23+i}</strong></button>`).join('')}</div><div class="section-head"><h2 id="selected-day">${days[demo.day-23]}, ${demo.day}. November</h2><button type="button" class="button" data-dialog="kalendereintrag">Einheit planen</button></div><div class="schedule-list"><div class="schedule-row"><span class="schedule-time">09:00</span><div><h3>${demo.day % 2 ? 'Kraft & Beweglichkeit' : 'Laufen, ruhige Einheit'}</h3><p>Beispielplanung, nicht mit einem Kalender verbunden.</p></div><button type="button" class="icon-button" data-route="training" aria-label="Geplante Einheit ansehen">${icon('chevron')}</button></div><div class="schedule-row"><span class="schedule-time">18:00</span><div><h3>Tagebuch ergänzen</h3><p>Die Einheit und dein Empfinden nebeneinander.</p></div><button type="button" class="icon-button" data-route="tagebuch" aria-label="Tagebuch öffnen">${icon('chevron')}</button></div></div><section class="next-section"><h2>Plan und Kalender</h2><div class="action-list">${dialogRow('Kalenderexport','Bestehende Kalenderfunktion, ohne Export in dieser Vorschau.','kalenderexport')}${dialogRow('Erinnerungen','Nur nach Freigabe und mit sichtbaren Einstellungen.','erinnerungen')}${row('Training anpassen','Dein Plan bleibt der Ausgangspunkt.','training')}</div></section>`;
}
function fuelScreen() {
  return `<div class="split-content"><article class="paper"><h2>Deine heutige Verpflegung</h2><div class="metric-large">— <small>kcal</small></div><p class="measurement-caption">Noch keine persönliche Datengrundlage im Entwurf.</p><dl class="data-list"><div><dt>Energie</dt><dd>Nicht berechnet</dd></div><div><dt>Kohlenhydrate</dt><dd>Nicht berechnet</dd></div><div><dt>Flüssigkeit</dt><dd>Nicht erfasst</dd></div></dl><button type="button" class="text-button" data-dialog="fuelgrundlage">Berechnungsgrundlagen ansehen</button></article><section><h2>Rund um die Einheit</h2><div class="action-list">${dialogRow('Vorher','Angaben zur geplanten Belastung berücksichtigen.','fuelgrundlage')}${dialogRow('Währenddessen','Dauer und Intensität statt pauschaler Vorgaben.','fuelgrundlage')}${dialogRow('Danach','Einträge im Kontext der restlichen Woche.','fuelgrundlage')}</div><p class="notice">Ohne persönliche Angaben werden keine Bedarfszahlen erfunden.</p><button type="button" class="button primary" data-dialog="lebensmittel">Lebensmittel ansehen</button></section></div><section class="next-section"><h2>Erfassen und einordnen</h2><div class="action-list">${dialogRow('Lebensmittelsuche','Herkunft und Datenqualität sichtbar halten.','lebensmittel')}${dialogRow('Barcode-Eingabe','Produktdaten prüfen, bevor sie übernommen werden.','barcode')}${row('Tagebuch','Ernährung und Training gemeinsam betrachten.','tagebuch')}</div></section>`;
}
function diaryScreen() {
  return `<div class="section-head"><h2>November</h2><button type="button" class="button primary" data-dialog="tagebucheintrag">Eintrag ergänzen</button></div><div class="action-list">${dialogRow('Kraft & Beweglichkeit','29. November, Beispiel für einen Trainingseintrag.','tagebucheintrag','45 min')}${dialogRow('Lockerer Lauf','27. November, Belastung noch nicht angegeben.','tagebucheintrag','30 min')}${dialogRow('Countermovement Jump','26. November, Beispielmessung ohne bewertete Veränderung.','messreihe','36,8 cm')}</div><section class="next-section"><div class="split-content"><div><h2>Was Zahlen nicht erzählen</h2><p class="notice">Belastung, Befinden und Notizen ergänzen den Verlauf. Einträge bleiben von automatischen Aussagen unterscheidbar.</p><button type="button" class="text-button" data-dialog="checkin">Selbsteinschätzung öffnen</button></div><div><h2>Dein Datenbestand</h2><div class="action-list">${dialogRow('Daten importieren','CSV, FIT und GPX gehören in den bestehenden Importweg.','import')}${dialogRow('Daten exportieren','Kontrolliert und mit sichtbarem Umfang.','export')}${dialogRow('Abgleich','Lokale und synchronisierte Zustände unterscheiden.','sync')}</div></div></div></section>`;
}
function healthScreen() {
  return `<div class="split-content"><article class="paper"><div class="section-head"><h2>HRV</h2><button type="button" class="icon-button" data-dialog="hrv" aria-label="HRV-Messbedingungen">${icon('info')}</button></div><div class="metric-large">— <small>ms</small></div><p class="measurement-caption">Keine Messung im Entwurf</p><dl class="data-list"><div><dt>Messgröße</dt><dd>RMSSD</dd></div><div><dt>Signalqualität</dt><dd>Nicht erfasst</dd></div><div><dt>Messbedingungen</dt><dd>Nicht erfasst</dd></div></dl><button type="button" class="text-button" data-dialog="hrv">Messablauf ansehen</button></article><section><h2>Privat bleibt nachvollziehbar</h2><p class="notice">Gesundheitsnahe Angaben brauchen klare Einwilligung, nachvollziehbare Freigaben und einen geschützten Datenweg.</p><div class="action-list">${dialogRow('Befinden erfassen','Freiwillige Selbsteinschätzung.','checkin')}${dialogRow('Freigaben prüfen','Wer darf welche Angaben sehen?','freigaben')}${dialogRow('Datenschutz','Bestehende Rechtstexte unverändert übernehmen.','recht')}</div></section></div><p class="health-note">Diese Ansicht stellt keine Diagnose und keine Behandlungs- oder Verletzungsrisikoprognose dar. Gesundheitsdaten und persönliche HRV-Werte werden im Entwurf nicht verarbeitet.</p>`;
}
function coachScreen() {
  return `<div class="toolbar"><label class="search-field">${icon('search')}<input type="search" name="athlete-search" id="athlete-search" autocomplete="off" placeholder="Beispielprofil suchen" aria-label="Beispielprofile suchen"></label><button type="button" class="button primary" data-dialog="testtag">Testtag vorbereiten</button></div><table class="data-table" id="athlete-table"><thead><tr><th scope="col">Profil</th><th scope="col">Datenlage</th><th scope="col">Ansehen</th></tr></thead><tbody><tr data-athlete="beispiel a"><td><strong>Beispiel A</strong><br><span class="plain-label">Synthetisches Profil</span></td><td>Messfehler fehlt</td><td><button type="button" class="icon-button" data-route="leistung" aria-label="Beispiel A ansehen">${icon('chevron')}</button></td></tr><tr data-athlete="beispiel b"><td><strong>Beispiel B</strong><br><span class="plain-label">Synthetisches Profil</span></td><td>Noch keine Messung</td><td><button type="button" class="icon-button" data-dialog="profil" aria-label="Beispiel B ansehen">${icon('chevron')}</button></td></tr><tr data-athlete="beispiel c"><td><strong>Beispiel C</strong><br><span class="plain-label">Synthetisches Profil</span></td><td>Gerätebasis prüfen</td><td><button type="button" class="icon-button" data-dialog="geraete" aria-label="Beispiel C ansehen">${icon('chevron')}</button></td></tr></tbody></table><section class="next-section"><h2>Mit deiner Gruppe arbeiten</h2><div class="action-list">${dialogRow('Testtag und Kiosk','Messabläufe für mehrere Athleten vorbereiten.','testtag')}${dialogRow('Gruppe vergleichen','Nur passende Messbedingungen miteinander vergleichen.','gruppenvergleich')}${dialogRow('Nachweise und Berichte','Messung, Einordnung und Quelle trennen.','bericht')}${dialogRow('Team und Freigaben','Rollen und Zugriff serverseitig absichern.','freigaben')}</div></section>`;
}
function libraryScreen() {
  const isExercises = demo.libraryFilter === 'Übungen';
  const items = isExercises ? [['Kniebeuge','Bewegungsablauf und Varianten','training'],['Klimmzug','Ausführung und Skalierung','training'],['Liegestütz','Auflage, Körperlinie und Bewegungsumfang','motion'],['Laufen','Einheit und Intensitätsvorgabe','run']] : [['Eigener Trainingsblock','Selbst zusammengestellt, nicht automatisch fachlich geprüft','calendar'],['Berechneter Plan','Nur mit belegten und freigegebenen Regeln','test'],['Planvorlage','Quelle und Prüfstatus vor Übernahme ansehen','library'],['Messprotokoll','Ablauf, Ausrüstung und Vergleichsbedingungen','book']];
  return `<div class="toolbar"><div class="tabs" aria-label="Bibliothek">${['Übungen','Pläne & Protokolle'].map(t => `<button type="button" class="tab" data-library="${t}" aria-pressed="${demo.libraryFilter === t}">${t}</button>`).join('')}</div><button type="button" class="text-button" data-dialog="quellen">Quellen und Prüfstatus</button></div><div class="catalog-grid">${items.map(([title,sub,i]) => `<button type="button" class="catalog-item" data-dialog="${isExercises ? 'uebung' : 'trainingsregel'}">${icon(i)}<h3>${title}</h3><p>${sub}</p><span class="test-foot"><span>${isExercises ? 'Übungswissen' : 'Herkunft prüfen'}</span><span>Details</span></span></button>`).join('')}</div>${note('Die Darstellung ist ein Entwurf. Bestehende Quellen, Lizenzhinweise und fachliche Freigaben bleiben bei einer Integration erhalten.')}`;
}
function moreScreen() {
  return `<div class="profile-header"><span class="profile-letter" aria-hidden="true">B</span><div><h2>Beispielprofil</h2><p>Athletenansicht, lokal in dieser Vorschau</p></div><button type="button" class="icon-button" data-dialog="profil" aria-label="Profildetails">${icon('settings')}</button></div><div class="more-grid"><section><h2>Training und Alltag</h2><div class="action-list">${row('Kalender & Woche','','kalender')}${row('Fuel','','fuel')}${row('Tagebuch','','tagebuch')}${row('Gesundheit & HRV','','gesundheit')}${row('Bewegungsanalyse','','bewegung')}${row('Übungen & Pläne','','bibliothek')}${dialogRow('Belastung & Peak Week','Bestehende Module bleiben erreichbar.','weitere')}</div></section><section><h2>Auswertung und Zusammenarbeit</h2><div class="action-list">${row('Leistung & Verlauf','','leistung')}${row('Trainerbereich','','trainer')}${dialogRow('Läufe & Sportanalysen','Laufdaten, Sportmodule und Auswertungen.','weitere')}${dialogRow('Bericht & Fragen an KYDON','Faktenbasis, Messgrenzen und Quellen bleiben erhalten.','bericht')}${dialogRow('Freigaben & Team','','freigaben')}${dialogRow('Import & Export','','import')}</div></section><section><h2>Dein Konto</h2><div class="action-list">${dialogRow('Profil & Sportart','','profil')}${dialogRow('Abgleich & Geräte','','sync')}${dialogRow('Sprache & Darstellung','Produktiv weiterhin alle acht Sprachen.','sprache')}${dialogRow('Erinnerungen','','erinnerungen')}${dialogRow('Tarif & Abrechnung','Bestehende Preise und Freischaltungen nicht verändert.','tarif')}</div></section><section><h2>Vertrauen und Grundlagen</h2><div class="action-list">${dialogRow('Datenschutz & Rechtliches','','recht')}${dialogRow('Quellen & Referenzen','','quellen')}${dialogRow('Neuigkeiten & Hilfe','','hilfe')}${dialogRow('Über den Designentwurf','','entwurf')}</div></section></div>`;
}
function workoutScreen() {
  return `<section class="workout-stage scope-dark"><span class="status-label">Demo-Timer</span><h2>Pause zwischen den Sätzen</h2><p class="measurement-caption">Kniebeuge, Beispielansicht</p><div class="timer-value" id="timer-value">${formatTime(demo.timer)}</div><div class="button-row"><button type="button" class="button primary" id="timer-toggle" data-action="timer-toggle">${demo.interval ? 'Timer pausieren' : 'Demo-Timer starten'}</button><button type="button" class="icon-button" data-action="timer-reset" aria-label="Demo-Timer zurücksetzen">${icon('reset')}</button></div><p class="notice">Der Timer läuft nur in dieser Vorschau. Es wird keine Einheit aufgezeichnet oder gespeichert.</p><button type="button" class="text-button" data-route="training">Zurück zur Einheit</button></section>`;
}
const renderers = { training: trainingScreen, testen: testScreen, leistung: performanceScreen, bewegung: motionScreen, kalender: calendarScreen, fuel: fuelScreen, tagebuch: diaryScreen, gesundheit: healthScreen, trainer: coachScreen, bibliothek: libraryScreen, mehr: moreScreen, workout: workoutScreen };

function stateContent() {
  if (demo.state === 'empty') return `<section class="empty-state"><h2>Noch keine Daten in diesem Bereich</h2><p>Diese Ansicht zeigt, wie KYDON eine leere Datenlage erklärt, ohne Werte oder Bewertungen zu erfinden.</p><button type="button" class="button primary" data-action="sample-state">Beispielansicht zeigen</button><p class="plain-label">Simulierter Leerzustand des Designentwurfs.</p></section>`;
  if (demo.state === 'loading') return `<section class="empty-state" aria-busy="true"><div style="width:100%"><div class="skeleton title"></div><div class="skeleton short"></div><div class="skeleton chart"></div></div><p role="status">Ladeansicht als Gestaltungsmuster. Es findet kein Datenabruf statt.</p><button type="button" class="text-button" data-action="sample-state">Beispielansicht zeigen</button></section>`;
  return `<section class="empty-state"><h2>Daten konnten nicht geladen werden</h2><p>Beispiel für eine verständliche Fehlermeldung. In der echten App müsste die Ursache angegeben und der lokale Datenbestand erhalten werden.</p><button type="button" class="button primary" data-action="sample-state">Zur Beispielansicht</button><p class="plain-label">Simulierter Fehler, kein tatsächlicher Datenverlust.</p></section>`;
}
function applyTheme() {
  document.documentElement.dataset.theme = demo.theme;
  const dark = demo.theme === 'dark';
  document.getElementById('theme-toggle').innerHTML = `${icon(dark ? 'sun' : 'moon')}<span id="theme-label">${dark ? 'Hell' : 'Dunkel'}</span>`;
  document.getElementById('theme-toggle').setAttribute('aria-label', `${dark ? 'Helles' : 'Dunkles'} Erscheinungsbild aktivieren`);
}
function updateUrl() {
  const qs = new URLSearchParams({ state: demo.state, theme: demo.theme });
  history.replaceState(null, '', `#${demo.screen}?${qs}`);
}
function render({ focus = false } = {}) {
  if ((demo.screen !== 'workout' || demo.state !== 'full') && demo.interval) pauseTimer();
  const element = document.getElementById('screen');
  element.innerHTML = demo.state !== 'full' ? heading(demo.screen) + stateContent() : demo.screen === 'heute' ? initialToday : heading(demo.screen) + renderers[demo.screen]();
  element.setAttribute('aria-label', screens[demo.screen][0]);
  document.title = `KYDON | ${screens[demo.screen][0]} | Designvorschau`;
  document.querySelectorAll('[data-screen]').forEach(a => {
    if (a.dataset.screen === demo.screen || (demo.screen === 'workout' && a.dataset.screen === 'training')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.getElementById('state-select').value = demo.state;
  applyTheme(); hydrateIcons(); updateUrl();
  if (demo.screen === 'testen') filterTests();
  if (focus) { document.getElementById('main').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
  document.getElementById('announcer').textContent = `${screens[demo.screen][0]}, Designvorschau.`;
}
function readHash() {
  const [route, search] = location.hash.slice(1).split('?');
  const qs = new URLSearchParams(search || '');
  if (route && screens[route]) demo.screen = route;
  if (['full','empty','loading','error'].includes(qs.get('state'))) demo.state = qs.get('state');
  if (['light','dark'].includes(qs.get('theme'))) demo.theme = qs.get('theme');
}
function navigate(route) {
  if (!screens[route]) return;
  if (route !== demo.screen) history.pushState(null, '', `#${route}?state=full&theme=${demo.theme}`);
  demo.screen = route; demo.state = 'full'; closeDialog(); render({ focus: true });
}
function filterTests() {
  const query = (document.getElementById('catalog-search')?.value || '').toLocaleLowerCase('de').trim();
  let visible = 0;
  document.querySelectorAll('#test-catalog [data-category]').forEach(el => {
    const matched = (demo.testFilter === 'Alle' || el.dataset.category === demo.testFilter) && el.dataset.name.includes(query);
    el.hidden = !matched; if (matched) visible++;
  });
  document.querySelectorAll('[data-test-filter]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.testFilter === demo.testFilter)));
  const empty = document.getElementById('no-test-results'); if (empty) empty.hidden = !!visible;
}
const dialogTexts = {
  entwurf: ['Ein Entwurf, kein zweites Produkt', '<p>Diese Vorschau verwendet Kydons vorhandene Farbrollen und Schriften. Hallmark liefert die Gestaltungsregeln für eine ruhigere Oberfläche.</p><p>Alle Beispielwerte sind synthetisch. Keine Anmeldung, keine Kamera, keine Dateien, keine Cloud-Verbindung und keine dauerhafte Speicherung. Die deutschsprachige Vorschau ersetzt nicht die achtsprachige App.</p><p>Die Navigation ist ein Gestaltungsvorschlag. Vor einer Integration werden alle bestehenden Ziele, Rollen und Bedienwege abgeglichen.</p>'],
  messfehler: ['Veränderung braucht einen Maßstab', '<p>Ein neuer Wert kann innerhalb der üblichen Messschwankung liegen. Deshalb bleibt die Einordnung offen, wenn der passende Messfehler fehlt.</p><p>Gerät, Messverfahren und Bedingungen müssen vergleichbar sein. Die Beispielwerte in dieser Vorschau sind keine persönlichen Daten und keine Norm.</p>'],
  trainingsregel: ['Planherkunft bleibt sichtbar', '<p>Berechnete Trainingsregeln brauchen Quelle, Evidenzangabe und Prüfstatus. Nicht freigegebene Regeln bleiben Vorschau.</p><p>Dieser Entwurf zeigt nur die Darstellung. Er empfiehlt dir weder Gewichte noch Wiederholungen und verändert keinen bestehenden Plan.</p>'],
  uebung: ['Übung und Ausführung', '<p>Hier liegen später die bereits vorhandenen Beschreibungen, Varianten und Hinweise der ausgewählten Übung. Keine Inhalte werden allein für eine kürzere Oberfläche gelöscht.</p><details><summary>Quelle und Prüfstatus</summary><p>Die vorhandenen Datenfelder werden übernommen. Fehlende fachliche Freigaben bleiben sichtbar.</p></details><div class="button-row"><button type="button" class="button" data-route="workout">Trainingsansicht ansehen</button></div>'],
  'test-cmj': ['Countermovement Jump', '<p>Der Test erfasst die Sprunghöhe unter dokumentierten Bedingungen. Gerät und Verfahren bestimmen die Vergleichbarkeit.</p><dl class="data-list"><div><dt>Ergebnis</dt><dd>Sprunghöhe in cm</dd></div><div><dt>Gerät</dt><dd>Vor Messung festlegen</dd></div><div><dt>Protokoll</dt><dd>Im bestehenden Testkatalog</dd></div></dl><details><summary>Ablauf und Messbedingungen</summary><p>Vorhandene Protokolle, Wiederholungszahl, Pausen und Abbruchhinweise werden bei einer Integration unverändert angebunden.</p></details><details><summary>Quelle und Messfehler</summary><p>Nur passende Quellen und Fehlerwerte verwenden. Fehlende Angaben sind eine Datenlücke, keine Null.</p></details><div class="button-row"><button type="button" class="button primary" data-route="leistung">Beispielergebnis ansehen</button></div><p class="notice">In dieser Vorschau wird keine Messung gestartet.</p>'],
  'test-cooper': ['Cooper-Test', '<p>Die zurückgelegte Strecke nach zwölf Minuten gehört zum Ergebnis. Messbedingungen, Untergrund und Methode müssen dokumentiert werden.</p><p>Die vollständigen Abläufe und Sicherheitshinweise kommen aus dem vorhandenen Testkatalog. Dieser Entwurf führt keinen Test aus.</p>'],
  'test-hand': ['Handkraft', '<p>Gerät, Griffweite, Seite und Messablauf werden festgehalten. Vergleichswerte dürfen nur zur passenden Referenzpopulation angezeigt werden.</p><p>Die Vorschau ist nicht mit einem Messgerät verbunden.</p>'],
  'test-reaction': ['Reaktionszeit', '<p>Bildschirm, Eingabeweg und Gerät beeinflussen das Ergebnis. Ein Gerätewechsel ist sichtbar und darf keine scheinbare Verbesserung erzeugen.</p><p>In dieser Vorschau läuft kein Reaktionstest.</p>'],
  testbatterie: ['Tests im Zusammenhang', '<p>Vorhandene Testbatterien werden nach Sportart, Ziel und verfügbaren Messverfahren angeboten. Fehlende Referenzen bleiben als Lücken erkennbar.</p><div class="button-row"><button type="button" class="button" data-route="bibliothek">Bibliothek ansehen</button></div>'],
  messreihe: ['Messreihe im Beispiel', '<p>Die Reihe enthält drei synthetische CMJ-Werte: 35,2 cm, 36,1 cm und 36,8 cm. Sie illustriert die Oberfläche und bewertet keine reale Entwicklung.</p><div class="button-row"><button type="button" class="button" data-route="leistung">Verlauf ansehen</button></div>'],
  bericht: ['Fakten vor Formulierung', '<p>Berichte und Fragen an KYDON bauen auf den vorhandenen Fakten, Vergleichsbedingungen und Quellen auf. Eine sprachliche Zusammenfassung darf keine neue Zahl oder fachliche Behauptung erfinden.</p><p>Export, Trainerbericht und optionale Textformulierung werden hier nicht ausgeführt.</p>'],
  quellen: ['Grundlagen nachvollziehen', '<p>Quelle, Messverfahren, Referenzpopulation, Evidenz und Lizenzstatus gehören zur Einordnung. Eine wissenschaftliche Veröffentlichung ist nicht automatisch eine freie Lizenz für ihre Tabellen.</p><p>Diese Vorschau erfindet weder Quellen noch Normwerte.</p>'],
  export: ['Export im bestehenden Datenweg', '<p>Berichte und Datenexporte müssen Umfang, Profil und Format sichtbar machen. Die vorhandene Exportfunktion wird später angebunden.</p><p>In dieser Vorschau wird keine Datei mit App- oder Gesundheitsdaten erstellt.</p>'],
  video: ['Videoauswahl im Entwurf', '<p>Dieser Knopf zeigt den Einstieg in die vorhandene Videoanalyse. In der isolierten Vorschau wird keine Datei ausgewählt oder gelesen.</p><p>Im Produkt folgen Aufnahmeprüfung, tatsächliche Bildauswertung und sichtbare Qualitätsgrenzen. Die gezeichneten Gelenkpunkte sind nur ein Darstellungsschema.</p>'],
  kamera: ['Aufnahme vorbereiten', '<p>Die ganze Bewegung muss sichtbar sein. Ein ruhiger Kamerastand und eine zur Übung passende Perspektive sind Voraussetzungen für nachvollziehbare Auswertung.</p><p>Die genauen Anweisungen kommen aus der ausgewählten Messregel. Keine Kamera wird in dieser Vorschau aktiviert.</p>'],
  videoqualitaet: ['Bildrate ist nicht gleich Auswerterate', '<p>Die Oberfläche trennt die Bildrate der Aufnahme von den tatsächlich ausgewerteten Bildern und kennzeichnet ausgelassene oder unbrauchbare Abschnitte.</p><p>Eine technische Bildrate allein belegt keine Messgenauigkeit.</p>'],
  motiongrenzen: ['Messgrenzen zeigen', '<p>Verdeckung, Bewegungsunschärfe, Perspektive, variable Bildrate und fehlende Skalierung können Ergebnisse beeinflussen. Fehlende Daten werden nicht ersetzt.</p><p>Die fachliche Validierung mit echten Referenzaufnahmen steht getrennt von einer funktionierenden Software.</p>'],
  kalendereintrag: ['Planung in der Vorschau', '<p>Hier wird später der vorhandene Ablauf zum Anlegen oder Verschieben einer Einheit geöffnet. Keine echten Termine oder Erinnerungen werden verändert.</p><div class="button-row"><button type="button" class="button" data-route="training">Beispieleinheit ansehen</button></div>'],
  kalenderexport: ['Kalenderexport', '<p>Die vorhandenen Kalenderfunktionen bleiben erhalten. Aktualisierungen, Absagen, Zeitzonen und Sommerzeit müssen im tatsächlichen Kalender geprüft werden.</p><p>In diesem Entwurf wird kein Kalender abonniert oder exportiert.</p>'],
  erinnerungen: ['Erinnerungen unter deiner Kontrolle', '<p>Zeitpunkt und Freigabe müssen sichtbar bleiben. Ein ausgeschalteter Schalter ist nur dann wirksam, wenn auch der tatsächliche Versandpfad ihn berücksichtigt.</p><p>Diese Vorschau fordert keine Benachrichtigungsberechtigung an.</p>'],
  fuelgrundlage: ['Bedarf statt pauschaler Zahl', '<p>Vorhandene Berechnungen arbeiten mit ihren jeweiligen Eingaben, Quellen und Annahmen. Ohne ausreichende Daten bleibt der berechnete Wert leer.</p><p>Der Entwurf zeigt keine persönliche Ernährungs- oder Behandlungsempfehlung.</p>'],
  lebensmittel: ['Lebensmittel und Herkunft', '<p>Vorhandene Produktdaten, Nährwerte und Quellen werden mit der passenden Herkunft dargestellt. Unvollständige Einträge bleiben erkennbar.</p><p>Die Vorschau ruft weder Produktdatenbanken noch externe Dienste auf.</p>'],
  barcode: ['Barcode-Eingabe', '<p>Produkt und Nährwertbasis müssen vor einer Übernahme kontrollierbar sein. Eine Kamerasuche wäre eine gesondert zu prüfende Ergänzung.</p><p>In diesem Entwurf wird kein Barcode gelesen.</p>'],
  tagebucheintrag: ['Eintrag ansehen', '<p>Training, Dauer, Belastung und freie Notizen bleiben voneinander unterscheidbar. Nicht erfasste Belastung wird nicht als Null behandelt.</p><p>Die Beispielansicht bearbeitet und speichert keine echten Einträge.</p>'],
  import: ['Import mit Vorschau', '<p>Der vorhandene Importweg wird beibehalten. Eine Übernahme sollte gültige Zeilen, Fehler und mögliche Dubletten nachvollziehbar zeigen.</p><p>Hier wird keine Datei gelesen oder verarbeitet.</p>'],
  sync: ['Lokal und synchronisiert', '<p>Ein lokaler Eintrag ist nicht automatisch auf einem zweiten Gerät angekommen. Konflikte, nicht gesendete Änderungen und Schemaunterschiede brauchen einen erkennbaren Zustand.</p><p>In diesem Entwurf findet kein Abgleich statt. Es werden weder Konten noch Geräte verbunden.</p>'],
  hrv: ['HRV mit Messbedingungen', '<p>Messdauer, Körperposition, Signalqualität und Artefaktbehandlung gehören zum Ergebnis. Ein einzelner RMSSD-Wert ist keine Diagnose und kein universeller Bereitschaftsscore.</p><p>Kein Brustgurt und keine Bluetooth-Verbindung werden aktiviert.</p>'],
  freigaben: ['Freigaben prüfen', '<p>Rolle, Datenumfang und Empfänger müssen erkennbar sein. Berechtigungen werden im Produkt serverseitig geprüft, nicht allein über ausgeblendete Schaltflächen.</p><p>Dieser Entwurf erzeugt weder Freigaben noch Einladungen.</p>'],
  recht: ['Rechtstexte bleiben unverändert', '<p>Bestehende Datenschutz-, Nutzungs- und Einwilligungstexte werden für den Entwurf nicht umgeschrieben. Änderungen mit rechtlicher Wirkung benötigen eine eigene Freigabe.</p><p>Diese Ansicht ist keine neue Einwilligung und kein Vertragsabschluss.</p>'],
  testtag: ['Testtag vorbereiten', '<p>Athletenauswahl, Testreihenfolge, Geräte und Bedingungen gehören zusammen. Bestehende Gruppen- und Kioskabläufe bleiben bei einer späteren Integration erhalten.</p><p>In dieser Vorschau startet kein echter Testtag.</p>'],
  geraete: ['Vergleichbare Gerätebasis', '<p>Geräte- und Verfahrenswechsel müssen an beiden verglichenen Werten berücksichtigt werden. Der Messfehler muss zur gleichen Vergleichsbasis gehören.</p><p>Die hier angezeigten Profile sind synthetisch.</p>'],
  gruppenvergleich: ['Vergleichen, was zusammenpasst', '<p>Gruppe, Alter, Messprotokoll und Gerätebasis bestimmen, welche Vergleiche sinnvoll sind. Fehlende Eignung einer Referenz darf nicht durch ein attraktives Diagramm verborgen werden.</p>'],
  weitere: ['Vorhandene Bereiche bleiben erreichbar', '<p>Belastung, Peak Week, Läufe, Sportmodule und weitere vorhandene Bereiche bleiben Teil des Produkts. Der Entwurf zeigt ihre Einordnung, nicht jede Detailmaske.</p><p>Vor einer Übertragung in die App werden alle bestehenden Routen, Rollen und Zustände abgeglichen.</p>'],
  profil: ['Dein Beispielprofil', '<dl class="data-list"><div><dt>Name</dt><dd>Beispielprofil</dd></div><div><dt>Rolle</dt><dd>Athlet</dd></div><div><dt>Persönliche Daten</dt><dd>Nicht vorhanden</dd></div><div><dt>Konto</dt><dd>Nicht verbunden</dd></div></dl><p class="notice">Keine Profil- oder Kontoeinstellung wird verändert.</p>'],
  sprache: ['Sprache und Darstellung', '<p>Die fertige App bleibt achtsprachig. Dieser isolierte Designentwurf ist deutschsprachig und dient der visuellen Abstimmung.</p><p>Hell und Dunkel verwenden die vorhandenen Farben. Der Trainingsraum bleibt in beiden Modi dunkel.</p><div class="button-row"><button type="button" class="button" data-action="theme-in-dialog">Erscheinungsbild wechseln</button></div>'],
  tarif: ['Bestehender Tarif, unveränderte Regeln', '<p>Tarife, Preise, Fristen, Plätze und Freischaltungen werden in diesem Designentwurf nicht geändert. Die bestehende Abrechnungslogik bleibt maßgeblich.</p><p>Es gibt keine Zahlung und keinen Wechsel des Abonnements.</p>'],
  hilfe: ['Hilfe im Kontext', '<p>Kurze Erklärungen stehen dort, wo sie gebraucht werden. Ausführliche Methoden und Quellen bleiben erreichbar.</p><p>Die Vorschau sendet keine Supportanfrage und keine Nutzungsdaten.</p>'],
};
function openDialog(id) {
  const dialog = document.getElementById('detail-dialog');
  let content;
  if (id === 'checkin') content = ['Wie fühlst du dich heute?', '<p>Freiwillige Selbsteinschätzung, kein Leistungsurteil.</p><div class="choice-row" style="margin-top:var(--space-lg)" aria-label="Befinden">'+['Sehr müde','Müde','Ausgeglichen','Frisch'].map(t => `<button type="button" class="choice" data-checkin="${t}" aria-pressed="false">${t}</button>`).join('')+'</div><p id="checkin-status" class="notice" aria-live="polite">Nur Auswahl in dieser Vorschau. Es wird nichts gespeichert.</p>'];
  else if (id === 'search') content = ['Bereich finden', '<label class="search-field">'+icon('search')+'<input id="area-search" type="search" name="area-search" autocomplete="off" placeholder="Bereich suchen" aria-label="Bereiche suchen"></label><div id="search-areas" class="action-list">'+Object.entries(screens).filter(([k])=>k!=='workout').map(([k,v])=>`<button type="button" class="action-row" data-route="${k}" data-search-name="${v[0].toLocaleLowerCase('de')}"><strong>${v[0]}</strong>${icon('chevron')}</button>`).join('')+'</div>'];
  else content = dialogTexts[id] || dialogTexts.entwurf;
  document.getElementById('dialog-title').textContent = content[0];
  document.getElementById('dialog-content').innerHTML = content[1];
  hydrateIcons(dialog);
  if (!dialog.open) dialog.showModal();
  if (id === 'search') document.getElementById('area-search').focus();
}
function closeDialog() { const el = document.getElementById('detail-dialog'); if (el.open) el.close(); }
function formatTime(seconds) { return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`; }
function paintTimer() { const value = document.getElementById('timer-value'); if (value) value.textContent = formatTime(demo.timer); }
function pauseTimer() { if (demo.interval) clearInterval(demo.interval); demo.interval = null; const button = document.getElementById('timer-toggle'); if (button) button.textContent = 'Demo-Timer starten'; }
function toggleTimer() {
  if (demo.interval) { pauseTimer(); return; }
  demo.timerStarted = Date.now() - demo.timer * 1000;
  demo.interval = setInterval(() => { demo.timer = Math.floor((Date.now()-demo.timerStarted)/1000); paintTimer(); }, 250);
  document.getElementById('timer-toggle').textContent = 'Timer pausieren';
}
document.addEventListener('click', event => {
  const el = event.target.closest('button, a'); if (!el) return;
  if (el.dataset.route) { event.preventDefault(); navigate(el.dataset.route); return; }
  if (el.tagName === 'A' && el.getAttribute('href')?.startsWith('#') && screens[el.getAttribute('href').slice(1)]) { event.preventDefault(); navigate(el.getAttribute('href').slice(1)); return; }
  if (el.dataset.dialog) { openDialog(el.dataset.dialog); return; }
  if (el.dataset.testFilter) { demo.testFilter = el.dataset.testFilter; filterTests(); return; }
  if (el.dataset.motion) { demo.motion = el.dataset.motion; render(); document.querySelector('[data-motion][aria-pressed="true"]')?.focus({ preventScroll: true }); return; }
  if (el.dataset.library) { demo.libraryFilter = el.dataset.library; render(); document.querySelector('[data-library][aria-pressed="true"]')?.focus({ preventScroll: true }); return; }
  if (el.dataset.day) { demo.day = Number(el.dataset.day); render(); document.querySelector('[data-day][aria-pressed="true"]')?.focus({ preventScroll: true }); return; }
  if (el.dataset.checkin) { document.querySelectorAll('[data-checkin]').forEach(c=>c.setAttribute('aria-pressed',String(c===el))); document.getElementById('checkin-status').textContent = `Auswahl in der Vorschau: ${el.dataset.checkin}. Es wird nichts gespeichert.`; return; }
  const action = el.dataset.action;
  if (action === 'close-dialog') closeDialog();
  if (action === 'search') openDialog('search');
  if (action === 'sample-state') { demo.state = 'full'; render({ focus: true }); }
  if (action === 'theme-in-dialog') { demo.theme = demo.theme === 'light' ? 'dark' : 'light'; applyTheme(); updateUrl(); }
  if (action === 'timer-toggle') toggleTimer();
  if (action === 'timer-reset') { pauseTimer(); demo.timer = 0; paintTimer(); }
});
document.getElementById('theme-toggle').addEventListener('click', () => { demo.theme = demo.theme === 'light' ? 'dark' : 'light'; applyTheme(); updateUrl(); });
document.getElementById('state-select').addEventListener('change', event => { demo.state = event.target.value; render(); });
document.addEventListener('input', event => {
  if (event.target.id === 'catalog-search') filterTests();
  if (event.target.id === 'area-search') { const q=event.target.value.toLocaleLowerCase('de'); document.querySelectorAll('[data-search-name]').forEach(el=>{el.hidden=!el.dataset.searchName.includes(q);}); }
  if (event.target.id === 'athlete-search') { const q=event.target.value.toLocaleLowerCase('de'); document.querySelectorAll('[data-athlete]').forEach(el=>{el.hidden=!el.dataset.athlete.includes(q);}); }
});
document.getElementById('detail-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) { const r=event.currentTarget.getBoundingClientRect(); if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) closeDialog(); } });
window.addEventListener('hashchange', () => { readHash(); render({ focus: true }); });
window.addEventListener('pagehide', pauseTimer);
readHash(); render();
