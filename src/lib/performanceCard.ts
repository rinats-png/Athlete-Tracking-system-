/**
 * Die Karte zum Weitergeben.
 *
 * Gezeichnet auf ein Canvas und nicht als Bildschirmfoto: das Ergebnis ist
 * eine Datei, die jemand verschicken kann, in immer derselben Grösse und
 * ohne die Bedienelemente der App. Das Format ist 1080 × 1350 — das
 * Hochformat, das in einem Feed ohne Beschnitt steht.
 *
 * WAS DRAUFSTEHT, UND WARUM: das Profil als Radar, weil ein Radar in einer
 * Sekunde sagt, was fünf Zahlen in zehn sagen; die belegten Veränderungen
 * des Jahres mit Vorzeichen, weil die Karte sonst nur ein Zustand ist und
 * kein Weg; ein Satz, der das Jahr zusammenfasst — und immer die beiden
 * Zeilen, die die Karte hübscher machte wegzulassen: die Abdeckung neben
 * der Zahl, und dass es keine medizinische Aussage ist (§82). Eine Karte
 * ohne diese beiden Zeilen wandert durch einen Gruppenchat und wird dort zu
 * etwas, das sie nicht ist.
 *
 * Kein Name, kein Geburtsdatum, kein Verein: die Karte trägt Leistungswerte,
 * keine Personendaten (§50). Wer sie verschickt, weiss selbst, um wen es
 * geht.
 */
import signetSvg from '@/assets/brand/signet.svg?raw'
import wortmarkeSvg from '@/assets/brand/wortmarke.svg?raw'
import type { AppLocale } from '@/i18n/locales'

export interface CardAxis {
  label: string
  /** 0–100 oder null, wenn die Achse nicht belegt ist. Null bleibt eine Lücke. */
  score: number | null
}

export interface CardChange {
  label: string
  /** Fertiger Text der Veränderung: Prozent, sonst die Differenz mit Einheit. */
  change: string
  /** In die bessere Richtung. */
  up: boolean
  /** Länge des Balkens; null, wo Prozent nichts bedeuten — dann ohne Balken. */
  percent: number | null
  /** Null: die übliche Schwankung ist unbekannt, es gibt kein Urteil (Regel 7). */
  proven: boolean | null
}

export interface CardContent {
  title: string
  /** Kleine Zeile unter dem Titel — meist das Jahr. */
  subtitle: string
  /** Wie viele Achsen gemessen sind. Kein Gesamtwert: Achsen stehen einzeln. */
  coverage: string
  /** Namen der gemessenen Achsen: stehen statt des Netzes, solange keine Achse eingestuft ist. */
  measured?: string[]
  axes: CardAxis[]
  changes: CardChange[]
  /** Ein Satz, der das Jahr zusammenfasst. */
  sentence: string
  footer: string
  caveat: string
  /** Beschriftungen der beiden Spalten unter den Veränderungen. */
  labels: { proven: string; withinNoise: string; open: string; profile: string; changes: string }
  /** Sprache der Zahlen (Vorzeichen, Dezimalzeichen); ohne Angabe Deutsch. */
  locale?: AppLocale
}

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350

/* Die Karte wird gezeichnet, nicht gestylt — deshalb stehen die Farben hier
   als Werte. Es sind die Töne der hellen Fassung (Marke 17B, theme.css):
   heller Grund, dunkle Schrift, das tiefe Grün der Diagrammreihe. Die
   Karte ist immer hell, auch wenn die App dunkel steht: sie wird
   weitergegeben und oft gedruckt (docs/redesign.md R6 Punkt 8). */
const INK = '#212A25'
const INK_SECONDARY = '#3F4A43'
const MUTED = '#535E57'
const PAPER = '#F4F4EF'
const SURFACE = '#FFFFFF'
const LINE = '#E1E5DD'
const GRID = '#E9EBE5'
const ACCENT = '#16733E'
const ACCENT_GLOW = '#82BE59'
const GOOD = '#13542C'
const CRITICAL = '#80202B'

