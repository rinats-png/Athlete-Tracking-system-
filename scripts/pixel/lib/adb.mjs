// adb-Zugriff für die Pixel-Messung (R13.22-P): suchen, aufrufen, Ausgaben auswerten.
//
// Nur lokal: adb spricht über das USB-Kabel mit dem Telefon; `adb reverse` und `adb forward` binden
// ausschließlich an localhost. Kein Tunnel, keine Netzfreigabe.
// Die Auswertungsfunktionen (parse…) sind rein und werden in tests/pixelAblauf.spec.ts geprüft.

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const WINDOWS_ORTE = [
  '/mnt/c/platform-tools/adb.exe',
  '/mnt/c/Program Files/platform-tools/adb.exe',
  '/mnt/c/Android/platform-tools/adb.exe',
]

/**
 * Alle brauchbaren adb suchen: KYDON_ADB, `adb`, `adb.exe` (WSL2 → Windows), übliche Windows-Orte.
 * Mehrere sind möglich (unter WSL2 oft ein leeres Linux-adb neben dem adb.exe, das das Telefon sieht) —
 * die Vorprüfung nimmt das erste, das ein Gerät meldet.
 */
export function findeAlleAdb(env = process.env) {
  const kandidaten = [env.KYDON_ADB, 'adb', 'adb.exe', ...WINDOWS_ORTE].filter(Boolean)
  const gefunden = []
  for (const k of kandidaten) {
    if (k.includes('/') && !existsSync(k)) continue
    const r = spawnSync(k, ['version'], { encoding: 'utf8', timeout: 15_000 })
    if (r.status === 0 && /Android Debug Bridge/.test(r.stdout) && !gefunden.some((g) => g.pfad === k)) {
      gefunden.push({ pfad: k, windows: /\.exe$/i.test(k), version: (/version ([\d.]+)/.exec(r.stdout) ?? [])[1] ?? null })
    }
  }
  return gefunden
}

/** Das erste gefundene adb (Kurzform). */
export const findeAdb = (env = process.env) => findeAlleAdb(env)[0] ?? null

export function erzeugeAdb(adbInfo, seriennummer = null) {
  const basis = seriennummer ? ['-s', seriennummer] : []
  const lauf = (args, { timeout = 30_000, ohneSeriennummer = false } = {}) => {
    const r = spawnSync(adbInfo.pfad, [...(ohneSeriennummer ? [] : basis), ...args], { encoding: 'utf8', timeout })
    return { code: r.status ?? -1, out: (r.stdout ?? '').replace(/\r/g, ''), err: (r.stderr ?? '').replace(/\r/g, '') }
  }
  return {
    info: adbInfo,
    lauf,
    shell: (befehl, opt) => lauf(['shell', befehl], opt),
  }
}

/** `adb devices -l` → [{ seriennummer, zustand, modell }]. Zustand: device | unauthorized | offline | … */
export function parseGeraete(text) {
  return text
    .split('\n')
    .slice(1)
    .map((z) => z.trim())
    .filter((z) => z && !z.startsWith('*'))
    .map((z) => {
      const [seriennummer, zustand, ...rest] = z.split(/\s+/)
      return { seriennummer, zustand, modell: (/model:(\S+)/.exec(rest.join(' ')) ?? [])[1] ?? null }
    })
}

/** `dumpsys battery` → { level, ladend, tempC, status }. Temperatur kommt in Zehntelgrad. */
export function parseAkku(text) {
  const num = (k) => {
    const m = new RegExp(`^\\s*${k}:\\s*(-?\\d+)`, 'mi').exec(text)
    return m ? Number(m[1]) : null
  }
  const ac = /AC powered:\s*true/i.test(text)
  const usb = /USB powered:\s*true/i.test(text)
  const wl = /Wireless powered:\s*true/i.test(text)
  const t = num('temperature')
  return { level: num('level'), ladend: ac || usb || wl, tempC: t == null ? null : t / 10, status: num('status') }
}

