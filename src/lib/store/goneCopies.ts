import { KEY, OWN, isRecord, isSlot, readSlots, withSnapshots } from './backup'
import type { StoredData } from './localStore'
import { withoutGone } from '@/domain/gone'

/**
 * Was hier gelöscht ist, geht auch aus den Zweitschriften der übrigen Fassungen.
 * Sie selbst bleiben: Ein Fenster mit älterer Fassung braucht seine noch.
 *
 * DER FEHLER, DEN DAS BEHEBT: Nach dem Aktualisieren schreibt niemand mehr die
 * der vorigen Fassung. Wer danach eine Person löschte, deren Name und Angaben
 * standen dort weiter.
 *
 * `stillHere`: Hat inzwischen das Konto gewechselt, liegen dort die eines anderen.
 */
export const clearGone = (data: StoredData, stillHere: () => boolean): Promise<boolean> =>
  withSnapshots<boolean>('readwrite', (store, done) => {
    readSlots(store, (slots) => {
      if (!stillHere()) return done(false)
      for (const [key, record] of slots) {
        if (key === OWN || !isSlot(key) || !isRecord(record)) continue
        const left = withoutGone(record.data, data)
        if (left === record.data) continue
        if (left) store.put({ ...record, data: left }, key)
        else if (key === KEY) store.put({}, KEY)
        else store.delete(key)
      }
      done(true)
    })
  }, false)
