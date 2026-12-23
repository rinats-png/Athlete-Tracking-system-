// Zuerst: zod ohne Codeerzeugung (CSP ohne 'unsafe-eval'), dann der Schutz vor
// einem neueren Bestand. Erst danach wird die App geladen: jedes ihrer Module
// dürfte sonst schon schreiben.
import './lib/zodOhneEval'
import { findNewerData, showNewerData } from './lib/newerData'
import { CURRENT_SCHEMA_VERSION } from './lib/store/schema'
import { setupPwaUpdates, updateNow } from './lib/pwaUpdate'

void findNewerData(CURRENT_SCHEMA_VERSION).then((newer) => {
  if (!newer) return void import('./start')
  // Damit eine neuere Auslieferung ankommt.
  setupPwaUpdates()
  showNewerData(newer, updateNow)
})