/** `dumpsys thermalservice` → Status 0–6 (NONE … SHUTDOWN), sofern genannt. */
export function parseThermalStatus(text) {
  const m = /Thermal Status:\s*(\d+)/i.exec(text) ?? /mStatus:\s*(\d+)/i.exec(text)
  return m ? Number(m[1]) : null
}

/** `dumpsys meminfo <paket>` → Gesamt-PSS in MB (KB-Zahl der Zeile «TOTAL PSS:» bzw. «TOTAL»). */
export function parsePssMb(text) {
  const m = /TOTAL PSS:\s*(\d+)/i.exec(text) ?? /^\s*TOTAL\s+(\d+)/m.exec(text)
  return m ? Math.round((Number(m[1]) / 1024) * 10) / 10 : null
}

/** `dumpsys package <paket>` → versionName. */
export function parseVersionName(text) {
  const m = /versionName=(\S+)/.exec(text)
  return m ? m[1] : null
}

/** `settings get global airplane_mode_on` → true (Flugmodus an) | false | null (nicht lesbar). */
export function parseFlugmodus(text) {
  const t = String(text ?? '').trim()
  return t === '1' ? true : t === '0' ? false : null
}

/** `dumpsys wifi` → WLAN an (true) / aus (false), sofern die Zeile «Wi-Fi is …» vorkommt. */
export function parseWlan(text) {
  const m = /Wi-Fi is (enabled|disabled)/i.exec(String(text ?? ''))
  return m ? m[1].toLowerCase() === 'enabled' : null
}

/**
 * `cat current_now voltage_now` aus /sys/class/power_supply/battery (µA, µV) → { stromMa, spannungV }.
 * Vorzeichen wie vom Gerät geliefert (Entladen ist je Gerät unterschiedlich gepolt). Fehlt eine Datei, steht null.
 */
export function parseStrom(text) {
  const z = String(text ?? '').replace(/\r/g, '').split('\n').map((s) => s.trim()).filter(Boolean).map(Number)
  const [ua, uv] = z
  return {
    stromMa: Number.isFinite(ua) ? Math.round(ua / 100) / 10 : null,
    spannungV: Number.isFinite(uv) ? Math.round(uv / 1000) / 1000 : null,
  }
}

/** `dumpsys package <paket>` → Name des Benutzers im Batteriebericht (userId=10123 → «u0a123»). */
export function uidName(text) {
  const m = /userId=(\d+)/.exec(String(text ?? ''))
  if (!m) return null
  const uid = Number(m[1])
  const benutzer = Math.floor(uid / 100000)
  const app = (uid % 100000) - 10000
  return app >= 0 ? `u${benutzer}a${app}` : null
}

/**
 * `dumpsys batterystats` → mAh dieses Benutzers («Uid u0a123: 1.23») und Summe («Computed drain: …»).
 * Die Statistik zählt seit dem letzten `dumpsys batterystats --reset`. Am Kabel nicht als Verbrauch lesbar.
 */
export function parseBatterystats(text, benutzer) {
  const t = String(text ?? '')
  const esc = String(benutzer ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const app = benutzer ? new RegExp(`Uid ${esc}:\\s*([\\d.]+)`).exec(t) : null
  const gesamt = /Computed drain:\s*([\d.]+)/.exec(t)
  return {
    mahApp: app ? Number(app[1]) : null,
    mahGesamt: gesamt ? Number(gesamt[1]) : null,
  }
}

/** `dumpsys power` → Bildschirm an (Awake) und Sperrbildschirm sichtbar, soweit erkennbar. */
export function parseBildschirm(power, fenster = '') {
  const awake = /mWakefulness=Awake/i.test(power) ? true : /mWakefulness=(Asleep|Dozing)/i.test(power) ? false : null
  const gesperrt = /isKeyguardShowing=true|mKeyguardShowing=true|mShowingLockscreen=true/i.test(`${power}\n${fenster}`)
    ? true
    : /isKeyguardShowing=false|mKeyguardShowing=false|mShowingLockscreen=false/i.test(`${power}\n${fenster}`)
      ? false
      : null
  return { an: awake, gesperrt }
}
