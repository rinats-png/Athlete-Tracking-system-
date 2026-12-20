/**
 * Gerät, Browser, Betriebssystem und Kameraspur für den Echtgeräte-Prüfmodus
 * (R12.17) und den Kameramodus (R12.5).
 *
 * Woher die Angaben kommen:
 * - `navigator.userAgentData` (Chrome, Edge, Android): Modell, Fassung des
 *   Betriebssystems und des Browsers über `getHighEntropyValues`. Das ist der
 *   einzige Weg zum Modell: Chrome kürzt den User-Agent seit 2023 auf
 *   «Android 10; K» (eingefrorene Angaben).
 * - Rückfall `navigator.userAgent` (Safari, Firefox): `parseUserAgent`. Auf
 *   iOS nennt Safari kein Modell; iPadOS meldet sich als Mac (erkannt über
 *   Touchpunkte).
 * - Kamera: `MediaStreamTrack.getSettings()` (tatsächlich gelieferte
 *   Auflösung und Bildrate) und `getCapabilities()` (was die Kamera könnte;
 *   fehlt in älteren Safari-Fassungen).
 *
 * DATENSCHUTZ: alles bleibt auf dem Gerät. Keine Geräte-Kennung (`deviceId`,
 * `groupId`) wird übernommen; ausgegeben wird nur, was zur Einordnung einer
 * Messung nötig ist. Nichts wird von selbst verschickt.
 *
 * `parseUserAgent` ist rein (prüfbar ohne Browser); die übrigen Funktionen
 * lesen den Browser, aber erst beim Aufruf.
 */

export type Platform = 'android' | 'ios' | 'ipados' | 'macos' | 'windows' | 'linux' | 'chromeos' | 'other'
export type BrowserName = 'chrome' | 'safari' | 'firefox' | 'edge' | 'samsung' | 'other'

export interface ParsedAgent {
  platform: Platform
  osVersion: string | null
  model: string | null
  browser: BrowserName
  browserVersion: string | null
  mobile: boolean
  /** Der User-Agent ist gekürzt (Chrome «Android 10; K»): Fassung und Modell daraus sind nicht echt. */
  reduced: boolean
}

/** User-Agent lesen (Rückfall ohne `userAgentData`). `touchPoints` trennt iPad von Mac. */
export function parseUserAgent(ua: string, touchPoints = 0): ParsedAgent {
  let platform: Platform = 'other'
  let osVersion: string | null = null
  let model: string | null = null
  let reduced = false
  const android = /Android\s+([\d.]+)?(?:;\s*([^;)]+))?/.exec(ua)
  const ios = /(iPhone|iPad|iPod).*?OS\s+([\d_]+)/.exec(ua)
  if (android) {
    platform = 'android'
    osVersion = android[1] ?? null
    const m = android[2]?.trim() ?? null
    // «K» ist der eingefrorene Platzhalter von Chrome; «wv» ist WebView.
    if (m === 'K') reduced = true
    model = m && m !== 'K' && m !== 'wv' && !/^[a-z]{2}(-[a-z]{2})?$/i.test(m) ? m.replace(/\s+Build\/.*$/, '') : null
    if (reduced) {
      osVersion = null
      model = null
    }
  } else if (ios) {
    platform = ios[1] === 'iPad' ? 'ipados' : 'ios'
    osVersion = ios[2].replace(/_/g, '.')
    model = ios[1]
  } else if (/Macintosh|Mac OS X/.test(ua)) {
    const v = /Mac OS X\s+([\d_.]+)/.exec(ua)
    if (touchPoints > 1) {
      // iPadOS ab 13 gibt sich als Mac aus; die Fassung steht dann nur bei «Version/».
      platform = 'ipados'
      model = 'iPad'
      osVersion = /Version\/([\d.]+)/.exec(ua)?.[1] ?? null
    } else {
      platform = 'macos'
      osVersion = v ? v[1].replace(/_/g, '.') : null
    }
  } else if (/CrOS/.test(ua)) platform = 'chromeos'
  else if (/Windows NT\s+([\d.]+)/.test(ua)) {
    platform = 'windows'
    osVersion = /Windows NT\s+([\d.]+)/.exec(ua)?.[1] ?? null
  } else if (/Linux/.test(ua)) platform = 'linux'

  let browser: BrowserName = 'other'
  let browserVersion: string | null = null
  const pick = (re: RegExp) => re.exec(ua)?.[1] ?? null
  if (/SamsungBrowser\//.test(ua)) {
    browser = 'samsung'
    browserVersion = pick(/SamsungBrowser\/([\d.]+)/)
  } else if (/Edg(A|iOS)?\//.test(ua)) {
    browser = 'edge'
    browserVersion = pick(/Edg(?:A|iOS)?\/([\d.]+)/)
  } else if (/(Firefox|FxiOS)\//.test(ua)) {
    browser = 'firefox'
    browserVersion = pick(/(?:Firefox|FxiOS)\/([\d.]+)/)
  } else if (/(Chrome|CriOS)\//.test(ua)) {
    browser = 'chrome'
    browserVersion = pick(/(?:Chrome|CriOS)\/([\d.]+)/)
  } else if (/Safari\//.test(ua) && /Version\//.test(ua)) {
    browser = 'safari'
    browserVersion = pick(/Version\/([\d.]+)/)
  }
  const mobile = /Mobile|Android|iPhone|iPod/.test(ua) || platform === 'ipados'
  return { platform, osVersion, model, browser, browserVersion, mobile, reduced }
}

