#!/usr/bin/env node
// npm run motion:download -- --quelle B [--stichprobe] [--nur-liste] [--ohne-entpacken] [--erzwingen-status]
// npm run motion:download -- --alle        (alle freigegebenen Quellen nach Priorität)
//
// Ablauf je Quelle: Register lesen → Originaleintrag live über die offizielle
// API abrufen → Lizenz und Zugang prüfen → Platz prüfen → Dateien
// wiederaufnehmbar laden → Prüfsummen → Manifest (lokal vollständig, im Repo
// ohne personenbezogene Inhalte) → Archive sicher entpacken.
// Fällt eine Quelle aus, wird die Ursache protokolliert und mit der nächsten
// weitergemacht.

import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { auflisten } from './adapters.mjs'
import { ladeDatei } from '../lib/transfer.mjs'
import {
  args, datensatzDir, ensureDir, gb, innerhalb, ladeQuellen, leseJson, MANIFEST_REPO_DIR, OFFENE_LIZENZEN,
  protokoll, pruefePlatz, schreibeJson, WERKZEUG_DIR, zeit, DATEN_DIR, hashDatei, ensureDir as mkdirs,
} from '../lib/common.mjs'
import { dirname } from 'node:path'

const A = args()

function auswahl(q, liste, stichprobe) {
  const plan = q.ladeplan ?? { modus: 'vollstaendig' }
  let dateien = liste.filter((f) => f.zugang === 'offen')
  if (plan.modus === 'auswahl' || plan.modus === 'nur-oeffentliche-doku') {
    dateien = dateien.filter((f) => plan.dateien.includes(f.pfad))
  }
  if (stichprobe) {
    const s = plan.stichprobe
    if (Array.isArray(s)) dateien = dateien.filter((f) => s.includes(f.pfad))
    else if (s?.anzahl) dateien = [...dateien].sort((a, b) => a.groesse - b.groesse).slice(0, s.anzahl)
    else if (s?.maxBytes) {
      let summe = 0
      dateien = [...dateien].sort((a, b) => a.groesse - b.groesse).filter((f) => (summe += f.groesse) <= s.maxBytes)
    } else dateien = [...dateien].sort((a, b) => a.groesse - b.groesse).slice(0, 3)
  }
  return dateien
}

/** Pseudonym für Pfade, deren Namen Personen erkennen lassen könnten. */
function pseudonym(pfad) {
  return `datei-${createHash('sha256').update(pfad).digest('hex').slice(0, 12)}${extname(pfad).toLowerCase()}`
}

function repoManifest(q, live, eintraege) {
  const pseudo = q.kennung === 'E-running-posture' || q.pseudonymisieren
  return {
    schema: 'kydon.datensatz-manifest.v1',
    kennung: q.kennung,
    doi: live.doi ?? q.doi,
    version: live.version,
    lizenz: live.lizenz.norm,
    abgerufen: zeit(),
    hinweis: pseudo ? 'Dateinamen pseudonymisiert (enthalten im Original teils Vornamen).' : undefined,
    dateien: eintraege.map((e) => ({
      pfad: pseudo ? pseudonym(e.pfad) : e.pfad,
      groesse: e.groesse,
      sha256: e.sha256,
      quellPruefsumme: e.pruefsumme ? `${e.pruefsumme.algo}:${e.pruefsumme.wert}` : null,
      entfernt: e.entfernt,
    })),
  }
}

function entpacken(archiv, ziel) {
  return new Promise((res, rej) => {
    execFile('python3', ['-I', join(WERKZEUG_DIR, 'download', 'safe_extract.py'), archiv, ziel, '--max-gb', '20'],
      { maxBuffer: 512 * 1024 * 1024 }, (err, out, errOut) => {
        if (err) rej(new Error(errOut || err.message))
        else res(JSON.parse(out))
      })
  })
}

/**
 * Lädt das Gesamtarchiv eines Mendeley-Datensatzes über die öffentliche API,
 * entpackt es sicher in einen Zwischenordner, prüft jede Datei gegen den
 * SHA-256 der Dateiliste und verschiebt sie nach raw/<Pfad laut API>.
 * Archiv und Zwischenordner werden danach gelöscht (Platz).
 */
