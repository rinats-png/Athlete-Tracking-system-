// R13.20-D: Vergleich aller Verfahren im internen R13-Dashboard. KYDON-R13-DASHBOARD-INTERN. Ohne Bibliotheken.
//
// Liest dieselben Berichte wie app.js und macht daraus eine einheitliche Liste von Zahlen («Zeilen»):
//   { verfahren, paket, datensatz, person, uebung, regel, perspektive, gelenk, kategorie, ebene,
//     herkunft: real | real_veraendert | synthetisch,
//     evidenz: video | video-punkte | marker | punkte3d | geraet-sdk | mehrkamera | generator,
//     abstimmung: entwicklung | kalibrierung | entw+kal | nicht-eingestellt | test-einmalig | unabhaengig,
//     fehlerkategorie: pose | regel | zaehlung | winkel | zeit | perspektive | (leer),
//     kennzahl, wert, k, n, nEinheit, einheit, ki { unten, oben, art }, ki2, grundlinie, modell, app, geraet,
//     quelle, hinweis, vorlaeufig }
//
// Leser (Feld «art» bzw. Dateiname):
//   mehrfach            R13.20-V-Schema kydon.r13-20.mehrfach.v1 (auch K- und C-Varianten im Prüfsatz)
//   kennzahlen          R13.20-D, wörtlich aus Textberichten übernommen (docs/r13/r13-20d-kennzahlen.json)
//   kennzeichnung       R13.20-D, Paketstand, Modellrechte, Ziele, erwartete Ausgaben (docs/r13/r13-20d-kennzeichnung.json)
//   verfahrensvergleich nach Dateiname: r13-20k-*, r13-21c-konfidenz-verfahren, r13b-{m,o}-*, R13.20-H (r13-20-modelle*,
//                       Titel «R13.20-H …», format kydon.modelle.*). Neue H-Berichte mit diesen Feldern erscheinen von selbst:
//                       exakt_anteil|genau1 (+ ci_unten/ci_oben), exakt, f1, trefferquote, fehlzaehlrate, ms_bild,
//                       fps_erreicht, heap_mb_je_min; person, perspektive, architektur, modell.
// Alles andere steht unter «nicht im Vergleich». Fehlt ein Wert, steht «nicht gemessen» bzw. «ausstehend», nie eine Schätzung.
// Einzige Rechnung im Dashboard: Anteil k/n und Wilson-95-%-Intervall, wenn k und n im Bericht stehen (gekennzeichnet).

'use strict'

