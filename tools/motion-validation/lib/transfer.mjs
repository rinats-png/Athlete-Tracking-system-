// Einzeldatei-Download: wiederaufnehmbar (HTTP Range über `curl -C -`),
// Prüfsumme gegen die Angabe des Repositoriums, sonst SHA-256 selbst.
// Fortschritt kommt von curl (Balken auf stderr).
//
// Später kann der aria2-Wrapper aus tools/motion-validation/infra/ als
// Transport eingesetzt werden (Umgebungsvariable KYDON_TRANSPORT=aria2);
// bis dahin ist curl der Standard.

import { existsSync, renameSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureDir, groesse, hashDatei, lauf, WERKZEUG_DIR } from './common.mjs'

const UA = 'kydon-motion-validation/1.0 (Forschungsdaten-Import; curl)'

async function transportCurl(url, teil, { headers = [] } = {}) {
  const argv = ['-L', '--fail', '-C', '-', '--retry', '8', '--retry-delay', '10', '--retry-all-errors',
    '--connect-timeout', '60', '-A', UA, '-o', teil]
  argv.push(process.stderr.isTTY ? '--progress-bar' : '-sS')
  for (const h of headers) argv.push('-H', h)
  argv.push(url)
  await lauf('curl', argv)
}

async function transportAria2(url, teil, opts) {
  const pfad = join(WERKZEUG_DIR, 'infra', 'aria2.mjs')
  if (!existsSync(pfad)) return transportCurl(url, teil, opts)
  const mod = await import(pathToFileURL(pfad).href)
  const fn = mod.download ?? mod.default
  if (typeof fn !== 'function') return transportCurl(url, teil, opts)
  await fn({ url, ziel: teil, out: teil, ...opts })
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
  const transport = process.env.KYDON_TRANSPORT === 'aria2' ? transportAria2 : transportCurl
  await transport(url, teil, { headers })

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
