/**
 * Prüffall: Fallvergleich je Video (R13, Zählabweichungen).
 *
 * Prüft die veröffentlichte Maschinendatei `docs/r13/zaehlabweichungen-fallvergleich.json` auf innere Konsistenz
 * und auf die belegten Zuordnungen (F1 bis F3, ee280, 6dde). Ohne Datenzugriff: liest nur das Repo.
 *
 *   node --test tools/motion-validation/zaehlabweichung/fallvergleich.test.mjs
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(hier, '../../..')
const d = JSON.parse(readFileSync(path.join(repo, 'docs/r13/zaehlabweichungen-fallvergleich.json'), 'utf8'))

test('A: Format und Zählcode-Kennzeichnung', () => {
  assert.equal(d.format, 'kydon.zaehlabweichung.fallvergleich.v1')
  assert.equal(d.n_videos, 131)
  assert.match(d.zaehlcode.jetzt[0], /^4e5e00df[0-9a-f]{56}$/)
  assert.equal(d.zaehlcode.r13_21c, 'd88cc53b1ca12966')
})

test('B: Summen stimmen mit den Zeilen überein', () => {
  const s = d.summen.mediapipe_lite_131
  assert.equal(s.S0_mp, 103)
  assert.equal(s.JETZT_mp_r13p, 102)
  assert.equal(s.JETZT_schwelle_r13p, 105)
  assert.equal(s.R13_21C_schwelle_0_30, 106)
  assert.equal(s.berichtet_r13_20.schwelle, 107)
  const m = d.summen.movenet_stichprobe_30
  assert.equal(m.thunder_schwelle_jetzt, d.zeilen_movenet_stichprobe.filter((z) => z.Thunder.schwelle.wdh === 1).length)
  assert.equal(m.lightning_schwelle_jetzt, d.zeilen_movenet_stichprobe.filter((z) => z.Lightning.schwelle.wdh === 1).length)
  assert.equal(d.zeilen_movenet_stichprobe.length, 30)
})

test('C: Belegte Einzelfälle sind enthalten und mit dem Befund verknüpft', () => {
  const mp = Object.fromEntries(d.zeilen_mediapipe_abweichend.map((z) => [z.kurz, z]))
  assert.deepEqual(mp.ec553c872134.faelle, ['F3'])
  assert.equal(mp.ec553c872134.vorhersage['JETZT mp (r13p)'].wdh, 0)
  assert.equal(mp.ec553c872134.vorhersage['JETZT mp (r13p)'].grund, 'kein Eintrag im Zählprotokoll')
  assert.equal(mp.ee280eb86030.vorhersage['JETZT schwelle (r13p)'].wdh, 0)
  assert.equal(mp['6dde140dca06'].vorhersage['R13.21C schwelle0.30'].wdh, 2)
  const mn = Object.fromEntries(d.zeilen_movenet_stichprobe.map((z) => [z.kurz, z]))
  assert.deepEqual(mn['0b3c31c39a78'].faelle, ['F1'])
  assert.equal(mn['0b3c31c39a78'].Thunder.schwelle.grund, 'Pose: unstable')
  assert.deepEqual(mn['6828b5542b93'].faelle, ['F2'])
  assert.equal(mn['6828b5542b93'].Lightning.schwelle.grund, 'Pose: occluded')
})

test('D: Jede Nullzählung hat einen Grund', () => {
  for (const z of d.zeilen_mediapipe_abweichend) {
    for (const [lauf, v] of Object.entries(z.vorhersage)) {
      if (v && v.wdh === 0) assert.ok(v.grund, `${z.kurz} ${lauf}: Grund fehlt`)
    }
  }
})
