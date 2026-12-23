import { isChunkLoadError } from './chunkError'

/**
 * Lädt jeden nachgeladenen Baustein der gebauten App. `scripts/nachladen.ts` setzt
 * das an die Stelle von Vites eigenem Vorabladen: für jedes `import()` in `src`,
 * ohne dass die Stelle davon weiss.
 *
 * DER FEHLER, DEN DAS BEHEBT: scheitert ein `import()` oder ein `modulepreload` am
 * Netz, merkt sich der Browser das bis zum Neuladen. Gemessen (Leitung gekappt,
 * dann wieder da): Chrome 151, Firefox 153 und WebKit 26.5; Chrome 159 nicht mehr.
 * Jeder spätere Versuch scheiterte, auch mit Netz: kein Abgleich, kein Rückzug
 * einer Freigabe, bis jemand die App neu lud. Es genügt, dass ein gemeinsamer Teil
 * für einen ganz anderen Bildschirm nicht ankam.
 *
 * DARUM ERST HOLEN, DANN LADEN. Ein gescheitertes `fetch()` hinterlässt nichts. Was
 * geholt ist, liegt im Zwischenspeicher des Browsers, `import()` nimmt es von dort.
 *
 * KEINE GEÄNDERTE ADRESSE (`datei.js?n=1`) als Ausweg. Sie wäre eine zweite Ausgabe
 * des Moduls mit eigenem Zustand; sie hilft nicht, wenn ein Teil des Bausteins
 * fehlte; und der Bau kürzt die Namen der Exporte, die nur die ursprüngliche
 * `import()`-Stelle zurückübersetzt. Offen bleibt der Augenblick zwischen Holen und
 * Laden: reisst die Leitung genau dort, hilft in WebKit nur das Neuladen.
 */

/** Angekommen oder unterwegs. Ein Fehlschlag bleibt hier nicht stehen. */
const geholt = new Map<string, Promise<void>>()

/**
 * Beim Verlassen der Seite bricht der Browser laufende `fetch()` ab. Das ist kein
 * Fehlschlag: Die Fehleransicht (`routes/RouteError.tsx`) lüde neu und unterbräche
 * den Weg hinaus. Darum wartet der Baustein hier. Geht die Seite, endet das Warten
 * nie; bleibt sie doch (ein Download, ein abgebrochener Weg), wird neu geholt.
 *
 * Gemessen in WebKit, 80 Durchläufe: ohne das kam 18-mal ein Neuladen dazwischen.
 *
 * `beforeunload` kennt nicht jedes iPhone, das Ereignis `navigate` nicht jeder
 * ältere Browser: darum beide.
 */
const ABSCHIED_MS = 5_000
const AUGENBLICK_MS = 200
/** So lange darf eine Datei stillstehen. Eine langsame Leitung liefert weiter und ist nicht gemeint. */
const STILLE_MS = 30_000
let abschied = -Infinity
if (typeof window !== 'undefined') {
  const geht = () => { abschied = performance.now() }
  window.addEventListener('beforeunload', geht)
  ;(window as { navigation?: EventTarget }).navigation?.addEventListener('navigate', (e) => {
    const { destination, downloadRequest } = e as Event & { destination?: { sameDocument?: boolean }; downloadRequest?: unknown }
    if (destination?.sameDocument === false && downloadRequest == null) geht()
  })
}
const gehtGerade = () => performance.now() - abschied < ABSCHIED_MS
const warten = (ms: number) => new Promise<void>((da) => setTimeout(da, ms))

const fehler = (adresse: string) => new TypeError(`Failed to fetch dynamically imported module: ${adresse}`)

function einmal(adresse: string, holen: () => Promise<void>): Promise<void> {
  const da = geholt.get(adresse)
  if (da) return da
  const neu = holen().catch((e: unknown) => {
    geholt.delete(adresse)
    throw e
  })
  geholt.set(adresse, neu)
  return neu
}

const istSkript = (antwort: Response) => /javascript/.test(antwort.headers.get('content-type') ?? '')

/**
 * Eine schlechte Antwort bliebe liegen: im Browser ein Jahr (`_headers` gilt auch für das 404),
 * die Startseite an Stelle des Skripts auch im Vorrat des Service Workers.
 * Darum an beiden vorbei holen und, was stimmt, in den Vorrat zurücklegen.
 */
