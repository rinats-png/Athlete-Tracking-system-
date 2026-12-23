#!/usr/bin/env node
// Auftragsliste und Prüflauf-Verzeichnis für alle Sitzungen. Daten: Zweig cloud/koordination (auftraege/, laeufe/, uebergaben/).
// Atomar: Jede Änderung ist ein Commit auf den gelesenen Stand; ein Push ohne Vorspulen wird abgewiesen, dann neu lesen und neu prüfen.
// Aufruf in einem Klon des Repositorys: node koord.mjs <befehl> …   (ohne Befehl: Hilfe)
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const ZWEIG = 'cloud/koordination', REF = `refs/remotes/origin/${ZWEIG}`
const git = (a, o = {}) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'], ...o }).trim()
const jetzt = () => new Date().toISOString().slice(0, 16) + 'Z'
const alter = (t) => Math.round((Date.now() - Date.parse(t)) / 60000)
const ende = (code, text) => { console.log(text); process.exit(code) }
const schlaf = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const holen = () => git(['fetch', '-q', 'origin', `+refs/heads/${ZWEIG}:${REF}`])
const lies = (pfad) => { try { return git(['show', `${REF}:${pfad}`]) } catch { return null } }
const liesJson = (pfad) => { const t = lies(pfad); return t ? JSON.parse(t) : null }
const alle = (ordner) => git(['ls-tree', '--name-only', REF, `${ordner}/`]).split('\n').filter((p) => p.endsWith('.json')).map(liesJson)

/** tu() liest den frischen Stand und gibt { pfad: inhalt } zurück; bei fremdem Push von vorn. */
function schreibe(text, tu) {
  for (let v = 0; v < 12; v++) {
    holen()
    const neu = tu(), eltern = git(['rev-parse', REF]), dir = mkdtempSync(join(tmpdir(), 'koord-'))
    const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index'), GIT_AUTHOR_NAME: 'Claude', GIT_COMMITTER_NAME: 'Claude',
      GIT_AUTHOR_EMAIL: 'noreply@anthropic.com', GIT_COMMITTER_EMAIL: 'noreply@anthropic.com' }
    try {
      git(['read-tree', eltern], { env })
      for (const [pfad, inhalt] of Object.entries(neu)) {
        const blob = git(['hash-object', '-w', '--stdin'], { env, input: typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt, null, 1) + '\n' })
        git(['update-index', '--add', '--cacheinfo', `100644,${blob},${pfad}`], { env })
      }
      const c = git(['commit-tree', git(['write-tree'], { env }), '-p', eltern], { env, input: `${text} [skip ci]\n\nCo-Authored-By: Claude Code <noreply@anthropic.com>\n` })
      git(['push', '-q', 'origin', `${c}:refs/heads/${ZWEIG}`]); holen(); return
    } catch (e) { if (v === 11) throw e; schlaf(200 + Math.random() * 1200 * (v + 1)) } finally { rmSync(dir, { recursive: true, force: true }) }
  }
}

const AKTIV = ['in Arbeit', 'Übergabe']
const deckt = (a, b) => a === b || (a.endsWith('/') && b.startsWith(a)) || (b.endsWith('/') && a.startsWith(b))
/** Zwei Bauaufträge dürfen nie dieselbe Datei schreiben oder denselben Fehler beheben. Prüfaufträge sind frei. */
function konflikt(a) {
  if (a.art === 'pruefung') return null
  for (const b of alle('auftraege')) {
    if (b.id === a.id || b.art === 'pruefung' || !AKTIV.includes(b.status)) continue
    if (a.fehler && a.fehler === b.fehler) return `derselbe Fehler «${a.fehler}» liegt bei ${b.wer} (${b.id})`
    const d = (a.schreibt ?? []).filter((x) => (b.schreibt ?? []).some((y) => deckt(x, y)))
    if (d.length) return `${d.join(', ')} schreibt gerade ${b.wer} (${b.id})`
  }
  return null
}