export interface DeviceInfo extends ParsedAgent {
  /** Herkunft der Angaben. */
  source: 'userAgentData' | 'userAgent'
  userAgent: string
  cores: number | null
  memoryGb: number | null
  screen: { width: number; height: number; dpr: number } | null
  /** Als installierte App geöffnet (Startbildschirm). */
  standalone: boolean
  secureContext: boolean
  /** Grafikkarte laut WebGL (falls der Browser sie nennt). */
  gpu: string | null
  features: {
    getUserMedia: boolean
    videoFrameCallback: boolean
    offscreenCanvas: boolean
    webgl2: boolean
    worker: boolean
    wakeLock: boolean
    shareFiles: boolean
  }
}

type UaData = {
  mobile?: boolean
  platform?: string
  getHighEntropyValues?: (hints: string[]) => Promise<{ platform?: string; platformVersion?: string; model?: string; fullVersionList?: { brand: string; version: string }[]; mobile?: boolean }>
}

function platformFromUaData(p: string | undefined): Platform | null {
  switch ((p ?? '').toLowerCase()) {
    case 'android':
      return 'android'
    case 'ios':
      return 'ios'
    case 'macos':
      return 'macos'
    case 'windows':
      return 'windows'
    case 'linux':
      return 'linux'
    case 'chrome os':
    case 'chromeos':
      return 'chromeos'
    default:
      return null
  }
}

function browserFromBrands(list: { brand: string; version: string }[] | undefined): { browser: BrowserName; version: string | null } | null {
  if (!list) return null
  const find = (re: RegExp) => list.find((b) => re.test(b.brand))
  const hit = find(/Edge/i) ?? find(/Samsung/i) ?? find(/Google Chrome/i) ?? find(/^Chromium$/i)
  if (!hit) return null
  const browser: BrowserName = /Edge/i.test(hit.brand) ? 'edge' : /Samsung/i.test(hit.brand) ? 'samsung' : 'chrome'
  return { browser, version: hit.version }
}

