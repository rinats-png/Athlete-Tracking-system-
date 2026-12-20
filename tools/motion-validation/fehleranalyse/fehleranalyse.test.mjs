/** Prüffälle der festen Ursachenregeln (node --test). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gruppiere, ursachen } from './analyse.mjs'

const basis = { regel: 'deadlift', erwartet: 1, erkannt: 0, anteilOhneKydon: 0, anteilFehlend: 0, anteilAnsichtFalsch: 0, sichtMedian: 0.8, seitenwechsel: 0, verworfen: [], anforderungen: [], umfang: 120, startWinkel: 170, maxWinkel: 178, umkehrBestaetigt: 2, maeCsv: 5 }

test('Hauptursachen nach fester Reihenfolge', () => {
  assert.equal(ursachen({ ...basis, anteilFehlend: 0.5 })[0].id, 'trackingverlust')
  assert.equal(ursachen({ ...basis, sichtMedian: 0.3 })[0].id, 'sichtbarkeit_niedrig')
  assert.equal(ursachen({ ...basis, anteilAnsichtFalsch: 0.6 })[0].id, 'ansicht')
  assert.equal(ursachen({ ...basis, seitenwechsel: 2 })[0].id, 'seitentausch')
  assert.equal(ursachen({ ...basis, umfang: 20 })[0].id, 'umfang_zu_klein')
  assert.equal(ursachen({ ...basis, regel: 'hip_hinge', startWinkel: 60, maxWinkel: 178 })[0].id, 'startphase')
  assert.equal(ursachen({ ...basis, umkehrBestaetigt: 1 })[0].id, 'zyklus_nicht_geschlossen')
  assert.equal(ursachen({ ...basis, erkannt: 2, umkehrBestaetigt: 4 })[0].id, 'zusatzzyklen')
  assert.equal(ursachen({ ...basis, maeCsv: 25 })[0].id, 'winkelabweichung')
  assert.equal(ursachen(basis)[0].id, 'unklar')
})

test('Grenzwertfall wird von echter Ablehnung unterschieden', () => {
  const knapp = { id: 'hipDominant', signal: 'kneeHipRatio', take: 'start', op: 'atMost', bound: 0.85, value: 0.86, met: false }
  assert.equal(ursachen({ ...basis, verworfen: ['rejected:hipDominant'], anforderungen: [knapp] })[0].id, 'modell_grenzwert')
  assert.equal(ursachen({ ...basis, verworfen: ['rejected:hipDominant'], anforderungen: [{ ...knapp, value: 1.4 }] })[0].id, 'modell_abgelehnt')
})

test('Gruppierung: produktive Regel zuerst, Nebenursachen gezählt', () => {
  const f = (regel, produktiv, h, neben = []) => ({ verfahren: 'k', regel, produktiv, art: 'uebersehen', hauptursache: h, ursachen: [{ id: h }, ...neben.map((id) => ({ id }))], video: 'v' })
  const g = gruppiere([f('hip_hinge', false, 'startphase'), f('hip_hinge', false, 'startphase', ['winkelabweichung']), f('deadlift', true, 'modell_grenzwert')])
  assert.equal(g[0].regel, 'deadlift')
  assert.equal(g[1].anzahl, 2)
  assert.deepEqual(g[1].nebenursachen, { winkelabweichung: 1 })
})

test('Prüfliste: nur nicht aufgelöste Fälle', async () => {
  const { offen, prioritaet } = await import('./pruefliste.mjs')
  const f = (id, sicher, produktiv = true) => ({ produktiv, ursachen: [{ id, sicher }] })
  assert.equal(offen(f('startphase', 'hoch', false)), null)
  assert.equal(offen(f('modell_grenzwert', 'hoch')), null)
  assert.ok(offen(f('unklar', 'niedrig')))
  assert.ok(offen(f('trackingverlust', 'hoch')))
  assert.equal(offen(f('trackingverlust', 'hoch', false)), null)
  assert.ok(offen(f('modell_abgelehnt', 'mittel')))
  assert.ok(prioritaet({ produktiv: true, ursache: 'unklar' }) > prioritaet({ produktiv: false, ursache: 'unklar' }))
})

test('Hauptursache ist die sicherste Regel', () => {
  const u = ursachen({ ...basis, regel: 'hip_hinge', verworfen: ['rejected:hipDominant'], anforderungen: [{ id: 'hipDominant', signal: 'kneeHipRatio', take: 'turn', op: 'atMost', bound: 0.5, value: 0.86, met: false }], startWinkel: 89, maxWinkel: 166 })
  assert.equal(u[0].id, 'startphase')
  assert.equal(u[1].id, 'modell_abgelehnt')
})
