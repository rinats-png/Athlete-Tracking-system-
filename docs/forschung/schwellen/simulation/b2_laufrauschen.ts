// nr 48: Was geschieht oberhalb der Kappung bei 25 px und ohne Rauschwert?
// Annahmen: kuenstlicher Laeufer der App (randomRunner in checkChain), 60 B/s, Saaten fest.
import { checkChain, errorBandForVideo, bound95 } from '@/domain/gaitSynthetic'
const f = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : 'NaN')
const probe = await checkChain(60, 3, 6, 11)
console.log('Faktor Rauschen rel je px', (probe.noiseMeasuredRel / 3).toExponential(3))
for (const px of [3, 10, 25, 35, 50, 75, 100]) {
  const c = await checkChain(60, px, 24, 77)
  const got = c.cadence.length
  const band = await errorBandForVideo(60, c.noiseMeasuredRel, { runs: 24 })
  console.log('wahr px', px, 'Laeufe mit Ergebnis', got, '/24 | gemessenes Rauschen rel', f(100 * c.noiseMeasuredRel), '% | im Band benutzt px', f(band.noisePx),
    '| echter Fehler95 vs Band: Frequenz', f(bound95(c.cadence)), f(band.cadence95), 'Aufsatz', f(bound95(c.strikeMean)), f(band.strikeMean95), 'Kontakt ms', f(bound95(c.contactMeanMs)), f(band.contactMean95Ms))
}
const none = await errorBandForVideo(60, NaN, { runs: 24 })
console.log('Rauschen unbekannt -> px', none.noisePx, 'Band Frequenz', f(none.cadence95), 'Aufsatz', f(none.strikeMean95))