/* Dieselbe Schriftlogik wie in theme.css: die Anzeige-Schrift ist eine
   Kondensschrift, Zahlen laufen in Mono. Ist die Schrift auf dem Gerät nicht
   vorhanden, greift die Rückfallebene — die Karte bleibt lesbar. */
const DISPLAY = '"Inter Variable", Inter, ui-rounded, system-ui, sans-serif'
const BODY = '"Inter Variable", Inter, ui-rounded, system-ui, sans-serif'
const MONO = '"Inter Variable", Inter, ui-rounded, system-ui, sans-serif'

export function drawPerformanceCard(canvas: HTMLCanvasElement, content: CardContent): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height
  const m = 72 // Rand

  // Grund: Nebel mit einem silbrigen Aufblühen oben — nie eine flache Farbe.
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, w, h)
  const glow = ctx.createRadialGradient(w / 2, h * 0.12, 0, w / 2, h * 0.12, w * 0.7)
  glow.addColorStop(0, 'rgba(255,255,255,0.85)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Kopfzeile: Untertitel links, Marke 17B rechts.
  ctx.fillStyle = MUTED
  ctx.font = `500 22px ${MONO}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('[ ' + content.subtitle + ' ]', m, m + 18)
  drawBrand(ctx, w - m, m - 8, 34)

  // Titel.
  ctx.fillStyle = INK
  ctx.font = `700 64px ${DISPLAY}`
  ctx.fillText(fit(ctx, content.title, w - 2 * m), m, m + 96)

  // Links die Abdeckung in Worten, rechts die Achsen. Keine Gesamtzahl.
  const profileTop = m + 150
  ctx.fillStyle = INK
  ctx.font = `600 38px ${DISPLAY}`
  // Ohne eine einzige eingestufte Achse wäre das Netz leer: dann stehen die Namen da.
  const radar = content.axes.some((a) => a.score != null)
  wrap(ctx, content.coverage, m, profileTop + (radar ? 110 : 40), radar ? w / 2 - m : w - 2 * m, 50)

  // Radar rechts daneben.
  // Weit genug von der rechten Kante, dass auch eine lange Achsenbeschriftung
  // rechts davon noch in den Rahmen passt.
  if (radar) drawRadar(ctx, { cx: w - m - 250, cy: profileTop + 120, r: 150 }, content.axes)
  else if (content.measured?.length) {
    ctx.fillStyle = INK_SECONDARY
    ctx.font = `400 26px ${BODY}`
    wrap(ctx, content.measured.join(' · '), m, profileTop + 92, w - 2 * m, 38, 3)
  }

  // Trennlinie.
  const changesTop = profileTop + (radar ? 330 : 210)
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(m, changesTop)
  ctx.lineTo(w - m, changesTop)
  ctx.stroke()

  // Veränderungen des Jahres: Beschriftung, Balken, Zahl.
  ctx.fillStyle = MUTED
  ctx.font = `600 18px ${DISPLAY}`
  drawTracked(ctx, content.labels.changes.toUpperCase(), m, changesTop + 40, 0.14)

  const rows = content.changes.slice(0, 6)
  let y = changesTop + 90
  const barX = m + 300
  const barW = w - m - barX - 140
  const maxPercent = Math.max(10, ...rows.map((r) => Math.abs(r.percent ?? 0)))
  if (rows.length === 0) {
    ctx.fillStyle = INK_SECONDARY
    ctx.font = `400 24px ${BODY}`
    ctx.fillText(content.sentence ? '' : '', m, y)
  }
  for (const row of rows) {
    ctx.fillStyle = INK
    ctx.font = `500 24px ${BODY}`
    ctx.fillText(fit(ctx, row.label, barX - m - 20), m, y)

    // Nullachse in der Mitte des Balkenfeldes; Richtung über Vorzeichen UND Farbe.
    const zero = barX + barW / 2
    const len = (Math.abs(row.percent ?? 0) / maxPercent) * (barW / 2)
    // Gefüllt: über der Schwankung. Grau: innerhalb. Nur Umriss: noch kein Urteil möglich.
    ctx.fillStyle = row.proven ? (row.up ? GOOD : CRITICAL) : row.proven === null ? SURFACE : GRID
    ctx.fillRect(row.up ? zero : zero - len, y - 16, len, 16)
    if (row.proven === null && len > 0) {
      ctx.strokeStyle = MUTED
      ctx.strokeRect(row.up ? zero : zero - len, y - 16, len, 16)
    }
    ctx.fillStyle = LINE
    ctx.fillRect(zero, y - 22, 1, 28)

    ctx.fillStyle = row.proven ? INK : MUTED
    ctx.font = `600 24px ${MONO}`
    ctx.textAlign = 'right'
    ctx.fillText(row.change, w - m, y)
    ctx.textAlign = 'left'
    y += 52
  }
  if (rows.length > 0) {
    ctx.fillStyle = MUTED
    ctx.font = `400 18px ${BODY}`
    // Nur was auf der Karte vorkommt, steht in der Legende.
    const legend = [
      ...(rows.some((r) => r.proven === true) ? [`■ ${content.labels.proven}`] : []),
      ...(rows.some((r) => r.proven === false) ? [`▪ ${content.labels.withinNoise}`] : []),
      ...(rows.some((r) => r.proven === null) ? [`▢ ${content.labels.open}`] : []),
    ]
    ctx.fillText(legend.join('   '), m, y + 4)
    y += 40
  }

  // Der Satz — als Fläche, Ebene 2.
  const boxTop = Math.max(y + 20, h - 400)
  // Drei Zeilen: Fortschritt und Rückgang stehen beide im Satz.
  const boxH = 168
  ctx.fillStyle = SURFACE
  ctx.strokeStyle = LINE
  roundRect(ctx, m, boxTop, w - 2 * m, boxH, 16)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = INK
  ctx.font = `500 30px ${BODY}`
  wrap(ctx, content.sentence, m + 32, boxTop + 58, w - 2 * m - 64, 40, 3)

  // Fusszeile: Abdeckung des Jahres, dann der Vorbehalt. Beides bleibt.
  ctx.fillStyle = INK_SECONDARY
  ctx.font = `400 22px ${BODY}`
  ctx.fillText(fit(ctx, content.footer, w - 2 * m), m, h - 130)
  ctx.fillStyle = MUTED
  ctx.font = `400 19px ${BODY}`
  wrap(ctx, content.caveat, m, h - 92, w - 2 * m, 26, 2)

  // Eckklammern — zwei, nicht vier.
  ctx.strokeStyle = ACCENT_GLOW
  ctx.lineWidth = 2
  bracket(ctx, 32, 32, 1, 1)
  bracket(ctx, w - 32, h - 32, -1, -1)
}

function drawRadar(
  ctx: CanvasRenderingContext2D,
  { cx, cy, r }: { cx: number; cy: number; r: number },
  axes: CardAxis[],
): void {
  const n = axes.length
  if (n < 3) return
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n
  const point = (i: number, k: number) => [cx + Math.cos(angle(i)) * r * k, cy + Math.sin(angle(i)) * r * k] as const

  // Raster: drei Ringe, dünn.
  ctx.strokeStyle = GRID
  ctx.lineWidth = 1
  for (const k of [1 / 3, 2 / 3, 1]) {
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const [x, y] = point(i, k)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = point(i, 1)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  // Fläche: nur über belegte Achsen — eine Lücke bleibt eine Lücke, sie wird
  // nicht als Null gezeichnet (§89).
  ctx.fillStyle = 'rgba(94, 116, 112, 0.22)'
  ctx.strokeStyle = ACCENT
  ctx.lineWidth = 2.5
  ctx.beginPath()
  let started = false
  for (let i = 0; i < n; i++) {
    const s = axes[i].score
    if (s == null) {
      started = false
      continue
    }
    const [x, y] = point(i, Math.max(0.04, s / 100))
    if (!started) {
      ctx.moveTo(x, y)
      started = true
    } else ctx.lineTo(x, y)
  }
  if (axes[0].score != null && axes[n - 1].score != null) ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Punkte und Beschriftungen.
  ctx.font = `600 15px ${DISPLAY}`
  for (let i = 0; i < n; i++) {
    const s = axes[i].score
    if (s != null) {
      const [x, y] = point(i, Math.max(0.04, s / 100))
      ctx.fillStyle = ACCENT
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    const [lx, ly] = point(i, 1.2)
    ctx.fillStyle = s == null ? GRID : MUTED
    ctx.textAlign = Math.abs(Math.cos(angle(i))) < 0.2 ? 'center' : Math.cos(angle(i)) > 0 ? 'left' : 'right'
    ctx.fillText(axes[i].label.toUpperCase(), lx, ly + 5)
  }
  ctx.textAlign = 'left'
}

/** Gesperrte Versalien: Zeichen für Zeichen mit festem Abstand gesetzt. */
/** Marke 17B rechtsbündig: Signet und Schriftzug aus den unveränderten Originalen. */
function drawBrand(ctx: CanvasRenderingContext2D, rechts: number, oben: number, hoehe: number): void {
  const k = hoehe / 156
  const wortBreite = hoehe * 3
  const links = rechts - wortBreite - 10 - 194 * k

  ctx.save()
  ctx.translate(links, oben)
  ctx.scale(k, k)
  ctx.translate(240 - 143, 143 - 65)
  ctx.scale(1.26, 1.26)
  ctx.fillStyle = '#16A34A'
  for (const [, cx, cy, r] of signetSvg.matchAll(/cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)) {
    ctx.beginPath()
    ctx.arc(Number(cx), Number(cy), Number(r), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  ctx.save()
  ctx.translate(rechts - wortBreite, oben)
  ctx.scale(hoehe / 64, hoehe / 64)
  ctx.translate(145 - 144, 272 - 271)
  ctx.scale(0.51, 0.51)
  ctx.fillStyle = '#2A2E35'
  ctx.fill(new Path2D(/ d="([^"]+)"/.exec(wortmarkeSvg)![1]), 'evenodd')
  ctx.restore()
}

function drawTracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number): void {
  const size = Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 16)
  const gap = size * tracking
  const total = [...text].reduce((sum, ch) => sum + ctx.measureText(ch).width + gap, 0) - gap
  let cursor = ctx.textAlign === 'right' ? x - total : ctx.textAlign === 'center' ? x - total / 2 : x
  const align = ctx.textAlign
  ctx.textAlign = 'left'
  for (const ch of text) {
    ctx.fillText(ch, cursor, y)
    cursor += ctx.measureText(ch).width + gap
  }
  ctx.textAlign = align
}

/** Kürzt mit Auslassungspunkten, statt aus dem Rahmen zu laufen. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let s = text
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1)
  return `${s.trimEnd()}…`
}

/** Umbruch an Wortgrenzen — ohne ihn liefe der Hinweis aus der Karte. */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 99,
): void {
  let line = ''
  let cursor = y
  let lines = 0
  const words = text.split(' ')
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines++
      if (lines === maxLines) {
        ctx.fillText(fit(ctx, `${line} ${words.slice(i).join(' ')}`, maxWidth), x, cursor)
        return
      }
      ctx.fillText(line, x, cursor)
      line = word
      cursor += lineHeight
    } else {
      line = candidate
    }
  }
  if (line) ctx.fillText(line, x, cursor)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function bracket(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
  const len = 22
  ctx.beginPath()
  ctx.moveTo(x, y + dy * len)
  ctx.lineTo(x, y)
  ctx.lineTo(x + dx * len, y)
  ctx.stroke()
}
