/**
 * R13.20-K · Nachentscheide auf dem Zyklus-Datensatz: Grenzwertvarianten
 * (Punkt 3) und Fehlzählschutz (Punkt 4). Rein, ohne Dateizugriff; die
 * Parameter wählt `auswerten.mjs` innerhalb der Trainingsfalten.
 *
 * Ein Verfahren ist `{ grenze, schutz }`:
 *
 * grenze.art (nur Regel deadlift; Kniebeugen über `knieHuefte`):
 *   fest          App: hipDominant ≤ 0,85
 *   wert          feste andere Grenze (Gitter 0,85–1,0; Gegenprobe zu R13-X2)
 *   proportion    Grenze = 0,85 + a·(Oberschenkel/Rumpf − p0)   (p0 = Median der Trainingspersonen)
 *   kalibrierung  Grenze = min(kappe, max(0,85, Kalibrierwert + 0,05)); Kalibrierwert aus den ersten
 *                 zwei Aufnahmen der Person (bekannte Übung); ohne Kalibrierung gilt die Kappe
 *   phase         Grenze 0,85, wenn die Hüfte im Zyklus tiefer als h0 gebeugt war, sonst b
 *                 (bei flacher Ausgangsstellung ist das Verhältnis ein Quotient kleiner Winkel)
 *   kombination   statt hipDominant: mindestens 2 von 3 — Verhältnis ≤ 0,85, Hüfte über Knie ≥ hk,
 *                 Rumpf am Start ≤ tr (Grad gegen die Waagerechte)
 *   logistisch    statt hipDominant: logistische Regression auf (Verhältnis, Hüfte über Knie, Rumpf),
 *                 zählt ab p ≥ 0,5
 *   Allen gemeinsam: handsBelowKnee, Messqualität und «verdeckt» wie die App.
 * grenze.knieHuefte: Grenze von kneeAndHip für front_squat/back_squat (App 0,8).
 *
 * schutz (alle Regeln, nach dem Entscheid, kausal in Zählreihenfolge):
 *   zeitlich:          dmin (Mindestdauer s), tArm (Scharfschaltung: Zyklusbeginn mind. tArm s nach
 *                      dem ersten Bild mit Person)
 *   bewegungsabhängig: sprungMax (größter Bildsprung des Zählwinkels im Zyklus, Grad), lueckeMax (s ohne
 *                      Winkel im Zyklus), romRel (Umfang ≥ romRel · Median der bisher gezählten)
 */
import { appEntscheid } from './zyklen.mjs'

export const FEST = { grenze: { art: 'fest' }, schutz: {} }

const sig = (x) => 1 / (1 + Math.exp(-x))

/** Merkmalsvektor für die logistische Variante (null = nicht messbar). */
export const MERKMALE = ['hipDominant', 'x_hueftUeberKnieStart', 'x_rumpfStart']

export function logistischWahrscheinlichkeit(modell, z) {
  let s = modell.b
  MERKMALE.forEach((m, i) => {
    const v = z.werte[m] ?? modell.mittel[i]
    s += modell.w[i] * ((v - modell.mittel[i]) / modell.sd[i])
  })
  return sig(s)
}

/** Logistische Regression (L2, Klassen gewichtet, Gradientenabstieg). */
export function lerneLogistisch(pos, neg, { l2 = 0.1, schritte = 1500, rate = 0.1 } = {}) {
  const alle = [...pos, ...neg]
  const mittel = MERKMALE.map((m) => {
    const xs = alle.map((z) => z.werte[m]).filter((v) => v != null)
    return xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
  })
  const sd = MERKMALE.map((m, i) => {
    const xs = alle.map((z) => z.werte[m]).filter((v) => v != null)
    const v = xs.reduce((a, b) => a + (b - mittel[i]) ** 2, 0) / Math.max(1, xs.length - 1)
    return Math.sqrt(v) || 1
  })
  const X = alle.map((z) => MERKMALE.map((m, i) => ((z.werte[m] ?? mittel[i]) - mittel[i]) / sd[i]))
  const y = alle.map((_, i) => (i < pos.length ? 1 : 0))
  const g = alle.map((_, i) => (i < pos.length ? alle.length / (2 * pos.length) : alle.length / (2 * neg.length)))
  const w = MERKMALE.map(() => 0)
  let b = 0
  for (let s = 0; s < schritte; s++) {
    const gw = w.map(() => 0)
    let gb = 0
    for (let i = 0; i < X.length; i++) {
      const p = sig(b + X[i].reduce((a, x, j) => a + x * w[j], 0))
      const e = (p - y[i]) * g[i]
      gb += e
      X[i].forEach((x, j) => (gw[j] += e * x))
    }
    b -= (rate * gb) / X.length
    w.forEach((_, j) => (w[j] -= rate * (gw[j] / X.length + l2 * w[j])))
  }
  return { w, b, mittel, sd, n: { pos: pos.length, neg: neg.length } }
}

