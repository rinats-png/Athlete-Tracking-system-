#!/usr/bin/env node
/**
 * R13.20-K · Prüfstand-Varianten (Seitenwahl, Grenzwerte, Fehlzählschutz).
 *
 *   npm run motion:varianten -- bauen [--seiten fest,stabil] [--teile md-mp,eigen] [--neu]
 *   npm run motion:varianten -- punkt1          gepaarte Fehleranalyse MediaPipe/RTMPose
 *   npm run motion:varianten -- auswerten       Punkte 2–4 mit Leave-One-Subject-Out, Dashboard-Berichte
 *   npm run motion:varianten -- mehrfach [--namen k-fest,k-seite-stabil]   Varianten im Mehrfach-Prüfsatz (R13.20-V)
 *   npm run motion:varianten -- ermuedung-test  einmalige Endprüfung der Ermüdungs-Testgruppe (Hash-Sperre)
 *
 * Rohwerte nur unter $KYDON_DATEN/_ergebnisse/r13-20k/. Rechenlast: mit
 * `nice` und, für lange Läufe, `flock /home/user/kydon-daten/_rechenlauf.lock`.
 */
import { ladeKern } from './bruecke.mjs'
import { SEITEN_VARIANTEN, TEILE, teil } from './datensatz.mjs'

const args = process.argv.slice(2)
const befehl = args[0] ?? 'auswerten'
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`)
  return i < 0 ? d : args[i + 1]
}
const log = (...a) => console.log(...a)

const k = await ladeKern('synthetik.ts')

if (befehl === 'bauen') {
  const seiten = opt('seiten', Object.keys(SEITEN_VARIANTEN).join(',')).split(',')
  const teile = opt('teile', TEILE.join(',')).split(',')
  for (const sv of seiten) for (const t of teile) teil(k, sv, t, { neu: args.includes('--neu'), log })
} else if (befehl === 'punkt1') {
  const { schreibePunkt1, punkt1Text } = await import('./punkt1.mjs')
  const r = await schreibePunkt1(k, undefined, args.includes('--repo') ? new URL('../../../docs/r13', import.meta.url).pathname : null)
  log(punkt1Text(r))
} else if (befehl === 'auswerten') {
  const { auswerten } = await import('./auswerten.mjs')
  await auswerten(k, { log, repo: args.includes('--repo'), ...(opt('seiten') ? { seiten: opt('seiten').split(',') } : {}) })
} else if (befehl === 'mehrfach') {
  const { laufe, MEHRFACH_VERFAHREN, zusammenfassen } = await import('./mehrfach.mjs')
  laufe(opt('namen', Object.keys(MEHRFACH_VERFAHREN).join(',')).split(','), { log, neu: args.includes('--neu') })
  for (const z of zusammenfassen({ repo: args.includes('--repo') })) log(`${z.name}: real exakt ${z.real.exakt} F1 ${z.real.f1} · verändert ${z.real_veraendert.exakt} · synth ${z.synthetisch.exakt} · Negative real ${z.real.negativFehlzaehlrate}`)
} else if (befehl === 'ermuedung-test') {
  const { ermuedungTest } = await import('./endpruefung.mjs')
  await ermuedungTest(k, { log, freigabe: args.includes('--freigabe') })
} else {
  console.error(`Unbekannter Befehl ${befehl}`)
  process.exit(1)
}