async function ladeMendeleyGesamt(q, live, dir) {
  const zip = join(dir, 'raw', `_gesamt-v${live.version}.zip`)
  const tmp = join(dir, '_gesamt-tmp')
  const url = `https://data.mendeley.com/public-api/zip/${q.id}/download/${q.version}`
  protokoll(q, 'INFO', `Gesamtarchiv laden: ${url}`)
  await ladeDatei({ url, ziel: zip })
  protokoll(q, 'INFO', 'Gesamtarchiv sicher entpacken')
  const liste = await entpacken(zip, tmp)
  // Gemeinsamen ersten Ordner (gekürzter Titel) entfernen.
  const erste = new Set(liste.map((e) => e.pfad.split('/')[0]))
  const praefix = erste.size === 1 && liste.every((e) => e.pfad.includes('/')) ? [...erste][0] + '/' : ''
  const nachApi = new Map(live.dateien.map((f) => [f.pfad, f]))
  const erg = new Map()
  for (const e of liste) {
    const rel = e.pfad.slice(praefix.length)
    const f = nachApi.get(rel)
    if (!f) {
      protokoll(q, 'FEHLER', `Datei im Archiv, aber nicht in der API-Liste: ${rel}`)
      continue
    }
    const ok = !f.pruefsumme || f.pruefsumme.wert.toLowerCase() === e.sha256
    if (!ok) {
      protokoll(q, 'FEHLER', `SHA-256 weicht von der API ab: ${rel}`)
      erg.set(rel, { ok: false })
      continue
    }
    const ziel = innerhalb(join(dir, 'raw'), join(dir, 'raw', rel))
    mkdirs(dirname(ziel))
    renameSync(join(tmp, e.pfad), ziel)
    erg.set(rel, { ok: true, sha256: e.sha256, bytes: e.groesse })
  }
  rmSync(tmp, { recursive: true, force: true })
  if ([...erg.values()].filter((r) => r.ok).length === live.dateien.filter((f) => f.zugang === 'offen').length) rmSync(zip)
  protokoll(q, 'OK', `Gesamtarchiv: ${[...erg.values()].filter((r) => r.ok).length}/${live.dateien.length} Dateien mit API-Prüfsumme bestätigt`)
  return erg
}