function deadliftGrenze(g, u, z) {
  switch (g.art) {
    case 'proportion':
      return u.proportion == null ? 0.85 : 0.85 + g.a * (u.proportion - g.p0)
    case 'kalibrierung': {
      const kal = g.kalibrierung?.[u.person]
      return kal == null ? g.kappe : Math.min(g.kappe, Math.max(0.85, kal + 0.05))
    }
    case 'wert':
      return g.wert
    case 'phase':
      return z.werte.x_hueftMin != null && z.werte.x_hueftMin <= g.h0 ? 0.85 : g.b
    default:
      return 0.85
  }
}

/** Entscheid über einen Zyklus (ohne Schutz). */
export function grenzEntscheid(k, u, z, g = { art: 'fest' }) {
  const regel = u.regel
  if (regel === 'front_squat' || regel === 'back_squat') return appEntscheid(k, regel, z, g.knieHuefte != null ? { kneeAndHip: g.knieHuefte } : {})
  if (regel !== 'deadlift') return appEntscheid(k, regel, z)
  if (g.art === 'kombination' || g.art === 'logistisch') {
    // hipDominant entscheidet nicht mehr allein; «verdeckt» bleibt, wenn das Verhältnis fehlt (wie die App).
    const a = appEntscheid(k, regel, z, { hipDominant: Infinity })
    if (!a.zaehlt) return a
    if (g.art === 'kombination') {
      const t = [z.werte.hipDominant != null && z.werte.hipDominant <= 0.85, z.werte.x_hueftUeberKnieStart != null && z.werte.x_hueftUeberKnieStart >= g.hk, z.werte.x_rumpfStart != null && z.werte.x_rumpfStart <= g.tr]
      return t.filter(Boolean).length >= 2 ? a : { zaehlt: false, grund: 'kombination' }
    }
    return logistischWahrscheinlichkeit(g.modell, z) >= 0.5 ? a : { zaehlt: false, grund: 'logistisch' }
  }
  if (g.art === 'fest') return appEntscheid(k, regel, z)
  return appEntscheid(k, regel, z, { hipDominant: deadliftGrenze(g, u, z) })
}

const medianVon = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Zählzeitpunkte einer Einheit unter einem Verfahren. */
export const ereignisse = (k, u, v = FEST) => gezaehlteZyklen(k, u, v).map((z) => z.zaehlT)

/** Die gezählten Zyklen einer Einheit unter einem Verfahren (in Zählreihenfolge). */
export function gezaehlteZyklen(k, u, v = FEST) {
  const s = v.schutz ?? {}
  const gezaehlt = []
  for (const z of u.zyklen) {
    if (!grenzEntscheid(k, u, z, v.grenze).zaehlt) continue
    if (s.dmin && z.dauer < s.dmin) continue
    if (s.tArm && u.ersteMitPunkten != null && z.startT - u.ersteMitPunkten < s.tArm) continue
    if (s.sprungMax && z.sprung > s.sprungMax) continue
    if (s.lueckeMax && z.luecke > s.lueckeMax) continue
    if (s.romRel && gezaehlt.length && z.rom < s.romRel * medianVon(gezaehlt.map((x) => x.rom))) continue
    gezaehlt.push(z)
  }
  return gezaehlt
}

/** Kurzname eines Verfahrens für Berichte. */
export function verfahrensName(v) {
  const g = v.grenze ?? { art: 'fest' }
  const gp = { fest: 'fest', wert: `hipDominant≤${g.wert}`, proportion: `prop(a=${g.a})`, kalibrierung: `kal(kappe=${g.kappe})`, phase: `phase(h0=${g.h0},b=${g.b})`, kombination: `komb(hk=${g.hk},tr=${g.tr})`, logistisch: 'logist' }[g.art]
  const s = v.schutz ?? {}
  const sp = Object.entries(s)
    .filter(([, x]) => x)
    .map(([n, x]) => `${n}=${x}`)
    .join(',')
  return `${gp}${g.knieHuefte != null ? `,kh=${g.knieHuefte}` : ''}${sp ? ` | ${sp}` : ''}`
}
