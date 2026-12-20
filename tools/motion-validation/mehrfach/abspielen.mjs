/**
 * Veränderte Wiedergabe realer Markerdaten (R13.20-V). Rein, ohne Dateien.
 *
 * Ein PLAN beschreibt, wie eine Aufnahme abgespielt wird — jede Veränderung
 * eines realen Satzes ist damit dokumentiert und reproduzierbar:
 *
 *   { art: 'abschnitt', von, bis, faktor = 1 }       Quellzeit von→bis, Zeitdehnung faktor (> 1 langsamer)
 *   { art: 'rueckwaerts', von, bis, faktor = 1 }     derselbe Abschnitt rückwärts (bis→von)
 *   { art: 'halten', bei, dauer }                    Bild der Quellzeit `bei` stehen lassen (Pause, Stand)
 *
 * Die Ausgabezeit beginnt bei 0. Zwischen Quellbildern wird linear
 * interpoliert (wie `projektion.mjs` → `zeitreihe`). `zeitImPlan` bildet
 * eine Quellzeit (z. B. eine Wiederholungsmarke) auf die Ausgabezeit ab —
 * nur über vorwärts gespielte Abschnitte, sonst null.
 */

/** Dauer eines Planschritts in Ausgabezeit (s). */
export function schrittDauer(s) {
  if (s.art === 'halten') return s.dauer
  if (s.art === 'abschnitt' || s.art === 'rueckwaerts') return (s.bis - s.von) * (s.faktor ?? 1)
  throw new Error(`Planschritt ${s.art} unbekannt`)
}

export const planDauer = (plan) => plan.reduce((d, s) => d + schrittDauer(s), 0)

/** Quellzeit zur Ausgabezeit t. */
export function quellZeit(plan, t) {
  let a = 0
  for (let i = 0; i < plan.length; i++) {
    const s = plan[i]
    const d = schrittDauer(s)
    if (t < a + d || i === plan.length - 1) {
      const tau = Math.min(Math.max(t - a, 0), d)
      if (s.art === 'halten') return s.bei
      const f = s.faktor ?? 1
      return s.art === 'abschnitt' ? s.von + tau / f : s.bis - tau / f
    }
    a += d
  }
  return plan.length ? quellZeit(plan, 0) : 0
}

/**
 * Ausgabezeit einer Quellzeit über den ersten vorwärts gespielten Abschnitt,
 * der sie enthält. `rand`: 'beginn' verlangt von ≤ tq < bis (eine Marke am
 * Abschnittsende gehört zum nächsten Abschnitt, z. B. nach einer Pause),
 * 'ende' verlangt von < tq ≤ bis, sonst beide Grenzen eingeschlossen.
 */
export function zeitImPlan(plan, tq, rand = null) {
  const e = 1e-9
  let a = 0
  for (let i = 0; i < plan.length; i++) {
    const s = plan[i]
    const drin = rand === 'beginn' ? tq >= s.von - e && tq < s.bis - e : rand === 'ende' ? tq > s.von + e && tq <= s.bis + e : tq >= s.von - e && tq <= s.bis + e
    if (s.art === 'abschnitt' && drin) return a + (tq - s.von) * (s.faktor ?? 1)
    a += schrittDauer(s)
  }
  return null
}

/** Startzeit (Ausgabe) jedes Planschritts. */
export function schrittAnfaenge(plan) {
  const out = []
  let a = 0
  for (const s of plan) {
    out.push(a)
    a += schrittDauer(s)
  }
  return out
}

/** 33 Punkte (je [x, y, z]) zur Quellzeit tq aus einer Rohreihe (Float32Array n × 33 × 3). */
export function punkteBei(q, tq) {
  const x = (tq - q.t0) * q.fs
  const k = Math.min(q.n - 2, Math.max(0, Math.floor(x)))
  const a = Math.min(1, Math.max(0, x - k))
  const r = q.roh
  const out = new Array(33)
  for (let i = 0; i < 33; i++) {
    const p = (k * 33 + i) * 3
    const n = ((k + 1) * 33 + i) * 3
    out[i] = [r[p] + (r[n] - r[p]) * a, r[p + 1] + (r[n + 1] - r[p + 1]) * a, r[p + 2] + (r[n + 2] - r[p + 2]) * a]
  }
  return out
}

/** Den Plan mit `fps` abspielen: [{ t, p3 }]. */
export function abspielen(q, plan, fps) {
  const dauer = planDauer(plan)
  const m = Math.floor(dauer * fps + 1e-9)
  const out = []
  for (let j = 0; j <= m; j++) {
    const t = j / fps
    out.push({ t, p3: punkteBei(q, quellZeit(plan, t)) })
  }
  return out
}