function webglRenderer(): { gpu: string | null; webgl2: boolean } {
  try {
    const c = document.createElement('canvas')
    const gl2 = c.getContext('webgl2')
    const gl = (gl2 ?? c.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return { gpu: null, webgl2: false }
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { gpu: gpu || null, webgl2: gl2 != null }
  } catch {
    return { gpu: null, webgl2: false }
  }
}

/** Gerät lesen. Mit `userAgentData` asynchron (hohe Genauigkeit nur auf Anfrage). */
export async function readDeviceInfo(): Promise<DeviceInfo> {
  const ua = navigator.userAgent
  const parsed = parseUserAgent(ua, navigator.maxTouchPoints ?? 0)
  let out: ParsedAgent = parsed
  let source: DeviceInfo['source'] = 'userAgent'
  const uaData = (navigator as Navigator & { userAgentData?: UaData }).userAgentData
  if (uaData?.getHighEntropyValues) {
    try {
      const h = await uaData.getHighEntropyValues(['platform', 'platformVersion', 'model', 'fullVersionList'])
      const b = browserFromBrands(h.fullVersionList)
      out = {
        platform: platformFromUaData(h.platform ?? uaData.platform) ?? parsed.platform,
        osVersion: h.platformVersion || parsed.osVersion,
        model: h.model || parsed.model,
        browser: b?.browser ?? parsed.browser,
        browserVersion: b?.version ?? parsed.browserVersion,
        mobile: h.mobile ?? uaData.mobile ?? parsed.mobile,
        reduced: false,
      }
      source = 'userAgentData'
    } catch {
      // Rückfall: was der User-Agent sagt.
    }
  }
  const nav = navigator as Navigator & { deviceMemory?: number; wakeLock?: unknown }
  const { gpu, webgl2 } = webglRenderer()
  let shareFiles = false
  try {
    shareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'probe.json', { type: 'application/json' })] })
  } catch {
    shareFiles = false
  }
  return {
    ...out,
    source,
    userAgent: ua,
    cores: navigator.hardwareConcurrency || null,
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    screen: typeof screen !== 'undefined' ? { width: screen.width, height: screen.height, dpr: window.devicePixelRatio || 1 } : null,
    standalone: window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    secureContext: window.isSecureContext,
    gpu,
    features: {
      getUserMedia: !!navigator.mediaDevices?.getUserMedia,
      videoFrameCallback: typeof HTMLVideoElement !== 'undefined' && 'requestVideoFrameCallback' in HTMLVideoElement.prototype,
      offscreenCanvas: typeof OffscreenCanvas !== 'undefined',
      webgl2,
      worker: typeof Worker !== 'undefined',
      wakeLock: 'wakeLock' in nav,
      shareFiles,
    },
  }
}

/** Was die Kameraspur tatsächlich liefert und was sie könnte (ohne Kennungen). */
export interface TrackInfo {
  label: string | null
  facingMode: string | null
  width: number | null
  height: number | null
  frameRate: number | null
  resizeMode: string | null
  capabilities: {
    width: { min?: number; max?: number } | null
    height: { min?: number; max?: number } | null
    frameRate: { min?: number; max?: number } | null
    facingMode: string[] | null
    zoom: { min?: number; max?: number } | null
  } | null
}

type Range = { min?: number; max?: number }
const range = (v: unknown): Range | null => (v && typeof v === 'object' ? { min: (v as Range).min, max: (v as Range).max } : null)

export function readTrackInfo(track: MediaStreamTrack | null | undefined): TrackInfo | null {
  if (!track) return null
  const s = track.getSettings?.() ?? {}
  let caps: Record<string, unknown> | null = null
  try {
    caps = (track.getCapabilities?.() as Record<string, unknown> | undefined) ?? null
  } catch {
    caps = null
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    // Bezeichnung der Kamera (z. B. «camera2 0, facing back»): nur nach Freigabe gefüllt.
    label: track.label || null,
    facingMode: typeof s.facingMode === 'string' ? s.facingMode : null,
    width: num(s.width),
    height: num(s.height),
    frameRate: num(s.frameRate),
    resizeMode: typeof (s as { resizeMode?: unknown }).resizeMode === 'string' ? (s as { resizeMode: string }).resizeMode : null,
    capabilities: caps
      ? {
          width: range(caps.width),
          height: range(caps.height),
          frameRate: range(caps.frameRate),
          facingMode: Array.isArray(caps.facingMode) ? (caps.facingMode as string[]) : null,
          zoom: range(caps.zoom),
        }
      : null,
  }
}