async function ladeQuelle(q, { stichprobe }) {
  const dir = ensureDir(datensatzDir(q))
  protokoll(q, 'INFO', `Originaleintrag abrufen (${q.repository} ${q.id ?? q.doi})`)
  const live = await auflisten(q)
  schreibeJson(join(dir, 'quelle-live.json'), { abgerufen: zeit(), ...live, dateien: live.dateien })

  // Lizenzprüfung am aktuellen Originaleintrag.
  const norm = live.lizenz.norm
  const nurDoku = q.ladeplan?.modus === 'nur-oeffentliche-doku'
  if (!nurDoku) {
    if (q.status !== 'freigegeben' && !A['erzwingen-status']) {
      throw new Error(`Status im Register «${q.status}» – kein Download (Lizenz live: ${live.lizenz.roh ?? 'leer'})`)
    }
    if (!OFFENE_LIZENZEN.has(norm)) throw new Error(`Lizenz am Originaleintrag nicht offen/klar: «${live.lizenz.roh ?? 'leer'}» → Freigabe nötig`)
    if (q.lizenzErwartet && norm !== q.lizenzErwartet) {
      throw new Error(`Lizenz geändert: live ${norm}, Register ${q.lizenzErwartet} → Register prüfen`)
    }
  }
  protokoll(q, 'INFO', `Lizenz live: ${live.lizenz.roh} (${norm}); Version ${live.version}`)

  // Quellen ohne Datei-API mit öffentlichen Freigabelinks (UI-PRMD/OneDrive):
  // Download über die öffentliche Schaltfläche im Browser, SHA-256 selbst.
  if (q.downloadLinks && !live.dateien.length) {
    await pruefePlatz(1.5e9, 2)
    for (const [name, link] of Object.entries(q.downloadLinks)) {
      if (existsSync(join(dir, 'raw', `${name}.zip`))) continue
      protokoll(q, 'INFO', `Browser-Download (öffentliche Schaltfläche): ${name}`)
      try {
        await new Promise((res, rej) => execFile('node', [join(WERKZEUG_DIR, 'download', 'browser_download.mjs'), link, join(dir, 'raw')],
          { timeout: 1_800_000 }, (e, out, err) => (e ? rej(new Error(err || e.message)) : res(out))))
      } catch (e) {
        protokoll(q, 'FEHLER', `${name}: ${e.message.slice(0, 300)}`)
      }
    }
    for (const n of readdirSync(join(dir, 'raw')).filter((n) => !n.endsWith('.part') && !n.startsWith('.'))) {
      const p = join(dir, 'raw', n)
      live.dateien.push({ pfad: n, groesse: statSync(p).size, url: q.downloadLinks[n.replace(/\.zip$/, '')] ?? null, pruefsumme: null, zugang: 'offen' })
    }
  }
  const gesperrt = live.dateien.filter((f) => f.zugang !== 'offen')
  if (gesperrt.length) protokoll(q, 'INFO', `${gesperrt.length} Dateien nicht öffentlich (z. B. ${gesperrt[0].zugang}) – werden nicht geladen`)

  // Bewusst entfernte Dateien (prune: identisch oder vollständig entpackt)
  // nicht erneut laden, außer mit --erneut.
  const vorher = leseJson(join(dir, 'manifest.json'), { dateien: [] })
  const entfernt = new Set(vorher.dateien.filter((e) => e.entfernt).map((e) => e.pfad))
  const dateien = auswahl(q, live.dateien, stichprobe).filter((f) => A.erneut || !entfernt.has(f.pfad))
  const gesamt = live.dateien.reduce((s, f) => s + (f.groesse || 0), 0)
  const bedarf = dateien.filter((f) => !existsSync(join(dir, 'raw', f.pfad))).reduce((s, f) => s + (f.groesse || 0), 0)
  const faktor = (q.entpacken ? 2 : 1) + (q.repository === 'mendeley' ? 1 : 0)
  protokoll(q, 'INFO', `${dateien.length}/${live.dateien.length} Dateien gewählt, ${gb(bedarf)} zu laden (Eintrag gesamt ${gb(gesamt)})`)
  if (!dateien.length && entfernt.size) return { kennung: q.kennung, status: 'bereits vollständig (Archive entpackt/entfernt)', dateien: vorher.dateien.length }
  if (!dateien.length) throw new Error('Keine öffentlich ladbare Datei im Ladeplan gefunden')
  if (A['nur-liste']) {
    for (const f of dateien) console.log(`  ${f.pfad}\t${f.groesse}`)
    return { kennung: q.kennung, status: 'liste', dateien: dateien.length }
  }
  await pruefePlatz(bedarf, faktor)

  const manifestPfad = join(dir, 'manifest.json')
  const alt = leseJson(manifestPfad, { dateien: [] })
  const nachPfad = new Map(alt.dateien.map((e) => [e.pfad, e]))
  let fehler = 0
  let i = 0
  // Mendeley: Einzeldatei-Endpunkt liegt hinter einer Cloudflare-Prüfung
  // (403 «Just a moment…» für Skripte) – die wird nicht umgangen. Offizieller
  // Weg ist das Gesamtarchiv der öffentlichen API; jede Datei wird danach
  // gegen den SHA-256 der API geprüft.
  if (q.repository === 'mendeley' && dateien.some((f) => !existsSync(join(dir, 'raw', f.pfad)))) {
    const erg = await ladeMendeleyGesamt(q, live, dir)
    for (const f of dateien) {
      const r = erg.get(f.pfad)
      if (r?.ok) nachPfad.set(f.pfad, { pfad: f.pfad, groesse: r.bytes, sha256: r.sha256, pruefsumme: f.pruefsumme, url: f.url, geladen: zeit(), weg: 'gesamtarchiv' })
    }
  }
  for (const f of dateien) {
    if (q.repository === 'mendeley') {
      const ziel = join(dir, 'raw', f.pfad)
      const e = nachPfad.get(f.pfad)
      if (e && existsSync(ziel)) continue
      if (existsSync(ziel)) {
        const sha256 = await hashDatei(ziel)
        if (!f.pruefsumme || sha256 === f.pruefsumme.wert) {
          nachPfad.set(f.pfad, { pfad: f.pfad, groesse: f.groesse, sha256, pruefsumme: f.pruefsumme, url: f.url, geladen: zeit(), weg: 'gesamtarchiv' })
          continue
        }
      }
      fehler++
      protokoll(q, 'FEHLER', `${f.pfad}: nicht im Gesamtarchiv oder Prüfsumme falsch`)
      continue
    }
    i++
    const ziel = innerhalb(join(dir, 'raw'), join(dir, 'raw', f.pfad))
    try {
      process.stdout.write(`[${q.kurz}] (${i}/${dateien.length}) ${f.pfad} ${gb(f.groesse)}\n`)
      const r = f.url === null || (q.downloadLinks && existsSync(ziel))
        ? { sha256: await hashDatei(ziel), bytes: f.groesse, status: 'vorhanden' }
        : await ladeDatei({ url: f.url, ziel, groesseErwartet: f.groesse, pruefsumme: f.pruefsumme })
      nachPfad.set(f.pfad, { pfad: f.pfad, groesse: r.bytes, sha256: r.sha256, pruefsumme: f.pruefsumme, url: f.url, geladen: zeit() })
      if (r.status === 'geladen') protokoll(q, 'OK', `${f.pfad} (${r.bytes} B)`)
    } catch (e) {
      fehler++
      protokoll(q, 'FEHLER', `${f.pfad}: ${e.message}`)
    }
    if (i % 20 === 0) schreibeJson(manifestPfad, { ...alt, dateien: [...nachPfad.values()] })
  }
  const eintraege = [...nachPfad.values()].sort((a, b) => a.pfad.localeCompare(b.pfad))
  const manifest = {
    schema: 'kydon.datensatz-manifest.v1',
    kennung: q.kennung,
    titel: live.titel,
    doi: live.doi ?? q.doi,
    url: q.url,
    version: live.version,
    lizenz: live.lizenz,
    abgerufen: zeit(),
    vollstaendig: !stichprobe && fehler === 0 && eintraege.length === auswahl(q, live.dateien, false).length,
    dateienImEintrag: live.dateien.length,
    nichtOeffentlich: gesperrt.length,
    dateien: eintraege,
    entpackt: alt.entpackt ?? {},
    inventar: alt.inventar,
  }

  // Entpacken (nur ausgewählte Archive, nie fremde Skripte ausführen).
  if (q.entpacken && !A['ohne-entpacken'] && fehler === 0) {
    const archive = eintraege.filter((e) => /\.(zip|rar|tar|7z)$/i.test(e.pfad) &&
      (q.entpacken === true || q.entpacken.includes(e.pfad)))
    for (const e of archive) {
      if (manifest.entpackt[e.pfad]?.sha256Archiv === e.sha256) continue
      const ziel = join(dir, 'extracted', basename(e.pfad).replace(/\.(zip|rar|tar|7z)$/i, ''))
      protokoll(q, 'INFO', `entpacke ${e.pfad}`)
      try {
        const liste = await entpacken(join(dir, 'raw', e.pfad), ziel)
        manifest.entpackt[e.pfad] = { sha256Archiv: e.sha256, ziel: ziel.slice(DATEN_DIR.length + 1), dateien: liste.length, bytes: liste.reduce((s, x) => s + x.groesse, 0), liste }
        protokoll(q, 'OK', `${e.pfad}: ${liste.length} Dateien entpackt`)
      } catch (err) {
        fehler++
        protokoll(q, 'FEHLER', `Entpacken ${e.pfad}: ${err.message}`)
      }
    }
  }
  schreibeJson(manifestPfad, manifest)
  schreibeJson(join(MANIFEST_REPO_DIR, `${q.kennung}.json`), repoManifest(q, live, eintraege))
  return { kennung: q.kennung, status: fehler ? 'teilweise' : stichprobe ? 'stichprobe' : 'vollstaendig', dateien: eintraege.length, fehler }
}

async function main() {
  const reg = ladeQuellen()
  let ziele
  if (A.alle) ziele = reg.quellen.filter((q) => q.status === 'freigegeben').sort((a, b) => a.prioritaet - b.prioritaet)
  else if (A.quelle) ziele = String(A.quelle).split(',').map((k) => reg.quellen.find((q) => q.kennung === k || q.kurz === k)).filter(Boolean)
  else {
    console.log('Aufruf: motion:download -- --quelle <Kürzel|Kennung>[,…] [--stichprobe] [--nur-liste] | --alle')
    process.exit(1)
  }
  const ergebnisse = []
  for (const q of ziele) {
    try {
      ergebnisse.push(await ladeQuelle(q, { stichprobe: Boolean(A.stichprobe) }))
    } catch (e) {
      protokoll(q, 'FEHLER', e.message)
      ergebnisse.push({ kennung: q.kennung, status: 'fehlgeschlagen', ursache: e.message })
    }
  }
  console.table(ergebnisse)
  if (ergebnisse.some((e) => e.status === 'fehlgeschlagen' || e.status === 'teilweise')) process.exitCode = 1
}

main()