/** Verdichtungen und Token der eigenen Sitzung, aus dem Protokoll dieser Maschine. */
function verbrauch() {
  const wurzel = join(homedir(), '.claude/projects'); let v = 0, aus = 0, gelesen = 0
  if (!existsSync(wurzel)) return {}
  for (const p of readdirSync(wurzel)) for (const f of readdirSync(join(wurzel, p))) if (f.endsWith('.jsonl')) {
    const gesehen = new Set()
    for (const z of readFileSync(join(wurzel, p, f), 'latin1').split('\n')) {
      if (z.includes('"isCompactSummary":true')) v++
      if (!z.includes('"usage"')) continue
      const id = /"id":"(msg_[^"]+)"/.exec(z)?.[1]; if (!id || gesehen.has(id)) continue; gesehen.add(id)
      aus += +(/"output_tokens":(\d+)/.exec(z)?.[1] ?? 0); gelesen += +(/"cache_read_input_tokens":(\d+)/.exec(z)?.[1] ?? 0)
    }
  }
  console.log(`nur lokal: Ausgabe ${aus} Token, gelesen ${Math.round(gelesen / 1e6)} Mio`)
  return { verdichtungen: v }  // der Zweig ist öffentlich: Verbrauchszahlen bleiben lokal
}

/** Fingerabdruck des tatsächlichen Arbeitsbaums (auch Ungesichertes), ohne Doku und Bauordner. */
function baum() {
  const dir = mkdtempSync(join(tmpdir(), 'baum-')), env = { ...process.env, GIT_INDEX_FILE: join(dir, 'i') }, cwd = git(['rev-parse', '--show-toplevel'])
  try {
    git(['read-tree', 'HEAD'], { env, cwd }); git(['add', '-u'], { env, cwd })
    const neu = git(['ls-files', '-o', '--exclude-standard', '--', 'src', 'tests', 'scripts', 'supabase', 'public'], { env, cwd })
    if (neu) git(['add', '--', ...neu.split('\n')], { env, cwd })
    const l = git(['ls-files', '-s'], { env, cwd }).split('\n').filter((z) => !/\t(docs\/|dist|.*\.md$)/.test(z)).join('\n')
    return createHash('sha256').update(l).digest('hex').slice(0, 16)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
const hash = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 20)
const [befehl, ...a] = process.argv.slice(2)

if (befehl === 'neu') {
  // neu '<json>'  {id,titel,prio,art:bau|pruefung,schreibt[],fehler,haengtAb[],ausgang,abnahme,modell,wer?}
  const auf = JSON.parse(a[0]); if (!auf.id || !auf.titel || !auf.abnahme) ende(2, 'id, titel und abnahme sind Pflicht')
  schreibe(`Auftrag ${auf.id}`, () => {
    if (liesJson(`auftraege/${auf.id}.json`)) ende(3, `${auf.id} gibt es schon`)
    if (auf.wer) { const k = konflikt(auf); if (k) ende(4, `ABGELEHNT: ${k}`) }
    return { [`auftraege/${auf.id}.json`]: { art: 'bau', prio: 2, schreibt: [], haengtAb: [], status: auf.wer ? 'in Arbeit' : 'offen', ...auf, angelegt: jetzt(), ...(auf.wer ? { seit: jetzt(), aktiv: jetzt() } : {}) } }
  }); ende(0, `${auf.id} angelegt`)
} else if (befehl === 'nimm') {
  const [id, wer] = a
  schreibe(`${id}: übernommen`, () => {
    const x = liesJson(`auftraege/${id}.json`); if (!x) ende(2, `${id} unbekannt`)
    if (x.status === 'in Arbeit' && x.wer !== wer) ende(3, `VERGEBEN: ${id} liegt bei ${x.wer}, aktiv vor ${alter(x.aktiv)} min`)
    if (['integriert', 'erledigt', 'verworfen'].includes(x.status)) ende(3, `${id} ist ${x.status}`)
    const fehlt = (x.haengtAb ?? []).filter((d) => !['fertig', 'geprüft', 'integriert', 'erledigt'].includes(liesJson(`auftraege/${d}.json`)?.status))
    if (fehlt.length) ende(5, `WARTET auf ${fehlt.join(', ')}`)
    const y = { ...x, wer, status: 'in Arbeit' }, k = konflikt(y); if (k) ende(4, `ABGELEHNT: ${k}`)
    return { [`auftraege/${id}.json`]: { ...y, uebergaben: (x.uebergaben ?? 0) + (x.status === 'Übergabe' ? 1 : 0), seit: jetzt(), aktiv: jetzt() } }
  }); const u = lies(`uebergaben/${id}.md`); ende(0, `${id} gehört jetzt ${wer}${u ? `\n\n${u}` : ''}`)
} else if (befehl === 'puls') {
  // puls <ID> <wer> "<neues Ergebnis>" [status] [commit]   – nur bei echtem Ergebnis, nicht als Lebenszeichen
  const [id, wer, text, status, commit] = a, v = verbrauch()
  schreibe(`${id}: ${status ?? 'Fortschritt'}`, () => {
    const x = liesJson(`auftraege/${id}.json`); if (!x) ende(2, `${id} unbekannt`)
    if (x.wer !== wer) ende(3, `${id} liegt bei ${x.wer ?? 'niemandem'}`)
    return { [`auftraege/${id}.json`]: { ...x, ...v, ergebnis: text, gleich: x.ergebnis === text ? (x.gleich ?? 0) + 1 : 0, ...(commit ? { commit } : {}), status: status ?? x.status, aktiv: jetzt() } }
  }); ende(0, `${id} nachgeführt${v.verdichtungen >= 5 ? ' – ÜBERGABE am nächsten sicheren Punkt' : v.verdichtungen >= 3 ? ' – Übergabe vorbereiten' : ''} (Verdichtungen ${v.verdichtungen})`)
} else if (befehl === 'uebergabe') {
  // uebergabe <ID> <wer> <datei.md>   – höchstens zwei Seiten
  const [id, wer, datei] = a, t = readFileSync(datei, 'utf8'); if (t.length > 7000) ende(2, `zu lang: ${t.length} Zeichen, höchstens 7000`)
  schreibe(`${id}: Übergabe`, () => {
    const x = liesJson(`auftraege/${id}.json`); if (x?.wer !== wer) ende(3, `${id} liegt nicht bei ${wer}`)
    return { [`uebergaben/${id}.md`]: t, [`auftraege/${id}.json`]: { ...x, status: 'Übergabe', aktiv: jetzt() } }
  }); ende(0, `${id} zur Übergabe bereit`)
} else if (befehl === 'liste') {
  holen(); const r = ['in Arbeit', 'Übergabe', 'fertig', 'geprüft', 'offen']
  for (const x of alle('auftraege').filter((x) => a.includes('alle') || r.includes(x.status)).sort((p, q) => r.indexOf(p.status) - r.indexOf(q.status) || p.prio - q.prio)) {
    const w = []
    if (x.status === 'in Arbeit') { if (alter(x.aktiv) > 20) w.push(`${alter(x.aktiv)} min ohne Ergebnis`); if (alter(x.seit) > 90) w.push('über 90 min: Umfang prüfen'); if (x.gleich) w.push(`${x.gleich}x gleiches Ergebnis`) }
    if (x.verdichtungen >= 3) w.push(`${x.verdichtungen} Verdichtungen`)
    if (['fertig', 'geprüft'].includes(x.status) && alter(x.aktiv) > 60) w.push(`wartet ${alter(x.aktiv)} min`)
    console.log(`${x.id} | P${x.prio} | ${x.status} | ${x.wer ?? '-'} | ${x.titel}${x.commit ? ` | ${x.commit}` : ''}${w.length ? ` | ! ${w.join('; ')}` : ''}`)
  }
} else if (befehl === 'bau') {
  // bau <ordner>  – baut über scripts/cloud/bau.sh und stempelt den Bau mit dem Arbeitsbaum
  const b = baum(), r = spawnSync('bash', ['scripts/cloud/bau.sh', a[0]], { stdio: 'inherit' })
  if (r.status === 0 && baum() === b) writeFileSync(`${a[0]}.stempel`, b); process.exit(r.status ?? 1)
} else if (befehl === 'lauf') {
  // lauf [--neu="Grund"] <log> <port> <bau> <sek> <arbeiter> <projekt> <tests…>   – wie scripts/cloud/lauf.sh, mit Wiederverwendung
  const grund = a[0]?.startsWith('--neu') ? a.shift().slice(6) || 'ohne Angabe' : null
  const [log, , bau, , , projekt, ...rest] = a, b = baum()
  const stempel = existsSync(`${bau}.stempel`) ? readFileSync(`${bau}.stempel`, 'utf8') : null
  const umwelt = Object.entries(process.env).filter(([k]) => /^(VITE_|KYDON_|SAAT|SEED|SEK|ZUF|TZ$)/.test(k) && !/^KYDON_(PORT|DIST)$/.test(k)).sort().map(([k, v]) => [k, hash(v)])
  const pw = JSON.parse(readFileSync('node_modules/playwright-core/package.json', 'utf8')).version
  const schluessel = hash([b, projekt, [...rest].sort(), umwelt, process.version, pw, process.env.KYDON_DB_STAND ?? 'keine'])
  const pfad = `laeufe/${schluessel}.json`, gestempelt = stempel === b
  holen(); const da = liesJson(pfad)
  if (da && !grund && gestempelt) {
    if (da.status === 'fertig') {
      schreibe('Prüflauf wiederverwendet', () => { const d = liesJson(pfad); return { [pfad]: { ...d, wiederverwendet: (d.wiederverwendet ?? 0) + 1 } } })
      ende(da.rc, `WIEDERVERWENDET (${da.am}): ${da.summe}${da.rot?.length ? `\nrot: ${da.rot.join('\n     ')}` : ''}`)
    }
    if (da.status === 'läuft' && alter(da.am) < 180) ende(6, `LÄUFT SCHON seit ${alter(da.am)} min (${schluessel})`)
  }
  if (!gestempelt) console.log('Hinweis: Bau ohne passenden Stempel, Ergebnis wird nicht wiederverwendet.')
  const kopf = { schluessel, commit: git(['rev-parse', '--short=8', 'HEAD']), baum: b, projekt, tests: rest.join(' ').slice(0, 1500), umwelt: umwelt.map(([k]) => k), node: process.version, playwright: pw, ...(grund ? { neuWeil: grund } : {}) }
  if (gestempelt) schreibe('Prüflauf begonnen', () => ({ [pfad]: { ...kopf, status: 'läuft', am: jetzt() } }))
  const r = spawnSync('bash', ['scripts/cloud/lauf.sh', ...a], { stdio: 'inherit' }), t = existsSync(log) ? readFileSync(log, 'utf8') : ''
  const summe = [...t.matchAll(/^ +(\d+ (?:passed|failed|flaky|skipped|did not run|interrupted))/gm)].map((m) => m[1]).join(', ')
  const rot = [...new Set([...t.matchAll(/^ +\d+\) \[[^\]]+\] › (\S+)/gm)].map((m) => m[1]))]
  const ganz = summe && !/did not run|interrupted/.test(summe)
  if (gestempelt) schreibe('Prüflauf beendet', () => ({ [pfad]: { ...kopf, status: ganz ? 'fertig' : 'abgebrochen', am: jetzt(), rc: r.status ?? 1, summe, rot } }))
  process.exit(r.status ?? 1)
} else if (befehl === 'log') {
  // log <datei>  – Kurzfassung eines Prüflaufs: Summen, jeder rote Fall mit erstem Fehlerausschnitt; Rohdatei bleibt
  const t = readFileSync(a[0], 'utf8').replace(/\x1b\[[0-9;]*m/g, ''), summen = t.match(/^ +\d+ (passed|failed|flaky|skipped|did not run|interrupted).*$/gm)
  console.log(summen ? summen.map((z) => z.trim()).join(', ') : 'KEINE SUMMENZEILE: Lauf unvollständig oder abgebrochen, Rohdatei lesen')
  const teile = t.split(/^(?= +\d+\) \[)/m).slice(1), gesehen = new Set()
  for (const x of teile) {
    const kopf = x.split('\n')[0].trim().replace(/^\d+\) /, '').replace(/ ─+$/, ''); if (gesehen.has(kopf)) continue; gesehen.add(kopf)
    console.log(`\n${kopf}\n` + x.split('\n').filter((z) => /Error|Expected|Received|Timeout|^\s+> +\d+ \|/.test(z)).slice(0, 5).map((z) => z.slice(0, 160)).join('\n'))
  }
} else if (befehl === 'laeufe') {
  holen(); const l = alle('laeufe'); for (const x of l.sort((p, q) => (p.am < q.am ? 1 : -1)).slice(0, 30)) console.log(`${x.am} | ${x.status} | ${x.commit} | ${x.projekt} | ${x.summe ?? ''} | ${x.tests.slice(0, 80)}${x.wiederverwendet ? ` | ${x.wiederverwendet}x wiederverwendet` : ''}`)
} else console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((z) => /^\/\/|^  \/\/ \w+ /.test(z)).join('\n') + '\n// nimm <ID> <wer> · liste [alle] · laeufe')
