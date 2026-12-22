/**
 * Speicherwachstum der Videoanalyse (docs/r12/performance.md §13): Die
 * WebGL-Schicht der Erkennungsbibliothek (tasks-vision, Emscripten) vergibt
 * für jedes neue GL-Objekt eine neue Nummer und gibt sie nie wieder. Ihre
 * Tabellen (`GL.textures`, `GL.framebuffers`, `GL.syncs` …) wachsen darum mit
 * jedem verarbeiteten Bild, solange die Erkennung lebt — und die lebt als
 * Einzelstück die ganze Sitzung. Gelöschte Plätze stehen leer (`null`).
 *
 * Hier wird beim Kopieren des Ladeskripts genau diese eine Funktion ersetzt:
 * vergeben wird die kleinste freie Nummer (so verfahren auch native
 * GL-Treiber). `GL.counter` bleibt grösser als jede vergebene Nummer, weil die
 * Bibliothek Programmnummern dagegen prüft.
 *
 * Passt die Stelle nicht (andere Fassung der Bibliothek), bricht der Bau ab:
 * dann ist neu zu prüfen, ob die Ersetzung noch nötig und richtig ist.
 * Änderung an Apache-2.0-Code: die geänderte Stelle trägt den Vermerk in der
 * ausgelieferten Datei selbst.
 */

const ORIGINAL = `  getNewId: table => {
    var ret = GL.counter++;
    for (var i = table.length; i < ret; i++) {
      table[i] = null;
    }
    // Skip over any non-null elements that might have been created by
    // glBindBuffer.
    while (table[ret]) {
      ret = GL.counter++;
    }
    return ret;
  },`

export const PATCHED_GET_NEW_ID = `  getNewId: table => {
    // Von KYDON geändert: freie Nummern wiederverwenden (scripts/mediapipeGl.ts).
    var ret = 1;
    while (table[ret]) ret++;
    for (var i = table.length; i < ret; i++) {
      table[i] = null;
    }
    if (ret >= GL.counter) GL.counter = ret + 1;
    return ret;
  },`

/** Ladeskript mit wiederverwendeten GL-Nummern; wirft, wenn die Stelle nicht genau einmal vorkommt. */
export function reuseGlIds(loader: string): string {
  const parts = loader.split(ORIGINAL)
  if (parts.length !== 2) throw new Error(`MediaPipe-Ladeskript: getNewId ${parts.length - 1}-mal gefunden statt einmal (andere Fassung von @mediapipe/tasks-vision?)`)
  return parts.join(PATCHED_GET_NEW_ID)
}
