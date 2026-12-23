// Theme vor dem ersten Paint setzen, damit es nicht kurz aufblitzt.
//
// Eine eigene Datei und kein Inline-Skript: die Inhaltsrichtlinie der
// Auslieferung erlaubt Skripte nur von der eigenen Herkunft (`script-src
// 'self'`), und ein Inline-Skript zählt nicht dazu. Als Inline-Block wurde
// dieses Skript in Produktion still blockiert — das Theme blitzte also genau
// so auf, wie es nicht sollte. Als Datei läuft es.
//
// Der alte Schlüssel wird noch gelesen: dieses Skript läuft vor dem Umzug
// der Speicherschlüssel (src/lib/store/migrateStorage.ts), und ein Nutzer der
// alten App soll beim ersten Start nach dem Update nicht ein falsches Theme
// aufblitzen sehen.
(function () {
  try {
    var stored = localStorage.getItem('kydon.theme') || localStorage.getItem('baseline.theme');
    if (stored === 'light' || stored === 'dark') {
      document.documentElement.setAttribute('data-theme', stored);
    }
  } catch (e) {
    /* Private Mode o. ä. — dann gilt die Systemeinstellung. */
  }
})();

// Kommt das Startpaket nicht an, bleibt die Seite leer und nichts darin kann etwas dagegen tun: so
// beim Neuladen ohne Netz, während der Service Worker die Fassung wechselt. Dann einmal neu laden,
// und noch einmal, sobald ein anderer Service Worker übernimmt. Höchstens einmal je Minute.
window.addEventListener('error', function (e) {
  var s = e.target;
  if (!s || s.tagName !== 'SCRIPT' || s.type !== 'module' || document.querySelector('#root > *')) return;
  // Unter /assets/ ist auch ein 404 ein Jahr haltbar: erst am Zwischenspeicher vorbei holen, sonst
  // bekäme jedes Neuladen dieselbe Antwort. Das gilt bei jedem Fehlschlag, auch wenn nicht neu geladen wird.
  var frisch = fetch(s.src, { cache: 'reload' }).then(
    function (r) { return r.arrayBuffer().then(function () { return r.ok; }); }
  ).catch(function () { return false; });
  function neu(da) {
    // Je Minute ein Versuch, und noch einer, wenn die Datei inzwischen wieder da ist.
    var merke = da ? 'kydon.startDa' : 'kydon.startNeu';
    try {
      var zuletzt = Number(sessionStorage.getItem(merke) || 0);
      if (Date.now() - zuletzt < 60000) return;
      sessionStorage.setItem(merke, String(Date.now()));
    } catch (f) {
      return;
    }
    location.reload();
  }
  var sw = navigator.serviceWorker;
  if (sw) {
    sw.addEventListener('controllerchange', function () { location.reload(); });
    sw.getRegistration().then(function (r) { if (r) return r.update(); }).catch(function () {});
  }
  setTimeout(function () { frisch.then(neu); }, 1000);
}, true);