async function frisch(adresse: string, signal: AbortSignal): Promise<Response> {
  const vorrat: Cache[] = []
  if ('caches' in window)
    for (const name of await caches.keys()) {
      const c = await caches.open(name)
      if (await c.delete(adresse)) vorrat.push(c)
    }
  const antwort = await fetch(adresse, { cache: 'reload', signal })
  if (antwort.ok && istSkript(antwort)) for (const c of vorrat) await c.put(adresse, antwort.clone())
  return antwort
}

/**
 * Reisst ein einzelner Abruf ab, folgt gleich ein zweiter: sonst stünde die App bis zum
 * nächsten Anlass (`nachladen.ts`) in der Ausweichsprache oder mit der Fehleransicht da.
 * Nicht nach Stillstand oder falschem Inhalt, dort wurde schon gewartet oder neu geholt,
 * und nicht ohne Netz.
 */
async function skript(adresse: string, nochmal = true): Promise<void> {
  // Das Startpaket läuft schon.
  if (document.querySelector(`script[src="${adresse}"]`)) return
  // Eine hängende Leitung meldet nie einen Fehler: ohne Grenze gäbe es keinen zweiten Versuch.
  const halt = new AbortController()
  let uhr: number | undefined
  const lebt = () => {
    clearTimeout(uhr)
    uhr = window.setTimeout(() => halt.abort(), STILLE_MS)
  }
  lebt()
  let falsch = false
  try {
    let antwort = await fetch(adresse, { signal: halt.signal })
    // Die Datei fehlte einmal, etwa zwischen zwei Auslieferungen: Das hat sich der Browser vielleicht nur gemerkt.
    if (!antwort.ok || !istSkript(antwort)) antwort = await frisch(adresse, halt.signal)
    falsch = !antwort.ok || !istSkript(antwort)
    if (falsch) throw fehler(adresse)
    const leser = antwort.body?.getReader()
    do lebt()
    while (leser && !(await leser.read()).done)
    return
  } catch {
    if (!nochmal || falsch || halt.signal.aborted || navigator.onLine === false) throw fehler(adresse)
  } finally {
    clearTimeout(uhr)
  }
  await warten(AUGENBLICK_MS)
  return skript(adresse, false)
}

function stil(adresse: string, nochmal = true): Promise<void> {
  if (document.querySelector(`link[rel="stylesheet"][href="${adresse}"]`)) return Promise.resolve()
  return new Promise((da, weg) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.crossOrigin = ''
    link.href = adresse
    link.onload = () => da()
    link.onerror = () => {
      link.remove()
      const aus = () => weg(new Error(`Unable to preload CSS for ${adresse}`))
      if (!nochmal) return aus()
      // Auch hier kann ein gemerktes 404 dahinterstecken (`frisch`).
      fetch(adresse, { cache: 'reload' }).then((r) => (r.ok ? stil(adresse, false).then(da, weg) : aus()), aus)
    }
    document.head.append(link)
  })
}

/** `teile`: alle Dateien des Bausteins aus der Bauliste, er selbst zuerst. */
export async function ladeBaustein<T>(modul: () => Promise<T>, teile: readonly string[] = []): Promise<T> {
  try {
    return await versuch(modul, teile)
  } catch (e) {
    if (!isChunkLoadError(e)) throw e
    // Der Abbruch kann vor dem Ereignis ankommen, das ihn erklärt.
    await warten(AUGENBLICK_MS)
    if (!gehtGerade()) throw e
    await warten(ABSCHIED_MS)
    return ladeBaustein(modul, teile)
  }
}

async function versuch<T>(modul: () => Promise<T>, teile: readonly string[] = []): Promise<T> {
  const adressen = teile.map((t) => `/${t}`)
  await Promise.all(adressen.map((a) => einmal(a, () => (a.endsWith('.css') ? stil(a) : skript(a)))))
  try {
    return await modul()
  } catch (e) {
    // Womöglich ist das Geholte nicht mehr da: der nächste Versuch holt von vorn.
    if (isChunkLoadError(e)) for (const a of adressen) geholt.delete(a)
    throw e
  }
}