;(function () {
  const $ = (s) => document.querySelector(s)
  const el = (tag, attrs = {}, ...kinder) => {
    const n = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v)
    for (const k of kinder) if (k !== undefined && k !== null && k !== false) n.append(k)
    return n
  }
  const SVG = 'http://www.w3.org/2000/svg'
  const sv = (tag, attrs = {}) => {
    const n = document.createElementNS(SVG, tag)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }

  // ------------------------------------------------------------ Begriffe

  const KENNZAHLEN = {
    genau1: { name: 'genau 1 gezählt (Einzelvideo)', richtung: 'hoch', einheit: 'Anteil' },
    exakt: { name: 'Sätze exakt gezählt', richtung: 'hoch', einheit: 'Anteil' },
    trefferquote: { name: 'Trefferquote je Wiederholung', richtung: 'hoch', einheit: 'Anteil' },
    praezision: { name: 'Präzision je Wiederholung', richtung: 'hoch', einheit: 'Anteil' },
    f1: { name: 'F1 je Wiederholung', richtung: 'hoch', einheit: 'Anteil' },
    fehlzaehlrate: { name: 'Fehlzählrate Negativfälle', richtung: 'niedrig', einheit: 'Anteil' },
    fehleranteil: { name: 'Anteil mit Fehler dieser Art', richtung: 'niedrig', einheit: 'Anteil' },
    abgelehnt: { name: 'bewusst abgelehnt', richtung: 'neutral', einheit: 'Anteil' },
    mae_zaehlung: { name: 'MAE Satzzahl', richtung: 'niedrig', einheit: 'Wdh.' },
    winkel_mae: { name: 'Winkel-MAE', richtung: 'niedrig', einheit: '°' },
    zeit_mae: { name: 'Zeitfehler MAE', richtung: 'niedrig', einheit: 'ms' },
    kadenz_mae: { name: 'Schrittfrequenz MAE', richtung: 'niedrig', einheit: 'Schritte/min' },
    ms_bild: { name: 'Rechenzeit je Bild', richtung: 'niedrig', einheit: 'ms' },
    fps: { name: 'ausgewertete Bilder/s', richtung: 'hoch', einheit: 'B/s' },
    heap_mb_je_min: { name: 'Speicherzuwachs', richtung: 'niedrig', einheit: 'MB/min' },
  }
  const HAUPT = 'exakt|genau1'
  const HERKUNFT = { real: 'real', real_veraendert: 'real verändert', synthetisch: 'synthetisch' }
  const EVIDENZ = {
    video: 'Video mit Posenerkennung',
    'video-punkte': 'aus Videopunkten zusammengesetzt',
    marker: 'nur Marker, projiziert',
    punkte3d: 'fremde 3D-Punkte/Marker, projiziert',
    'geraet-sdk': 'Handy-SDK gegen Marker',
    mehrkamera: 'markerlos trianguliert gegen Marker',
    generator: 'Generator',
  }
  // Rang der Evidenz für die Zielbewertung: echte Kette zuerst
  const EVIDENZ_RANG = ['real|video', 'real|geraet-sdk', 'real|mehrkamera', 'real|marker', 'real|punkte3d', 'real_veraendert|video-punkte', 'real_veraendert|marker', 'synthetisch|generator']
  const ABSTIMMUNG = {
    entwicklung: 'abgestimmt · Entwicklung',
    kalibrierung: 'abgestimmt · Kalibrierung',
    'entw+kal': 'abgestimmt · Entwicklung + Kalibrierung',
    'nicht-eingestellt': 'nicht eingestellt, nicht unabhängig (synthetische Prüfung)',
    'test-einmalig': 'Testgruppe einmal ausgewertet (R13-B/B2), für R13.20 nicht unabhängig',
    unabhaengig: 'unabhängig (gesperrte Testgruppe, R13-Q)',
  }
  const FEHLER = { pose: 'Pose', regel: 'Regel', zaehlung: 'Zählung', winkel: 'Winkel', zeit: 'Zeit', perspektive: 'Perspektive' }
  const STUFE = { ja: 'ja', k2: 'K2-Vorbehalt', nein: 'nein', ungeprueft: 'nicht bewertet', 'kein-modell': 'kein Posenmodell' }
  const STUFE_RANG = { nein: 4, k2: 3, ungeprueft: 2, ja: 1, 'kein-modell': 0 }
  const ZIEL_JE_KENNZAHL = { exakt: 0.95, trefferquote: 0.97, praezision: 0.97, genau1: 0.97, fehlzaehlrate: 0.01 }
  const QUELLE_V = { M: 'M Ermüdungs-Kniebeugen', F: 'F UI-PRMD', S: 'S Generator' }

  // ------------------------------------------------------------ Zahlen und Statistik

  const proz = (v, st = 1) => `${(v * 100).toFixed(st).replace('.', ',')} %`
  const dez = (v, st) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return '–'
    const s = st ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2)
    return v.toFixed(s).replace('.', ',')
  }
  function wert(v, einheit) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return 'nicht gemessen'
    return einheit === 'Anteil' ? proz(v) : `${dez(v)} ${einheit || ''}`.trim()
  }
  function kiText(z) {
    const t = []
    for (const k of [z.ki, z.ki2]) {
      if (!k || typeof k.unten !== 'number' || typeof k.oben !== 'number') continue
      const f = (v) => (z.einheit === 'Anteil' ? proz(v) : dez(v))
      t.push(`${f(k.unten)}–${f(k.oben)} (${k.art})`)
    }
    return t.length ? t.join('; ') : 'nicht angegeben'
  }

  function wilson(k, n, z = 1.96) {
    if (!(n > 0)) return null
    const p = k / n, z2 = z * z
    const mitte = (p + z2 / (2 * n)) / (1 + z2 / n)
    const breite = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n)
    return { unten: Math.max(0, mitte - breite), oben: Math.min(1, mitte + breite) }
  }

  // Anteil, k und Wilson-KI ergänzen, nur aus Werten des Berichts.
  function vervollstaendige(z) {
    const kz = KENNZAHLEN[z.kennzahl] || {}
    z.einheit = z.einheit || kz.einheit
    z.richtung = z.richtung || kz.richtung || 'neutral'
    z.person = z.person || 'alle'
    z.ebene = z.ebene || (z.person !== 'alle' ? 'person' : 'gesamt')
    if (z.einheit !== 'Anteil') return z
    if (typeof z.wert !== 'number' && Number.isInteger(z.k) && z.n > 0) z.wert = z.k / z.n
    if (!Number.isInteger(z.k) && typeof z.wert === 'number' && Number.isInteger(z.n) && z.n > 0) {
      // k nur übernehmen, wenn genau ein ganzzahliges k zum gerundeten Anteil passt
      const st = Math.min(4, (String(z.wert).split('.')[1] || '').length)
      const tol = 0.5 * 10 ** -st + 1e-9
      const kand = []
      for (let k = Math.max(0, Math.floor((z.wert - tol) * z.n)); k <= Math.min(z.n, Math.ceil((z.wert + tol) * z.n)); k++)
        if (Math.abs(k / z.n - z.wert) <= tol) kand.push(k)
      if (kand.length === 1) { z.k = kand[0]; z.kRekonstruiert = true }
    }
    if (!z.ki && Number.isInteger(z.k) && z.n > 0) {
      const w = wilson(z.k, z.n)
      // Wiederholungen einer Person hängen zusammen: Wilson über Wdh. ist zu eng, das sagt die Art dazu
      const wdh = /Wdh/.test(z.nEinheit || '')
      z.ki = { ...w, art: `${z.kRekonstruiert ? 'Wilson, k aus Anteil × n' : 'Wilson, im Dashboard'}${wdh ? ', über Wdh. – zu eng, Personen nicht berücksichtigt' : ''}` }
    }
    return z
  }

  // ------------------------------------------------------------ Leser

  function kontext(ken) {
    return {
      ken,
      zeilen: [],
      altNeu: [],
      nichtImVergleich: [],
      mehrfach: new Map(),
      paket(p) { return ken?.pakete?.[p] },
    }
  }

  function add(ctx, z) {
    // ohne Wert und ohne k/n keine Zeile (z. B. Ansicht ohne auswertbare Sätze)
    if (typeof z.wert !== 'number' && !(Number.isInteger(z.k) && z.n > 0)) return
    const p = ctx.paket(z.paket)
    if (p && p.stand !== 'fertig') z.vorlaeufig = true
    ctx.zeilen.push(vervollstaendige(z))
  }

  // R13.20-V: Mehrfach-Prüfsatz (auch Varianten von K und C)
  function leseMehrfach(ctx, d, datei) {
    const name = d.name || d.variante?.name || datei
    const paket = /^k-/.test(name) ? 'K' : /^r13-21c-/.test(name) ? 'C' : /^h-|modell/.test(name) ? 'H' : 'V'
    const verfahren = name === 'kydon-aktuell' ? 'KYDON aktuell (App)' : name === 'vor-r12-19' ? 'KYDON vor R12.19 (090cfa7)' : `${paket} ${name}`
    const gruppen = d.pruefsatz?.gruppen || []
    const abstimmung = gruppen.includes('test') ? 'unabhaengig' : gruppen.includes('entwicklung') && gruppen.includes('kalibrierung') ? 'entw+kal' : gruppen.includes('kalibrierung') ? 'kalibrierung' : 'entwicklung'
    const quelle = `${datei} (${d.schema || 'mehrfach'})`
    const app = name === 'kydon-aktuell'
    const basis = (h, q) => {
      const ev = h === 'synthetisch' || q === 'S' ? 'generator' : 'marker'
      return { paket, verfahren, herkunft: h, evidenz: ev, abstimmung, modell: ev === 'generator' ? 'generator' : 'marker', quelle, app }
    }
    for (const [h, teil] of Object.entries(d.positiv || {})) {
      // Bei nur einer Quelle sind Gesamt- und Quellenwerte gleich: dann nur «gesamt», mit dem Namen der Quelle
      const quellen = Object.keys(teil.je?.quelle || {})
      const einzig = quellen.length === 1 ? quellen[0] : undefined
      const sammelname = quellen.map((q) => QUELLE_V[q] || q).join(' + ') || 'Mehrfach-Prüfsatz'
      const pos = (s, extra, welche) => {
        if (!s) return
        const q = extra.q || einzig
        const b = { ...basis(h, q), datensatz: q ? QUELLE_V[q] || q : sammelname, sammel: !q && quellen.length > 1, fehlerkategorie: 'zaehlung', ...extra.felder }
        if (welche.includes('exakt') && s.exakt) add(ctx, { ...b, kennzahl: 'exakt', wert: s.exakt.anteil, k: s.exakt.n, n: s.auswertbar, nEinheit: 'Sätze (auswertbar)', ki: s.exakt.wilson && { ...s.exakt.wilson, art: 'Wilson' }, ki2: s.exakt.bootstrapPerson && { ...s.exakt.bootstrapPerson, art: `Bootstrap über ${s.exakt.bootstrapPerson.personen} Personen` } })
        if (welche.includes('trefferquote') && typeof s.trefferquote === 'number') add(ctx, { ...b, kennzahl: 'trefferquote', wert: s.trefferquote, k: s.korrekt, n: s.wahr, nEinheit: 'Wdh.', ki2: s.trefferquoteBootstrap && { ...s.trefferquoteBootstrap, art: `Bootstrap über ${s.trefferquoteBootstrap.personen} Personen` } })
        if (welche.includes('praezision') && typeof s.praezision === 'number') add(ctx, { ...b, kennzahl: 'praezision', wert: s.praezision, k: s.korrekt, n: s.erkannt, nEinheit: 'gezählte Wdh.' })
        if (welche.includes('f1') && typeof s.f1 === 'number') add(ctx, { ...b, kennzahl: 'f1', wert: s.f1, n: s.wahr, nEinheit: 'Wdh.', ki: s.f1Bootstrap && { ...s.f1Bootstrap, art: `Bootstrap über ${s.f1Bootstrap.personen} Personen` } })
        if (welche.includes('mae') && typeof s.maeZaehlung === 'number') add(ctx, { ...b, kennzahl: 'mae_zaehlung', wert: s.maeZaehlung, n: s.auswertbar, nEinheit: 'Sätze' })
        if (welche.includes('abgelehnt') && s.abgelehnt) {
          const gr = Object.keys(s.abgelehnt.gruende || {})
          const persp = gr.length > 0 && gr.every((g) => g === 'view' || g === 'oblique')
          add(ctx, { ...b, kennzahl: 'abgelehnt', fehlerkategorie: persp ? 'perspektive' : '', wert: s.abgelehnt.anteil, k: s.abgelehnt.n, n: s.saetze, nEinheit: 'Sätze', ki: s.abgelehnt.ki && { ...s.abgelehnt.ki, art: 'Wilson' }, hinweis: gr.length ? `Gründe: ${Object.entries(s.abgelehnt.gruende).map(([g, n]) => `${g} ${n}`).join(', ')}` : undefined })
        }
        if (welche.includes('zeit') && s.zeit)
          for (const [g, name] of [['umkehr', 'Umkehrpunkt'], ['zaehlung', 'Zählzeitpunkt gegen Ende'], ['beginn', 'Beginn'], ['ende', 'Ende']])
            if (s.zeit[g] && typeof s.zeit[g].maeMs === 'number')
              add(ctx, { ...b, kennzahl: 'zeit_mae', fehlerkategorie: 'zeit', gelenk: name, wert: s.zeit[g].maeMs, n: s.zeit[g].n, nEinheit: 'Wdh.', hinweis: `Bias ${dez(s.zeit[g].biasMs, 0)} ms, P95 ${dez(s.zeit[g].p95AbsMs, 0)} ms; Zeitfehler nie über Herkünfte mitteln` })
      }
      pos(teil.gesamt, { felder: { ebene: 'gesamt' } }, ['exakt', 'trefferquote', 'praezision', 'f1', 'mae', 'abgelehnt', 'zeit'])
      if (!einzig) for (const [q, s] of Object.entries(teil.je?.quelle || {})) pos(s, { q, felder: { ebene: 'quelle' } }, ['exakt', 'trefferquote', 'praezision', 'f1', 'mae', 'abgelehnt', 'zeit'])
      for (const [p, s] of Object.entries(teil.je?.person || {})) pos(s, { felder: { ebene: 'person', person: p } }, ['exakt', 'trefferquote'])
      for (const [u, s] of Object.entries(teil.je?.uebung || {})) pos(s, { felder: { ebene: 'uebung', uebung: u } }, ['exakt', 'trefferquote', 'f1'])
      for (const [p, s] of Object.entries(teil.je?.perspektive || {})) pos(s, { felder: { ebene: 'perspektive', perspektive: p, fehlerkategorie: 'perspektive' } }, ['exakt', 'trefferquote', 'abgelehnt'])
      // Grundlinien je Quelle (V: konstant 1, Median der Entwicklung; gleiche auswertbare Sätze)
      for (const [q, bl] of Object.entries(teil.baselines || {})) {
        const nq = teil.je?.quelle?.[q]?.auswertbar
        for (const [schluessel, gname] of [['konstant1', 'konstant 1'], ['medianTraining', 'Median Entwicklung']]) {
          const g = bl[schluessel]
          if (!g) continue
          const b = { ...basis(h, q), app: false, verfahren: `Grundlinie ${gname}${schluessel === 'medianTraining' ? ` (${g.vorhersage})` : ''}`, grundlinie: gname, modell: '', datensatz: QUELLE_V[q] || q, ebene: einzig ? 'gesamt' : 'quelle', fehlerkategorie: 'zaehlung' }
          add(ctx, { ...b, kennzahl: 'exakt', wert: g.exakt, n: nq, nEinheit: 'Sätze (auswertbar)' })
          add(ctx, { ...b, kennzahl: 'mae_zaehlung', wert: g.maeZaehlung, n: nq, nEinheit: 'Sätze' })
        }
      }
    }
    for (const [h, teil] of Object.entries(d.negativ || {})) {
      const quellen = Object.keys(teil.je?.quelle || {})
      const einzig = quellen.length === 1 ? quellen[0] : undefined
      const neg = (s, q0, felder) => {
        if (!s || typeof s.fehlzaehlrate !== 'number') return
        const q = q0 || einzig
        add(ctx, {
          ...basis(h, q), datensatz: q ? QUELLE_V[q] || q : quellen.map((x) => QUELLE_V[x] || x).join(' + ') || 'Mehrfach-Prüfsatz', sammel: !q && quellen.length > 1,
          fehlerkategorie: 'zaehlung', kennzahl: 'fehlzaehlrate', wert: s.fehlzaehlrate, k: s.mitZaehlung, n: s.faelle, nEinheit: 'Negativfälle',
          ki: s.wilson && { ...s.wilson, art: 'Wilson' }, ki2: s.bootstrapPerson && { ...s.bootstrapPerson, art: `Bootstrap über ${s.bootstrapPerson.personen} Personen` }, ...felder,
        })
      }
      neg(teil.gesamt, undefined, { ebene: 'gesamt' })
      if (!einzig) for (const [q, s] of Object.entries(teil.je?.quelle || {})) neg(s, q, { ebene: 'quelle' })
      for (const [r, s] of Object.entries(teil.je?.regel || {})) neg(s, undefined, { ebene: 'regel', regel: r })
      for (const [u, s] of Object.entries(teil.je?.uebung || {})) neg(s, undefined, { ebene: 'uebung', uebung: `${u} (Negativ)` })
      for (const [k, s] of Object.entries(teil.je?.kategorie || {})) neg(s, undefined, { ebene: 'kategorie', kategorie: k, uebung: `Negativ-Kategorie ${k}` })
    }
  }

  // R13.20-D: wörtlich übernommene Kennzahlen
  function leseKennzahlen(ctx, d, datei) {
    for (const b of d.bloecke || []) for (const z of b.zeilen || []) add(ctx, { quelle: datei, ...b.gemeinsam, ...z })
    for (const a of d.altNeu || []) ctx.altNeu.push({ ...a, datei })
  }

  const istH = (d, datei) => /^r13-20-modelle/.test(datei) || /^R13\.20-H/.test(d.titel || '') || /^kydon\.modelle\./.test(d.format || '')

  // R13.20-H: Modellvergleich, Hybride, Gerätemessung. Felder wie in tools/motion-validation/modelle/bericht.py.
  function leseH(ctx, d, datei) {
    const geraet = d.geraet ? [d.geraet.name, d.geraet.modell, d.geraet.ua, d.geraet.gpu].filter(Boolean).join(' · ') : ''
    const pruefrechner = /HeadlessChrome|SwiftShader|X11; Linux/.test(geraet)
    const kennz = { exakt_anteil: 'genau1', genau1: 'genau1', exakt: 'exakt', f1: 'f1', trefferquote: 'trefferquote', fehlzaehlrate: 'fehlzaehlrate', ms_bild: 'ms_bild', ms_median: 'ms_bild', fps_erreicht: 'fps', heap_mb_je_min: 'heap_mb_je_min' }
    const mydl = /MyDeadlift/i.test(`${d.titel || ''} ${d.stichprobe || ''}`)
    for (const e of d.eintraege || []) {
      const bps = /B\/s/.test(e.uebung || '')
      const mydlE = mydl || /MyDeadlift/i.test(e.uebung || '')
      const b = {
        paket: 'H', verfahren: `H ${e.verfahren}${bps ? ` · ${e.uebung}` : ''}${e.variante && e.variante !== 'mp' ? ` (${e.variante})` : ''}`,
        datensatz: d.datensatz || (mydlE ? 'B MyDeadlift' : geraet ? 'Gerätemessung' : 'nicht angegeben'),
        uebung: bps ? 'Kreuzheben' : (e.uebung || '').replace(/ · S\d\d$/, '') || undefined,
        person: e.person && e.person !== 'alle' ? e.person : 'alle', perspektive: e.perspektive && !geraet ? e.perspektive : undefined,
        architektur: e.architektur, herkunft: d.quelle === 'synthetisch' ? 'synthetisch' : 'real', evidenz: d.quelle === 'synthetisch' ? 'generator' : 'video',
        abstimmung: 'entwicklung', abstimmungText: d.stichprobe ? `Entwicklung, Stichprobe: ${d.stichprobe}` : 'Entwicklung',
        modell: e.modell || e.verfahren, quelle: datei, fehlerkategorie: 'zaehlung', geraet: geraet || undefined, hinweis: d.hinweis,
      }
      if (geraet) { b.hinweis = pruefrechner ? 'Prüfrechner, nicht auf Telefone übertragbar' : undefined; b.herkunft = undefined; b.evidenz = undefined; b.uebung = e.perspektive || e.uebung }
      for (const [feld, kz] of Object.entries(kennz)) {
        if (typeof e[feld] !== 'number') continue
        const z = { ...b, kennzahl: kz, wert: e[feld], n: e.n, nEinheit: geraet ? 'Bilder' : 'Videos' }
        if (kz === 'genau1' && typeof e.ci_unten === 'number') z.ki = { unten: e.ci_unten, oben: e.ci_oben, art: 'Wilson' }
        if (['ms_bild', 'fps', 'heap_mb_je_min'].includes(kz)) { z.fehlerkategorie = ''; z.ebene = 'aufwand' }
        if (kz === 'ms_bild' && typeof e.ms_bild_p95 === 'number') z.hinweis = `${z.hinweis ? z.hinweis + '; ' : ''}P95 ${dez(e.ms_bild_p95)} ms`
        add(ctx, z)
      }
    }
  }

  // R13.20-K: Verfahren (Seite, Grenzwerte, Schutz) und MyDeadlift je Person
  function leseK(ctx, d, datei) {
    const real = { paket: 'K', herkunft: 'real', quelle: datei }
    if (/modelle-mydeadlift/.test(datei)) {
      const name = { mediapipe: 'MediaPipe lite, App-Regel', 'rtmpose-schwelle': 'RTMPose-m, Sichtbarkeit Schwelle 0,3', 'rtmpose-roh': 'RTMPose-m, Konfidenz roh' }
      for (const e of d.eintraege || [])
        add(ctx, { ...real, verfahren: `K ${name[e.verfahren] || e.verfahren}`, datensatz: 'B MyDeadlift', uebung: 'Kreuzheben', regel: 'deadlift', evidenz: 'video', abstimmung: 'entwicklung', person: (/S\d\d/.exec(e.uebung) || ['alle'])[0], fehlerkategorie: 'zaehlung', kennzahl: 'genau1', wert: e.genau1, n: e.n, nEinheit: 'Videos', ki: typeof e.lo === 'number' ? { unten: e.lo, oben: e.hi, art: 'Wilson' } : undefined, modell: e.verfahren, app: e.verfahren === 'mediapipe' })
      return
    }
    for (const e of d.eintraege || []) {
      const u = e.uebung || ''
      const modell = /RTMPose/i.test(e.verfahren) ? 'rtmpose' : /MediaPipe/i.test(e.verfahren) ? 'mediapipe' : undefined
      if (u === 'Kreuzheben (MyDeadlift)') {
        const b = { ...real, datensatz: 'B MyDeadlift', uebung: 'Kreuzheben', regel: 'deadlift', evidenz: 'video', abstimmung: 'entwicklung', fehlerkategorie: 'zaehlung', kennzahl: 'genau1', n: e.n, nEinheit: 'Videos' }
        const fest = e.verfahren === 'Seite: fest'
        if (typeof e.exakt_mp === 'number') add(ctx, { ...b, verfahren: `K ${e.verfahren} · MediaPipe`, wert: e.exakt_mp, modell: 'mediapipe', app: fest })
        if (typeof e.exakt_rtmpose === 'number') add(ctx, { ...b, verfahren: `K ${e.verfahren} · RTMPose`, wert: e.exakt_rtmpose, modell: 'rtmpose' })
        if (typeof e.ms_bild === 'number') add(ctx, { ...b, verfahren: `K ${e.verfahren} (nur Zähler)`, kennzahl: 'ms_bild', wert: e.ms_bild, n: undefined, nEinheit: undefined, fehlerkategorie: '', ebene: 'aufwand', modell: '', hinweis: 'Zähler in Node, ein Kern, ohne Posenerkennung; kein Gerätewert' })
      } else if (/LOSO/.test(u) && typeof e.exakt_loso === 'number') {
        add(ctx, { ...real, verfahren: `K Grenzwert ${e.verfahren}`, datensatz: 'B MyDeadlift', uebung: 'Kreuzheben', regel: 'deadlift', evidenz: 'video', abstimmung: 'entwicklung', abstimmungText: 'Entwicklung, LOSO (Wahl je Falte an 4 Personen)', fehlerkategorie: 'zaehlung', kennzahl: 'genau1', wert: e.exakt_loso, n: e.n, nEinheit: 'Videos', ki: typeof e.ki_lo === 'number' ? { unten: e.ki_lo, oben: e.ki_hi, art: 'Wilson' } : undefined, modell, hinweis: typeof e.mcnemar_p === 'number' ? `gepaart gegen App: McNemar p = ${dez(e.mcnemar_p, 3)}` : undefined })
      } else if (/Ermüdung/.test(u)) {
        const b = { ...real, verfahren: `K ${e.verfahren}`, datensatz: 'M Ermüdungs-Kniebeugen', uebung: 'Goblet-Kniebeuge', evidenz: 'marker', abstimmung: 'kalibrierung', abstimmungText: 'Kalibrierung (von K nicht eingestellt)', fehlerkategorie: 'zaehlung', modell: 'marker' }
        if (typeof e.saetze_exakt === 'number') add(ctx, { ...b, kennzahl: 'exakt', wert: e.saetze_exakt, n: e.n, nEinheit: 'Sätze' })
        if (typeof e.wdh_treffer === 'number') add(ctx, { ...b, kennzahl: 'trefferquote', wert: e.wdh_treffer, nEinheit: 'Wdh. (Zahl nicht im Bericht)' })
      } else if (/Synthetik/.test(u)) {
        const b = { ...real, herkunft: 'synthetisch', verfahren: `K ${e.verfahren}`, datensatz: 'S Generator (tests/motion)', uebung: 'eigene Regel', evidenz: 'generator', abstimmung: 'nicht-eingestellt', fehlerkategorie: 'zaehlung', modell: 'generator' }
        if (typeof e.saetze_exakt === 'number') add(ctx, { ...b, kennzahl: 'exakt', wert: e.saetze_exakt, n: e.n, nEinheit: 'Sätze' })
        if (typeof e.wdh_treffer === 'number') add(ctx, { ...b, kennzahl: 'trefferquote', wert: e.wdh_treffer, nEinheit: 'Wdh. (Zahl nicht im Bericht)' })
      } else if (/Negative/.test(u) && typeof e.faelle_mit_zaehlung === 'number') {
        add(ctx, { ...real, verfahren: `K Grenzwert ${e.verfahren}`, datensatz: 'M Ermüdungs-Kniebeugen', uebung: 'Kniebeuge unter Regel deadlift (Negativ)', regel: 'deadlift', evidenz: 'marker', abstimmung: 'kalibrierung', abstimmungText: 'Kalibrierung (von K nicht eingestellt)', fehlerkategorie: 'zaehlung', kennzahl: 'fehlzaehlrate', k: e.faelle_mit_zaehlung, n: e.n, nEinheit: 'Sätze', modell: 'marker' })
      }
    }
  }

  // K-/C-Varianten im Mehrfach-Prüfsatz, nur wenn deren mehrfach-Bericht fehlt (sonst doppelt)
  function leseMehrfachZusammenfassung(ctx, d, datei, paket) {
    for (const e of d.eintraege || []) {
      const name = paket === 'C' ? `r13-21c-${e.verfahren}` : e.verfahren
      if (ctx.mehrfach.has(name)) continue
      const h = /real_veraendert/.test(e.uebung) ? 'real_veraendert' : /synthetisch/.test(e.uebung) ? 'synthetisch' : 'real'
      const b = { paket, verfahren: `${paket} ${name}`, datensatz: 'Mehrfach-Prüfsatz', herkunft: h, evidenz: h === 'synthetisch' ? 'generator' : 'marker', abstimmung: 'entw+kal', fehlerkategorie: 'zaehlung', modell: h === 'synthetisch' ? 'generator' : 'marker', quelle: `${datei} (Zusammenfassung)` }
      const nTeil = paket === 'C' ? 'Sätze' : 'Sätze'
      if (typeof e.saetze_exakt === 'number' || typeof e.exakt === 'number') add(ctx, { ...b, kennzahl: 'exakt', wert: e.saetze_exakt ?? e.exakt, n: e.n, nEinheit: nTeil })
      if (typeof e.f1 === 'number') add(ctx, { ...b, kennzahl: 'f1', wert: e.f1 })
      const fr = e.fehlzaehlrate_negativ ?? e.fehlzaehlrate
      if (typeof fr === 'number') add(ctx, { ...b, kennzahl: 'fehlzaehlrate', wert: fr, nEinheit: 'Negativfälle (Zahl nicht in der Zusammenfassung)' })
    }
  }

  // R13.21-C: Konfidenz-Ablation
  function leseC(ctx, d, datei) {
    const kern = new Set(['rt-roh', 'rt-schwelle-0.30', 'rt-eins', 'mp'])
    for (const e of d.eintraege || []) {
      const v = e.verfahren || ''
      const modell = /^mp-rt|^mp.*rt/.test(v) ? 'mediapipe+rtmpose' : /^rt/.test(v) ? 'rtmpose' : /^mp/.test(v) ? 'mediapipe' : v
      const b = { paket: 'C', verfahren: `C ${v}`, datensatz: 'B MyDeadlift', uebung: 'Kreuzheben', regel: 'deadlift', herkunft: 'real', evidenz: 'video', abstimmung: 'entwicklung', modell, quelle: datei, hinweis: e.uebung }
      if (typeof e.genau1 === 'number') add(ctx, { ...b, fehlerkategorie: 'zaehlung', kennzahl: 'genau1', k: e.genau1, n: e.n, nEinheit: 'Videos', app: v === 'mp' })
      if (kern.has(v)) {
        if (typeof e.verdeckt === 'number') add(ctx, { ...b, fehlerkategorie: 'pose', kennzahl: 'fehleranteil', k: e.verdeckt, n: e.n, nEinheit: 'Videos', hinweis: 'verdeckt (occluded)' })
        if (typeof e.hipDominant === 'number') add(ctx, { ...b, fehlerkategorie: 'regel', kennzahl: 'fehleranteil', k: e.hipDominant + (e.handsBelowKnee || 0), n: e.n, nEinheit: 'Videos', hinweis: `hipDominant ${e.hipDominant}, handsBelowKnee ${e.handsBelowKnee || 0}` })
        if (typeof e.keinZyklus === 'number') add(ctx, { ...b, fehlerkategorie: 'zaehlung', kennzahl: 'fehleranteil', k: e.keinZyklus, n: e.n, nEinheit: 'Videos', hinweis: 'kein Zyklus' })
      }
      if (typeof e.fehlzaehlrate_fremd === 'number') add(ctx, { ...b, fehlerkategorie: 'zaehlung', kennzahl: 'fehlzaehlrate', wert: e.fehlzaehlrate_fremd, uebung: 'Kreuzheben-Videos unter fremden Regeln (Negativ)', nEinheit: 'Fälle (Zahl nicht je Variante im Bericht)' })
    }
  }

  // R13-B: Ermüdung (M) und Drop Jump (O), je Gruppe
  function leseB(ctx, d, datei, uebersichten) {
    const m = /^r13b-([mo])-(entwicklung|kalibrierung|test)-verfahren/.exec(datei)
    const [, ds, gruppe] = m
    const abstimmung = gruppe === 'test' ? 'test-einmalig' : gruppe
    const saetze = uebersichten.get(`r13b-${ds}-${gruppe}`)?.verarbeitet
    for (const e of d.eintraege || []) {
      const b = { paket: 'B', verfahren: `B ${e.verfahren}`, herkunft: 'real', evidenz: 'marker', abstimmung, modell: 'marker', quelle: datei, uebung: e.uebung }
      if (ds === 'm') {
        b.datensatz = 'M Ermüdungs-Kniebeugen'
        if (typeof e.f1 === 'number') add(ctx, { ...b, fehlerkategorie: 'zaehlung', kennzahl: 'f1', wert: e.f1, n: e.n, nEinheit: 'Wdh.' })
        if (typeof e.exakt === 'number') add(ctx, { ...b, fehlerkategorie: 'zaehlung', kennzahl: 'exakt', wert: e.exakt, n: saetze, nEinheit: saetze ? 'Sätze (Übersicht der Gruppe)' : 'Sätze (Zahl nicht im Bericht)' })
        if (typeof e.tief_mae_ms === 'number') add(ctx, { ...b, fehlerkategorie: 'zeit', kennzahl: 'zeit_mae', gelenk: 'tiefster Punkt', wert: e.tief_mae_ms, n: e.n, nEinheit: 'Wdh.' })
        if (typeof e.rom_mae_grad === 'number') add(ctx, { ...b, fehlerkategorie: 'winkel', kennzahl: 'winkel_mae', gelenk: 'ROM Knie', wert: e.rom_mae_grad, n: e.n, nEinheit: 'Wdh.' })
      } else {
        b.datensatz = 'O Drop Jump (Kraftmessplatte)'
        if (typeof e.kontakt_mae_ms === 'number') add(ctx, { ...b, fehlerkategorie: 'zeit', kennzahl: 'zeit_mae', gelenk: 'Kontaktzeit', wert: e.kontakt_mae_ms, n: e.n, nEinheit: 'Versuche' })
        if (typeof e.flug_mae_ms === 'number') add(ctx, { ...b, fehlerkategorie: 'zeit', kennzahl: 'zeit_mae', gelenk: 'Flugzeit', wert: e.flug_mae_ms, n: e.n, nEinheit: 'Versuche' })
      }
    }
  }

  function lies(berichte) {
    // Doppelte Dateien (docs/r13 und _ergebnisse/berichte) nur einmal; mehrfach je Name den neuesten
    const gesehen = new Set()
    const liste = []
    for (const b of berichte) {
      if (gesehen.has(b.datei)) continue
      gesehen.add(b.datei)
      liste.push(b)
    }
    const ken = liste.find((b) => b.daten.art === 'kennzeichnung')?.daten || { pakete: {}, modellrechte: [], ziele: [], erwartet: [] }
    const ctx = kontext(ken)
    for (const b of liste.filter((x) => x.daten.art === 'mehrfach')) {
      const name = b.daten.name || b.datei
      const alt = ctx.mehrfach.get(name)
      if (!alt || String(b.daten.erstellt) > String(alt.daten.erstellt)) ctx.mehrfach.set(name, b)
    }
    for (const b of ctx.mehrfach.values()) leseMehrfach(ctx, b.daten, b.datei)
    const uebersichten = new Map(liste.filter((b) => b.daten.art === 'uebersicht').map((b) => [b.datei.replace(/-uebersicht\.json$/, ''), b.daten]))
    for (const b of liste) {
      const d = b.daten, f = b.datei
      if (d.art === 'mehrfach' || d.art === 'kennzeichnung') continue
      if (d.art === 'kennzahlen') { leseKennzahlen(ctx, d, f); continue }
      if (d.art === 'alt-neu') { ctx.altNeu.push(...(d.eintraege || []).map((e) => ({ ...e, bericht: d.titel || f, datei: f }))); continue }
      if (d.art !== 'verfahrensvergleich') {
        ctx.nichtImVergleich.push({ datei: f, art: d.art, grund: d.art === 'verwechslungsmatrix' ? 'Matrix: unter «Einzelberichte»' : d.art === 'uebersicht' ? 'Übersicht: unter «Einzelberichte»' : d.art === 'videos' ? 'Einzelaufnahmen: unter «Einzelberichte»' : 'kein Leser für diese Berichtsart' })
        continue
      }
      if (istH(d, f)) leseH(ctx, d, f)
      else if (/^r13-20k-(verfahren|modelle-mydeadlift)/.test(f)) leseK(ctx, d, f)
      else if (/^r13-20k-mehrfach/.test(f)) leseMehrfachZusammenfassung(ctx, d, f, 'K')
      else if (/^r13-21c-konfidenz-verfahren/.test(f)) leseC(ctx, d, f)
      else if (/^r13-21c-konfidenz-mehrfach/.test(f)) leseMehrfachZusammenfassung(ctx, d, f, 'C')
      else if (/^r13b-[mo]-(entwicklung|kalibrierung|test)-verfahren/.test(f)) leseB(ctx, d, f, uebersichten)
      else if (/^r13-20v-/.test(f)) ctx.nichtImVergleich.push({ datei: f, art: d.art, grund: 'aus dem mehrfach-Bericht derselben Variante gelesen' })
      else ctx.nichtImVergleich.push({ datei: f, art: d.art, grund: 'Verfahrensvergleich ohne Kennzeichnung (Herkunft, Abstimmung) – in r13-20d-kennzeichnung.json bzw. vergleich.js ergänzen' })
    }
    // gleiche Zahl aus zwei Berichten nur einmal (z. B. Grundlinien je Variante; sie hängen nicht vom Paket ab)
    const sig = new Set()
    ctx.zeilen = ctx.zeilen.filter((z) => {
      const s = [z.verfahren, z.grundlinie ? '' : z.paket, z.datensatz, z.herkunft, z.evidenz, z.kennzahl, z.person, z.uebung, z.regel, z.perspektive, z.gelenk, z.kategorie, z.wert, z.n, z.ebene].join('|')
      if (sig.has(s)) return false
      sig.add(s)
      return true
    })
    return ctx
  }

  // ------------------------------------------------------------ Kennzeichnung

  function rechte(ken, modell) {
    if (!modell) return null
    const teile = String(modell).toLowerCase().split('+')
    let best = null
    for (const t of teile)
      for (const r of ken.modellrechte || []) {
        if (!new RegExp(r.muster, 'i').test(t)) continue
        if (!best || STUFE_RANG[r.stufe] > STUFE_RANG[best.stufe]) best = r
        break
      }
    return best || { stufe: 'ungeprueft', modell, text: 'keinem Eintrag in der Rechteliste zugeordnet' }
  }

  const herkunftSchluessel = (z) => `${z.herkunft || '–'}|${z.evidenz || '–'}`
  const herkunftText = (z) => (z.herkunft ? `${HERKUNFT[z.herkunft] || z.herkunft} · ${EVIDENZ[z.evidenz] || z.evidenz || '–'}` : 'Gerätemessung')

  function abzeichen(text, klasse, titel) {
    return el('span', { class: `abz ${klasse || ''}`, title: titel }, text)
  }

  function rechteZelle(ken, z) {
    const r = rechte(ken, z.modell)
    if (!r) return '–'
    return abzeichen(STUFE[r.stufe] || r.stufe, `stufe-${r.stufe}`, `${r.modell}: ${r.text} (${r.quelle || 'ohne Quelle'})`)
  }

  function kennzeichenZelle(ken, z) {
    const t = el('div', { class: 'kennz' })
    t.append(el('span', {}, herkunftText(z)))
    t.append(el('span', { class: 'leise' }, z.abstimmungText || ABSTIMMUNG[z.abstimmung] || z.abstimmung || 'Abstimmung nicht angegeben'))
    return t
  }

  // ------------------------------------------------------------ Diagramm: Wert mit KI in einer Zeile

  function balken(z, max, ziel) {
    const b = 150, h = 18, x = (v) => 4 + (Math.max(0, Math.min(max, v)) / max) * (b - 8)
    const svg = sv('svg', { viewBox: `0 0 ${b} ${h}`, width: b, height: h, 'aria-hidden': 'true', class: 'kibalken' })
    svg.append(sv('line', { x1: 4, x2: b - 4, y1: h / 2, y2: h / 2, class: 'achse' }))
    if (typeof ziel === 'number') svg.append(sv('line', { x1: x(ziel), x2: x(ziel), y1: 1, y2: h - 1, class: 'ziellinie' }))
    for (const [k, klasse] of [[z.ki2, 'ki2'], [z.ki, 'ki']])
      if (k && typeof k.unten === 'number') svg.append(sv('line', { x1: x(k.unten), x2: x(k.oben), y1: h / 2, y2: h / 2, class: klasse }))
    if (typeof z.wert === 'number') svg.append(z.grundlinie ? sv('rect', { x: x(z.wert) - 4, y: h / 2 - 4, width: 8, height: 8, class: 'punkt grund' }) : sv('circle', { cx: x(z.wert), cy: h / 2, r: 4, class: 'punkt' }))
    return svg
  }

  // ------------------------------------------------------------ Tabellen

  function merkmale(z, ohne) {
    const t = []
    if (ohne !== 'datensatz' && z.datensatz) t.push(z.datensatz)
    if (ohne !== 'uebung' && (z.uebung || z.regel)) t.push([z.uebung, z.regel && `Regel ${z.regel}`].filter(Boolean).join(', '))
    if (ohne !== 'person' && z.person && z.person !== 'alle') t.push(`Person ${z.person}`)
    if (z.perspektive) t.push(`Ansicht ${z.perspektive}`)
    if (z.gelenk) t.push(z.gelenk)
    if (z.kategorie) t.push(`Kategorie ${z.kategorie}`)
    if (z.architektur) t.push(`Architektur ${z.architektur}`)
    if (z.geraet) t.push(z.geraet)
    return t.join(' · ')
  }

  function grundlinienIndex(zeilen) {
    const idx = new Map()
    for (const z of zeilen) {
      if (!z.grundlinie || typeof z.wert !== 'number') continue
      const s = [z.kennzahl, z.herkunft, z.datensatz, z.uebung || '', z.person].join('|')
      const alt = idx.get(s)
      const besser = !alt || (z.richtung === 'niedrig' ? z.wert < alt.wert : z.wert > alt.wert)
      if (besser) idx.set(s, z)
    }
    return idx
  }

  function vergleichsTabelle(ken, zeilen, gruppenname, ohne, glIdx) {
    const t = el('table', { class: 'vergleich' })
    t.append(el('caption', {}, gruppenname))
    const kopf = ['Verfahren', 'Wert', '95 %-KI', 'n', 'Lage', 'Δ zur besten Grundlinie', 'Herkunft · Abstimmung', 'Modellrechte', 'Paket · Quelle']
    t.append(el('thead', {}, el('tr', {}, ...kopf.map((k) => el('th', { scope: 'col' }, k)))))
    const tb = el('tbody')
    // Maßstab je Kennzahl innerhalb der Gruppe
    const max = new Map()
    for (const z of zeilen) {
      if (z.einheit === 'Anteil') { max.set(z.kennzahl, 1); continue }
      const m = Math.max(z.wert || 0, z.ki?.oben || 0, z.ki2?.oben || 0)
      max.set(z.kennzahl, Math.max(max.get(z.kennzahl) || 0, m * 1.05 || 1))
    }
    let letzteKz = ''
    for (const z of zeilen) {
      if (z.kennzahl !== letzteKz) {
        letzteKz = z.kennzahl
        const kz = KENNZAHLEN[z.kennzahl] || { name: z.kennzahl }
        const ziel = ZIEL_JE_KENNZAHL[z.kennzahl]
        tb.append(el('tr', { class: 'zwischen' }, el('th', { scope: 'rowgroup', colspan: kopf.length }, `${kz.name}${kz.richtung === 'hoch' ? ' · höher ist besser' : kz.richtung === 'niedrig' ? ' · niedriger ist besser' : ''}${typeof ziel === 'number' ? ` · Ziel ${kz.richtung === 'niedrig' ? '<' : '≥'} ${proz(ziel, 0)} (senkrechte Linie)` : ''}`)))
      }
      const gl = z.grundlinie ? null : glIdx.get([z.kennzahl, z.herkunft, z.datensatz, z.uebung || '', z.person].join('|'))
      let delta = '–'
      if (gl && typeof z.wert === 'number') {
        const d = z.wert - gl.wert
        const f = z.einheit === 'Anteil' ? `${d >= 0 ? '+' : '−'}${dez(Math.abs(d) * 100, 1)} Pkt.` : `${d >= 0 ? '+' : '−'}${dez(Math.abs(d))} ${z.einheit}`
        const besser = z.richtung === 'niedrig' ? d < 0 : d > 0
        delta = el('span', {}, f, el('span', { class: 'leise' }, ` ${besser ? 'besser' : d === 0 ? 'gleich' : 'schlechter'} als ${gl.grundlinie}`))
      }
      const name = el('th', { scope: 'row' })
      if (z.grundlinie) name.append(abzeichen('Grundlinie', 'grund'), ' ')
      if (z.app) name.append(abzeichen('App', 'app', 'Stand der App ohne Änderung'), ' ')
      if (z.vorlaeufig) name.append(abzeichen('vorläufig', 'vorl', 'Paket läuft noch'), ' ')
      name.append(z.verfahren)
      const mm = merkmale(z, ohne)
      if (mm) name.append(el('span', { class: 'leise block' }, mm))
      if (z.hinweis) name.append(el('span', { class: 'leise block' }, z.hinweis))
      const nZelle = typeof z.n === 'number' ? `${z.k !== undefined && z.einheit === 'Anteil' ? `${z.k}/` : ''}${z.n}${z.nEinheit ? ` ${z.nEinheit}` : ''}` : `nicht angegeben${z.nEinheit ? ` (${z.nEinheit})` : ''}`
      tb.append(el('tr', { class: z.grundlinie ? 'grundlinie' : '' },
        name,
        el('td', { class: 'zahl' }, wert(z.wert, z.einheit)),
        el('td', { class: 'zahl ki' }, kiText(z)),
        el('td', { class: 'zahl' }, nZelle),
        el('td', {}, balken(z, max.get(z.kennzahl) || 1, ZIEL_JE_KENNZAHL[z.kennzahl])),
        el('td', {}, delta),
        el('td', {}, kennzeichenZelle(ken, z)),
        el('td', {}, rechteZelle(ken, z)),
        el('td', { class: 'leise' }, `${z.paket} · ${z.quelle || '–'}`)))
    }
    t.append(tb)
    return el('div', { class: 'scroll' }, t)
  }

  function sortiere(zeilen) {
    const kzReihe = Object.keys(KENNZAHLEN)
    return [...zeilen].sort((a, b) => {
      const k = kzReihe.indexOf(a.kennzahl) - kzReihe.indexOf(b.kennzahl)
      if (k) return k
      const ga = [a.datensatz, a.uebung, a.gelenk, a.perspektive].join('|'), gb = [b.datensatz, b.uebung, b.gelenk, b.perspektive].join('|')
      if (ga !== gb) return ga < gb ? -1 : 1
      const va = typeof a.wert === 'number' ? a.wert : -Infinity, vb = typeof b.wert === 'number' ? b.wert : -Infinity
      return a.richtung === 'niedrig' ? va - vb : vb - va
    })
  }

  // ------------------------------------------------------------ Karten

  function karte(ziel, titel, unter, ...inhalt) {
    const s = el('section', { class: 'breit' }, el('h2', {}, titel))
    if (unter) s.append(el('p', { class: 'unter' }, unter))
    s.append(...inhalt)
    ziel.append(s)
    return s
  }

  function einfacheTabelle(caption, kopf, zeilen) {
    const t = el('table')
    if (caption) t.append(el('caption', {}, caption))
    t.append(el('thead', {}, el('tr', {}, ...kopf.map((k) => el('th', { scope: 'col' }, k)))))
    const b = el('tbody')
    for (const z of zeilen) b.append(el('tr', {}, ...z.map((w, i) => (i === 0 ? el('th', { scope: 'row' }, w ?? '–') : el('td', {}, w ?? '–')))))
    t.append(b)
    return el('div', { class: 'scroll' }, t)
  }

  function paketKarte(ziel, ctx) {
    const ken = ctx.ken
    const zahl = (p) => ctx.zeilen.filter((z) => z.paket === p).length
    const pakete = Object.entries(ken.pakete || {})
    karte(ziel, 'Stand aller Verfahren', ken.unabhaengig || 'Unabhängige Prüfung: keine Angabe.',
      einfacheTabelle('Pakete, Stand und Zahl der übernommenen Kennzahlen', ['Paket', 'Inhalt', 'Stand', 'Zahlen im Vergleich', 'Bericht'],
        pakete.map(([p, i]) => [p, i.name, i.stand === 'fertig' ? 'fertig' : el('span', {}, abzeichen('läuft', 'vorl'), ' Zahlen vorläufig, fehlende Teile «ausstehend»'), String(zahl(p)), i.doku])))
  }

  function statusZelle(s) {
    const zeichen = { erreicht: '✓', 'nicht nachweisbar': '?', 'nicht erreicht': '✗', 'nicht gemessen': '–' }
    return el('span', { class: `status st-${s.replace(/ /g, '-')}` }, `${zeichen[s] || ''} ${s}`)
  }

  function bewerte(z, g) {
    if (!z || typeof z.wert !== 'number') return { status: 'nicht gemessen', grund: '' }
    const hoch = g.richtung !== 'niedrig'
    const erfuellt = hoch ? z.wert >= g.schwelle : z.wert < g.schwelle || (g.schwelle === 0 && z.wert <= 0)
    if (!erfuellt) return { status: 'nicht erreicht', grund: '' }
    const k = z.ki2 || z.ki
    if (!k) return { status: 'nicht nachweisbar', grund: 'ohne Konfidenzintervall' }
    const gesichert = hoch ? k.unten >= g.schwelle : k.oben < g.schwelle
    if (!gesichert) return { status: 'nicht nachweisbar', grund: `Intervall reicht über das Ziel (${k.art})` }
    if (/zu eng/.test(k.art)) return { status: 'nicht nachweisbar', grund: 'nur Wilson über Wiederholungen, kein Intervall über Personen' }
    if (z.abstimmung !== 'unabhaengig') return { status: 'nicht nachweisbar', grund: 'nur auf abgestimmten Daten' }
    return { status: 'erreicht', grund: '' }
  }

  function besteZeile(zeilen, richtung) {
    return zeilen.filter((z) => typeof z.wert === 'number').sort((a, b) => (richtung === 'niedrig' ? a.wert - b.wert : b.wert - a.wert))[0]
  }

  function zielKarte(ziel, ctx) {
    const ken = ctx.ken
    const zeilenAus = []
    const glIdx = grundlinienIndex(ctx.zeilen)
    for (const g of ken.ziele || []) {
      let kand = ctx.zeilen.filter((z) => g.kennzahlen.includes(z.kennzahl) && !z.grundlinie && typeof z.wert === 'number')
      if (g.geraet) {
        const alle = kand.filter((z) => z.geraet)
        const amGeraet = alle.filter((z) => new RegExp(g.geraet, 'i').test(z.geraet))
        const anderes = alle.filter((z) => !new RegExp(g.geraet, 'i').test(z.geraet))
        const b = besteZeile(amGeraet, g.richtung)
        const r = bewerte(b, g)
        const ohne = anderes.length ? `nur andere Geräte gemessen: ${anderes.slice(0, 3).map((z) => `${z.verfahren} ${wert(z.wert, z.einheit)}`).join('; ')}${anderes.length > 3 ? ' …' : ''} (nicht übertragbar)` : 'keine Gerätemessung im Bestand'
        zeilenAus.push([g.text, 'Gerät', b ? `${b.verfahren}: ${wert(b.wert, b.einheit)}` : ohne, b ? kiText(b) : '–', b ? (b.n ?? 'nicht angegeben') : '–', '–', statusZelle(r.status), r.grund || (b ? '' : 'Messung am Pixel 10 Pro XL fehlt (H)')])
        continue
      }
      if (g.jePerson) kand = kand.filter((z) => z.ebene === 'person')
      else kand = kand.filter((z) => z.ebene === 'gesamt' || z.ebene === 'quelle')
      if (g.id === 'saetze') kand = kand.filter((z) => z.kennzahl === 'exakt')
      if (g.id === 'negativ') kand = kand.filter((z) => !/Negativ-Kategorie/.test(z.uebung || ''))
      const klassen = new Map()
      for (const z of kand) {
        const s = herkunftSchluessel(z)
        if (!klassen.has(s)) klassen.set(s, [])
        klassen.get(s).push(z)
      }
      if (!klassen.size) { zeilenAus.push([g.text, '–', 'nicht gemessen', '–', '–', '–', statusZelle('nicht gemessen'), '']); continue }
      const reihe = [...klassen.keys()].sort((a, b) => (EVIDENZ_RANG.indexOf(a) + 99) % 99 - (EVIDENZ_RANG.indexOf(b) + 99) % 99)
      reihe.forEach((s, i) => {
        const liste = klassen.get(s)
        let beste, app, grund = ''
        if (g.jePerson) {
          // je Verfahren die schlechteste Person; davon das beste Verfahren
          const jeV = new Map()
          for (const z of liste) {
            const key = `${z.verfahren}|${z.kennzahl}|${z.datensatz}`
            const alt = jeV.get(key)
            if (!alt || z.wert < alt.wert) jeV.set(key, z)
          }
          beste = besteZeile([...jeV.values()], 'hoch')
          app = [...jeV.values()].find((z) => z.app)
          const unter = liste.filter((z) => z.app && z.wert < g.schwelle).map((z) => `${z.person} ${proz(z.wert, 0)}`)
          grund = unter.length ? `App unter dem Ziel: ${[...new Set(unter)].join(', ')}` : ''
        } else {
          beste = besteZeile(liste, g.richtung)
          app = besteZeile(liste.filter((z) => z.app), g.richtung)
        }
        const r = bewerte(beste, g)
        const gl = glIdx.get([beste.kennzahl, beste.herkunft, beste.datensatz, beste.uebung || '', beste.person].join('|'))
        const glText = gl ? `${gl.verfahren.replace(/^Grundlinie /, '')}: ${wert(gl.wert, gl.einheit)}` : '–'
        if (gl && bewerte(gl, g).status !== 'nicht erreicht') r.grund = `${r.grund ? r.grund + '; ' : ''}Grundlinie erreicht das Ziel ebenso – nicht trennscharf`
        zeilenAus.push([
          i === 0 ? el('span', {}, g.text, g.erlaeutert ? el('span', { class: 'leise block' }, g.erlaeutert) : '') : '',
          herkunftText(liste[0]),
          el('span', {}, `${beste.verfahren}${beste.person !== 'alle' ? ` (schlechteste Person ${beste.person})` : ''}: `, el('b', {}, wert(beste.wert, beste.einheit)), el('span', { class: 'leise block' }, `${KENNZAHLEN[beste.kennzahl]?.name || beste.kennzahl} · ${beste.datensatz || ''} · ${beste.abstimmungText || ABSTIMMUNG[beste.abstimmung] || ''}`)),
          kiText(beste),
          typeof beste.n === 'number' ? `${beste.n} ${beste.nEinheit || ''}` : 'nicht angegeben',
          el('span', {}, app ? `${app.verfahren}: ${wert(app.wert, app.einheit)}` : '–', el('span', { class: 'leise block' }, `Grundlinie: ${glText}`)),
          statusZelle(r.status),
          [r.grund, grund].filter(Boolean).join('; '),
        ])
      })
    }
    karte(ziel, 'Zielerreichung (Auftrag R13.20, Punkt 9)',
      'Entwicklungsziele, keine Leistungsversprechen. «erreicht» nur mit Intervall jenseits des Ziels auf unabhängigen Daten; auf abgestimmten Daten höchstens «nicht nachweisbar». Bewertet wird das beste Verfahren je Herkunft – das ist eine Auswahl nach Ergebnis und damit optimistisch.',
      einfacheTabelle('Ziele je Herkunft der Daten', ['Ziel', 'Herkunft · Evidenz', 'bestes Verfahren', '95 %-KI', 'n', 'App · Grundlinie', 'Status', 'Begründung'], zeilenAus))
  }

  function altNeuKarte(ziel, ctx) {
    const alt = ctx.mehrfach.get('vor-r12-19')?.daten, neu = ctx.mehrfach.get('kydon-aktuell')?.daten
    const zeilen = []
    if (alt && neu) {
      for (const h of Object.keys(neu.positiv || {})) {
        const a = alt.positiv?.[h]?.gesamt, b = neu.positiv[h].gesamt
        if (!a || !b) continue
        const reihe = (name, va, vb, ka, kb, n) => {
          const kiA = ka ? `${proz(ka.unten)}–${proz(ka.oben)}` : 'nicht angegeben'
          const kiB = kb ? `${proz(kb.unten)}–${proz(kb.oben)}` : 'nicht angegeben'
          const ueberlapp = ka && kb ? (ka.oben >= kb.unten && kb.oben >= ka.unten ? 'Intervalle überlappen' : 'Intervalle getrennt') : '–'
          zeilen.push([`${HERKUNFT[h] || h} · ${name}`, `${proz(va)} (${kiA})`, `${proz(vb)} (${kiB})`, `${vb - va >= 0 ? '+' : '−'}${dez(Math.abs(vb - va) * 100, 1)} Pkt.`, String(n), ueberlapp])
        }
        reihe('Sätze exakt', a.exakt.anteil, b.exakt.anteil, a.exakt.wilson, b.exakt.wilson, b.auswertbar)
        reihe('Trefferquote je Wdh.', a.trefferquote, b.trefferquote, wilson(a.korrekt, a.wahr), wilson(b.korrekt, b.wahr), b.wahr)
        const na = alt.negativ?.[h]?.gesamt, nb = neu.negativ?.[h]?.gesamt
        if (na && nb) reihe('Fehlzählrate Negative', na.fehlzaehlrate, nb.fehlzaehlrate, na.wilson, nb.wilson, nb.faelle)
      }
    }
    const v = ctx.altNeu.filter((e) => /r12-19|R12\.19/i.test(`${e.bericht || ''} ${e.alt_stand || ''}`))
    const x = v.filter((e) => e.alt_stand).map((e) => [`${e.paket} · ${e.datensatz} · ${HERKUNFT[e.herkunft] || e.herkunft} · ${KENNZAHLEN[e.kennzahl]?.name || e.kennzahl}`, `${proz(e.alt)} (${e.alt_stand})`, `${proz(e.neu)} (${e.neu_stand})`, `${e.neu - e.alt >= 0 ? '+' : '−'}${dez(Math.abs(e.neu - e.alt) * 100, 1)} Pkt.`, String(e.n), 'KI nicht angegeben'])
    const je = v.filter((e) => !e.alt_stand).map((e) => [`V · ${e.uebung} · ${e.metrik}`, dez(e.alt, 3), dez(e.neu, 3), `${e.neu - e.alt >= 0 ? '+' : '−'}${dez(Math.abs(e.neu - e.alt), 3)}`, String(e.n), '–'])
    const kopf = ['Herkunft · Kennzahl', 'vor R12.19 (090cfa7)', 'aktuell', 'Δ', 'n', 'Unsicherheit']
    const inhalt = []
    inhalt.push(zeilen.length ? einfacheTabelle('Mehrfach-Prüfsatz (R13.20-V), gleiche 2 297 Fälle, Wilson-95-%', kopf, zeilen) : el('p', {}, 'Mehrfach-Prüfsatz: Berichte «vor-r12-19» und «kydon-aktuell» nicht geladen – nicht gemessen.'))
    if (x.length) inhalt.push(einfacheTabelle('MyDeadlift-Verfahren A (R13-X2): vor R12.19 gegen A:R12.19', kopf, x))
    if (je.length) inhalt.push(el('details', {}, el('summary', {}, `je Übung (R13.20-V, ${je.length} Zeilen)`), einfacheTabelle('', kopf, je)))
    karte(ziel, 'Alt/neu: vor R12.19 gegen aktuell',
      'Überlappende Intervalle sind kein Test; der gepaarte Vergleich je Fall steht in r13-20-mehrfach.md §4.1 (real 0/1, real verändert 0/1, synthetisch 7/3 besser/schlechter). Auf realen Daten ohne messbare Änderung, Verbesserung nur synthetisch belegt.',
      ...inhalt)
  }

  function hKarte(ziel, ctx) {
    const ken = ctx.ken
    const h = ctx.zeilen.filter((z) => z.paket === 'H')
    const stand = ken.pakete?.H?.stand
    const erw = (ken.erwartet || []).filter((e) => e.paket === 'H').map((e) => {
      const re = new RegExp(e.muster, 'i')
      const treffer = h.filter((z) => re.test(e.feld === 'architektur' ? z.architektur || '' : e.feld === 'geraet' ? z.geraet || '' : `${z.verfahren} ${z.modell || ''}`))
      return [e.text, treffer.length ? `${treffer.length} Zahlen${stand !== 'fertig' ? ' (vorläufig)' : ''}` : el('span', { class: 'status st-nicht-gemessen' }, 'ausstehend')]
    })
    const gesamt = sortiere(h.filter((z) => z.kennzahl === 'genau1' && z.person === 'alle'))
    karte(ziel, 'Modellvergleich und Hybride (R13.20-H)',
      stand === 'fertig' ? 'Paket H abgeschlossen.' : 'Paket H läuft. Vorhandene Zahlen sind Zwischenstände aus den H-Berichten (Feld «art»); alles andere bleibt «ausstehend», bis H liefert.',
      einfacheTabelle('Erwartete Ausgaben von H', ['Ausgabe', 'Stand'], erw),
      gesamt.length ? vergleichsTabelle(ken, gesamt, 'H: genau 1 gezählt, alle Personen der Stichprobe', '', grundlinienIndex(ctx.zeilen)) : el('p', {}, 'Noch keine Modellzahlen von H: ausstehend.'))
  }

  function rechteKarte(ziel, ctx) {
    const ken = ctx.ken
    const nutzung = new Map()
    for (const z of ctx.zeilen) {
      const r = rechte(ken, z.modell)
      if (r) nutzung.set(r.modell, (nutzung.get(r.modell) || 0) + 1)
    }
    karte(ziel, 'Rechtslage der Modelle (R13.21-R)', 'Keine Rechtsberatung. Wiedergabe der Primärquellen; Entscheidung K2 beim Betreiber. Verfahren aus mehreren Bausteinen tragen die strengste Stufe.',
      einfacheTabelle('Modelle und kommerzielle Nutzbarkeit', ['Modell', 'Stufe', 'Begründung', 'Quelle', 'Zahlen im Vergleich'],
        (ken.modellrechte || []).map((r) => [r.modell, abzeichen(STUFE[r.stufe] || r.stufe, `stufe-${r.stufe}`), r.text, r.quelle, String(nutzung.get(r.modell) || 0)])))
  }

  function nichtKarte(ziel, ctx) {
    const d = el('details', {}, el('summary', {}, `${ctx.nichtImVergleich.length} Berichte nicht im Vergleich (Grund je Datei)`),
      einfacheTabelle('', ['Datei', 'Art', 'Grund'], ctx.nichtImVergleich.map((x) => [x.datei, x.art || '–', x.grund])))
    karte(ziel, 'Nicht im Vergleich', 'Nichts davon wird geschätzt oder ergänzt.', d)
  }

  // ------------------------------------------------------------ Hauptansicht mit Filtern

  const ANSICHTEN = {
    herkunft: { name: 'je Herkunft', gruppe: herkunftText, ohne: '', zeige: (z) => (z.ebene === 'gesamt' || z.ebene === 'quelle') && !z.sammel },
    datensatz: { name: 'je Datensatz', gruppe: (z) => z.datensatz || 'nicht angegeben', ohne: 'datensatz', zeige: (z) => (z.ebene === 'gesamt' || z.ebene === 'quelle') && !z.sammel },
    person: { name: 'je Person', gruppe: (z) => `Person ${z.person}`, ohne: 'person', zeige: (z) => z.ebene === 'person' },
    uebung: { name: 'je Übung/Regel', gruppe: (z) => z.uebung || (z.regel ? `Regel ${z.regel}` : 'ohne Angabe'), ohne: 'uebung', zeige: (z) => ['uebung', 'regel', 'kategorie'].includes(z.ebene) || (z.ebene === 'gesamt' && !!(z.uebung || z.regel)) },
    fehler: { name: 'je Fehlerkategorie', gruppe: (z) => FEHLER[z.fehlerkategorie] || 'ohne Kategorie', ohne: '', zeige: (z) => !!z.fehlerkategorie && ['gesamt', 'perspektive', 'quelle'].includes(z.ebene) && !z.sammel },
    aufwand: { name: 'Rechenaufwand', gruppe: (z) => z.datensatz || 'ohne Angabe', ohne: 'datensatz', zeige: (z) => ['ms_bild', 'fps', 'heap_mb_je_min'].includes(z.kennzahl) },
  }

  function hauptKarte(ziel, ctx) {
    const ken = ctx.ken
    const sel = (label, optionen, wert) => {
      const s = el('select', { 'aria-label': label }, ...optionen.map(([v, t]) => el('option', { value: v }, t)))
      s.value = wert
      return el('label', {}, `${label} `, s)
    }
    const kzVorhanden = Object.keys(KENNZAHLEN).filter((k) => ctx.zeilen.some((z) => z.kennzahl === k))
    const ansicht = sel('Ansicht', Object.entries(ANSICHTEN).map(([k, a]) => [k, a.name]), 'herkunft')
    const kennzahl = sel('Kennzahl', [[HAUPT, 'exakt gezählt (Satz bzw. Einzelvideo)'], ['', 'alle Kennzahlen'], ...kzVorhanden.map((k) => [k, KENNZAHLEN[k].name])], HAUPT)
    const pakete = [...new Set(ctx.zeilen.map((z) => z.paket))].sort()
    const paket = sel('Paket', [['', 'alle'], ...pakete.map((p) => [p, p])], '')
    const herk = [...new Set(ctx.zeilen.map(herkunftSchluessel))]
    const herkunft = sel('Herkunft', [['', 'alle'], ...herk.map((h) => [h, herkunftText({ herkunft: h.split('|')[0] === '–' ? '' : h.split('|')[0], evidenz: h.split('|')[1] })])], '')
    const suche = el('input', { type: 'search', placeholder: 'Verfahren enthält …', 'aria-label': 'Verfahren suchen' })
    const ebenen = el('input', { type: 'checkbox', 'aria-label': 'alle Aufschlüsselungen zeigen' })
    const ausgabe = el('div', { id: 'vergleich-tabellen' })
    const zaehler = el('p', { class: 'unter', role: 'status' })
    const s = (l) => l.querySelector('select')
    function zeichne() {
      const a = ANSICHTEN[s(ansicht).value]
      const kz = s(kennzahl).value
      const kzRe = kz ? new RegExp(`^(${kz})$`) : null
      const text = suche.value.trim().toLowerCase()
      const sicht = ctx.zeilen.filter((z) =>
        (ebenen.checked || a.zeige(z)) &&
        (a === ANSICHTEN.aufwand || !kzRe || kzRe.test(z.kennzahl)) &&
        (!s(paket).value || z.paket === s(paket).value) &&
        (!s(herkunft).value || herkunftSchluessel(z) === s(herkunft).value) &&
        (!text || `${z.verfahren} ${z.modell || ''}`.toLowerCase().includes(text)))
      const gruppen = new Map()
      for (const z of sicht) {
        const g = a.gruppe(z)
        if (!gruppen.has(g)) gruppen.set(g, [])
        gruppen.get(g).push(z)
      }
      const glIdx = grundlinienIndex(ctx.zeilen)
      zaehler.textContent = `${sicht.length} Zahlen in ${gruppen.size} Gruppen (von ${ctx.zeilen.length})`
      ausgabe.replaceChildren(...(gruppen.size ? [...gruppen.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([g, z]) => vergleichsTabelle(ken, sortiere(z), `${a.name.replace(/^je /, '')}: ${g}`, a.ohne, glIdx)) : [el('p', {}, 'Keine Zahlen für diese Auswahl – nicht gemessen.')]))
    }
    for (const x of [ansicht, kennzahl, paket, herkunft]) s(x).addEventListener('change', zeichne)
    suche.addEventListener('input', zeichne)
    ebenen.addEventListener('change', zeichne)
    karte(ziel, 'Vergleich aller Verfahren',
      'Jede Zahl mit n, 95-%-Intervall (Art angegeben), Herkunft und Evidenz, Abstimmung und Modellrechten. Grundlinien stehen in derselben Tabelle (Kennzeichen «Grundlinie», Quadrat statt Punkt); «Δ» vergleicht mit der besten Grundlinie auf denselben Daten. Balken: Punkt = Wert, dicke Linie = KI, dünne Linie = Bootstrap über Personen, senkrechte Linie = Ziel.',
      el('div', { class: 'filter' }, ansicht, kennzahl, paket, herkunft, suche, el('label', {}, ebenen, ' alle Aufschlüsselungen')),
      zaehler, ausgabe)
    zeichne()
  }

  function zeichneVergleich(berichte, ziel) {
    const ctx = lies(berichte)
    ziel.replaceChildren()
    if (!ctx.ken.pakete || !Object.keys(ctx.ken.pakete).length)
      ziel.append(el('p', { class: 'hinweis' }, 'Kennzeichnung (r13-20d-kennzeichnung.json) nicht gefunden: Paketstand, Modellrechte und Ziele fehlen.'))
    paketKarte(ziel, ctx)
    zielKarte(ziel, ctx)
    hauptKarte(ziel, ctx)
    altNeuKarte(ziel, ctx)
    hKarte(ziel, ctx)
    rechteKarte(ziel, ctx)
    nichtKarte(ziel, ctx)
    return ctx
  }

  window.R13Vergleich = { zeichne: zeichneVergleich, lies, wilson }
})()
