// Einzeldatei-Download: wiederaufnehmbar (HTTP Range über `curl -C -`),
// Prüfsumme gegen die Angabe des Repositoriums, sonst SHA-256 selbst.
// Fortschritt kommt von curl (Balken auf stderr).
//
// Transport: Standard ist die aria2-Hülle aus tools/motion-validation/infra/ (R13-W),
// sofern aria2c vorhanden ist; KYDON_TRANSPORT=curl erzwingt curl. Ohne aria2c oder bei
// Fehlern übernimmt curl (fortsetzbar über HTTP Range).

import { existsSync, renameSync, unlinkSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureDir, groesse, hashDatei, lauf, WERKZEUG_DIR } from './common.mjs'

const UA = 'kydon-motion-validation/1.0 (Forschungsdaten-Import; curl)'

async function transportCurl(url, teil, { headers = [] } = {}) {
  const argv = ['-L', '--fail', '-C', '-', '--retry', '8', '--retry-max-time', '1800', '--retry-all-errors',
    '--connect-timeout', '60', '-A', UA, '-o', teil]
  argv.push(process.stderr.isTTY ? '--progress-bar' : '-sS')
  for (const h of headers) argv.push('-H', h)
  argv.push(url)
  await lauf('curl', argv)
}

async function transportAria2(url, teil, opts) {
  // aria2-Hülle von R13-W (infra/aria2.mjs, `ladeHerunter`). Prüfsumme und Größe prüft
  // ladeDatei() danach selbst; schlägt aria2 fehl oder fehlt es, übernimmt curl.
  const pfad = join(WERKZEUG_DIR, 'infra', 'aria2.mjs')
  if (!existsSync(pfad) || opts.headers?.length) return transportCurl(url, teil, opts)
  const mod = await import(pathToFileURL(pfad).href)
  if (typeof mod.ladeHerunter !== 'function' || !mod.aria2Version?.()) return transportCurl(url, teil, opts)
  const bericht = await mod.ladeHerunter(
    [{ url, ziel: dirname(teil), datei: basename(teil), groesse: opts.groesseErwartet }],
    { parallel: 1, verbindungen: 2, reserveBytes: 0 },
  )
  if (!bericht.ok) {
    process.stderr.write(`aria2 fehlgeschlagen (${JSON.stringify(bericht.fehler).slice(0, 300)}), Rückfall auf curl\n`)
    return transportCurl(url, teil, opts)
  }
}

/**
 * Lädt `url` nach `ziel`. Bereits vollständige Dateien mit passender
 * Prüfsumme werden übersprungen (Cache). Liefert {sha256, md5?, bytes, status}.
 */
export async function ladeDatei({ url, ziel, groesseErwartet, pruefsumme, headers }) {
  ensureDir(dirname(ziel))
  const algo = pruefsumme?.algo?.toLowerCase()
  const erwartet = pruefsumme?.wert?.toLowerCase()

  if (existsSync(ziel) && (groesseErwartet == null || groesse(ziel) === groesseErwartet)) {
    const sha256 = await hashDatei(ziel, 'sha256')
    const ok = !algo || (algo === 'sha256' ? sha256 : await hashDatei(ziel, algo)) === erwartet
    if (ok) return { sha256, bytes: groesse(ziel), status: 'vorhanden' }
    unlinkSync(ziel)
  }

  const teil = `${ziel}.part`
  if (groesseErwartet != null && groesse(teil) > groesseErwartet) unlinkSync(teil)
  const transport = process.env.KYDON_TRANSPORT === 'curl' ? transportCurl : transportAria2
  await transport(url, teil, { headers, groesseErwartet })

  const bytes = groesse(teil)
  if (groesseErwartet != null && bytes !== groesseErwartet) {
    throw new Error(`Größe stimmt nicht: ${bytes} statt ${groesseErwartet} (${url}); Teildatei bleibt zum Fortsetzen`)
  }
  const sha256 = await hashDatei(teil, 'sha256')
  if (algo) {
    const ist = algo === 'sha256' ? sha256 : await hashDatei(teil, algo)
    if (ist !== erwartet) {
      unlinkSync(teil)
      throw new Error(`Prüfsumme ${algo} falsch: ${ist} statt ${erwartet} (${url}); Teildatei verworfen`)
    }
  }
  renameSync(teil, ziel)
  return { sha256, bytes, status: 'geladen' }
}
