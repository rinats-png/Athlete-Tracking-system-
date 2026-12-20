/**
 * Rechenkosten je Kamerabild für C (TCN, Streaming) und D (SPRING-DTW) in JavaScript – Näherung für den
 * Browser. Gemessen auf der Entwicklungsmaschine (Node, ein Thread); Mobilgeräte sind NICHT gemessen.
 * Gewichte sind Zufallszahlen in der Form der trainierten Modelle (Kosten hängen nur von der Form ab).
 *
 *   node tools/motion-validation/fusion/kosten.mjs [kanaele=32] [dilatationen=1,2,4,8,16] [vorlagen=20] [laenge=40]
 */
const [C = 32, DIL = '1,2,4,8,16', K = 20, L = 40] = process.argv.slice(2)
const kan = Number(C)
const dil = String(DIL).split(',').map(Number)
const F = 43
const FD = 13
const zuf = (n) => Float32Array.from({ length: n }, () => Math.random() - 0.5)

// --- TCN-Schritt ---
const W = { inp: zuf(kan * F), inpB: zuf(kan), head: zuf(3 * kan), headB: zuf(3), bl: dil.map((d) => ({ d, conv: zuf(kan * kan * 3), convB: zuf(kan), mix: zuf(kan * kan), mixB: zuf(kan), puf: Array.from({ length: 2 * d + 1 }, () => new Float32Array(kan)), pos: 0 })) }
function tcnSchritt(x) {
  let h = new Float32Array(kan)
  for (let o = 0; o < kan; o++) { let s = W.inpB[o]; for (let i = 0; i < F; i++) s += W.inp[o * F + i] * x[i]; h[o] = s }
  for (const b of W.bl) {
    const r = b.puf[b.pos]
    for (let i = 0; i < kan; i++) r[i] = h[i] > 0 ? h[i] : 0
    const n = b.puf.length
    const y = new Float32Array(kan)
    for (let o = 0; o < kan; o++) {
      let s = b.convB[o]
      for (let k = 0; k < 3; k++) {
        const p = b.puf[(b.pos - (2 - k) * b.d + n * 4) % n]
        for (let i = 0; i < kan; i++) s += b.conv[(o * kan + i) * 3 + k] * p[i]
      }
      y[o] = s > 0 ? s : 0
    }
    for (let o = 0; o < kan; o++) { let s = b.mixB[o]; for (let i = 0; i < kan; i++) s += b.mix[o * kan + i] * y[i]; h[o] += s }
    b.pos = (b.pos + 1) % n
  }
  const out = new Float32Array(3)
  for (let o = 0; o < 3; o++) { let s = W.headB[o]; for (let i = 0; i < kan; i++) s += W.head[o * kan + i] * (h[i] > 0 ? h[i] : 0); out[o] = s }
  return out
}

// --- SPRING-Schritt für K Vorlagen der Länge L ---
const vorl = Array.from({ length: Number(K) }, () => zuf(Number(L) * FD))
const zust = vorl.map(() => ({ D: new Float64Array(Number(L) + 1).fill(Infinity), Ln: new Float64Array(Number(L) + 1) }))
function springSchritt(x) {
  let best = Infinity
  for (let v = 0; v < vorl.length; v++) {
    const y = vorl[v]
    const { D: vD, Ln: vL } = zust[v]
    const D = new Float64Array(Number(L) + 1)
    const Ln = new Float64Array(Number(L) + 1)
    D[0] = 0
    for (let j = 1; j <= L; j++) {
      let c = 0
      for (let k = 0; k < FD; k++) { const d = x[k] - y[(j - 1) * FD + k]; c += d * d }
      c = Math.sqrt(c)
      let b = j > 1 ? vD[j - 1] : 0, l = j > 1 ? vL[j - 1] : 0
      if (vD[j] < b) { b = vD[j]; l = vL[j] }
      if (j > 1 && D[j - 1] < b) { b = D[j - 1]; l = Ln[j - 1] }
      D[j] = b + c; Ln[j] = l + 1
    }
    zust[v].D = D; zust[v].Ln = Ln
    best = Math.min(best, D[L] / Ln[L])
  }
  return best
}

function miss(fn, dim, n = 3000) {
  const xs = Array.from({ length: 64 }, () => zuf(dim))
  for (let i = 0; i < 300; i++) fn(xs[i % 64])
  const t0 = performance.now()
  for (let i = 0; i < n; i++) fn(xs[i % 64])
  return ((performance.now() - t0) / n) * 1000
}
const tcnUs = miss(tcnSchritt, F)
const dtwUs = miss(springSchritt, FD)
const params = kan * F + kan + 3 * kan + 3 + dil.length * (kan * kan * 3 + kan + kan * kan + kan)
console.log(JSON.stringify({ tcn: { kanaele: kan, dilatationen: dil, parameter: params, usJeBild: +tcnUs.toFixed(2), kbFloat32: +(params * 4 / 1024).toFixed(1), kbInt8: +(params / 1024).toFixed(1) }, dtw: { vorlagen: Number(K), laenge: Number(L), merkmale: FD, usJeBild: +dtwUs.toFixed(2), zustandKb: +((Number(K) * (Number(L) + 1) * 16) / 1024).toFixed(1) }, node: process.version }))
