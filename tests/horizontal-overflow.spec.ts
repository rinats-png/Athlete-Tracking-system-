import { expect, test } from "@playwright/test";
import { openDemo, openGuest } from "./helpers";

const ROUTES = ["/", "/tests", "/verlauf", "/profil", "/analyse", "/diagnostik/neu", "/bericht", "/suche?q=kraft"];

/**
 * Keine Seite darf seitlich aus dem Bildschirm laufen.
 *
 * Gemessener Fehler, gegen den dieser Fall steht: der Untertitel einer Fläche
 * war auf Nichtumbruch gesetzt. Damit war er die breiteste Stelle der Seite,
 * die Rasterspalte richtete sich nach ihm, und die Profilseite war auf dem
 * Telefon 922 statt 412 Pixel breit — man musste waagerecht schieben, um die
 * Eingabefelder zu sehen. Auffällig war es nicht: die Seite sah normal aus,
 * nur ein Teil stand ausserhalb.
 */
test.describe("Seitliches Überlaufen", () => {
  for (const route of ROUTES) {
    test(`${route} passt in die Bildschirmbreite`, async ({ page }) => {
      await openDemo(page);
      await page.goto(route, { waitUntil: "domcontentloaded" });
      // Warten, bis nachgeladene Inhalte stehen — ein Diagramm, das später
      // kommt, könnte die Breite noch verändern.
      await page.waitForTimeout(300);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      // Ein Pixel Toleranz für Rundung bei ungeraden Gerätepixelverhältnissen.
      expect(scrollWidth, `${route}: ${scrollWidth} statt ${clientWidth}`).toBeLessThanOrEqual(
        clientWidth + 1,
      );
    });
  }

  test("auch mit aufgeklapptem Katalog bleibt der Terminentwurf in der Breite", async ({
    page,
  }) => {
    // Eingeklappt war die breiteste Stelle der Seite unsichtbar: die Reihe der
    // Fähigkeits-Chips. Der Fall öffnet sie deshalb ausdrücklich.
    await openDemo(page);
    await page.goto("/diagnostik/neu", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /^Anzeigen$/ }).click();
    await page.waitForTimeout(200);
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `${scrollWidth} statt ${clientWidth}`).toBeLessThanOrEqual(clientWidth + 1);
  });

  test("auch mit gewählter Disziplin bleibt das Profil in der Breite", async ({ page }) => {
    // Die Sportartauswahl führt die längsten Texte der App: Disziplinnamen,
    // Begründung und Testliste stehen dort untereinander.
    await openGuest(page);
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem("kydon.data.v1") ?? "{}");
      Object.assign(store.athletes[0].profile, { disciplineId: "special_forces", sportCategoryId: "tactical" });
      localStorage.setItem("kydon.data.v1", JSON.stringify(store));
    });
    await page.goto("/profil", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Hauptsportart ändern" }).click();
    await page.waitForTimeout(200);
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });
});

/**
 * R11.8: Bei der Abtastung aller Routen in 12 Breiten fiel nur das Tagebuch auf. Bei 320 px
 * ragten die Vierzehn-Tage-Streifen 36 px über den Rand. Ursache war die vorläufige
 * Diagrammbreite von 320 px, die eine Rasterspalte ohne `min-w-0` aufgeweitet hat; das
 * anschließende Messen las dann die zu breite Spalte zurück.
 */
test("R11.8 Tagebuch passt bei 320 px in die Breite", async ({ page }) => {
  await openDemo(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/tagebuch", { waitUntil: "domcontentloaded" });
  await page.getByRole("img", { name: /Gewicht/ }).first().waitFor();
  await page.waitForTimeout(300);
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${scrollWidth} statt ${clientWidth}`).toBeLessThanOrEqual(clientWidth + 1);
});

/** R11.8: Lange zusammengesetzte Wörter (nl «Wedstrijduithoudingsvermogen») brechen um, statt die Seite zu verbreitern. */
test("R11.8 Übersicht passt bei 320 px auch auf Niederländisch", async ({ page }) => {
  await openDemo(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.evaluate(() => localStorage.setItem("kydon.locale", "nl"));
  await page.goto("/uebersicht", { waitUntil: "domcontentloaded" });
  await page.getByTestId("lever-panel").getByText(/Wedstrijduithoudingsvermogen/).first().waitFor();
  await page.getByRole("heading", { name: "Ontwikkelpunten" }).waitFor();
  await page.waitForTimeout(300);
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${scrollWidth} statt ${clientWidth}`).toBeLessThanOrEqual(clientWidth + 1);
});

/** R11.8: Einzeln stehende Links sind mindestens 44 px hoch, nicht nur so hoch wie ihre Textzeile. */
test("R11.8 einzelne Links haben eine ausreichende Trefferfläche", async ({ page }) => {
  await openDemo(page);
  await page.goto("/sportanalyse", { waitUntil: "domcontentloaded" });
  const link = page.getByRole("link", { name: "Simulation erfassen" }).first();
  await link.waitFor();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("R12.0 Quellenlinks in Fuel sind mindestens 24 px hoch (WCAG 2.5.8)", async ({ page }) => {
  // Einzeln stehende Literaturangaben in Listen sind kein Fließtext: die Ausnahme
  // für Links im Satz greift nicht. Vorher 14 px hoch bei 2 px Abstand.
  await page.setViewportSize({ width: 1280, height: 900 });
  await openDemo(page);
  await page.goto("/fuel", { waitUntil: "domcontentloaded" });
  const links = page.locator('li > a[href^="http"]');
  await links.first().waitFor();
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const b = await links.nth(i).boundingBox();
    if (b) expect(b.height).toBeGreaterThanOrEqual(24);
  }
});

// Lange Übungsnamen ohne Trennstelle («Kurzhantel/Langhantel») schoben den Satzlogger über den Rand.
for (const width of [320, 390]) {
  test(`Satzlogger mit langem Übungsnamen bleibt bei ${width} px in der Breite`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openDemo(page);
    await page.goto("/plan/frei/neu", { waitUntil: "domcontentloaded" });
    await page.getByTestId("free-search").fill("Thruster");
    await page.getByTestId("free-add-EX_OLY_076_FRONT_SQUAT_THRUSTER").click();
    await page.getByTestId("free-build-start").click();
    await page.getByTestId("setlog-stage-close").click();
    const name = page.getByTestId("setlog-focus-name");
    await expect(name).toBeVisible();
    const box = (await name.evaluate((el) => {
      const r = document.createRange(); r.selectNodeContents(el);
      return r.getBoundingClientRect().right;
    }));
    expect(box).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

/** Der Tabellenimport lief bei 320 px quer, je nach Sprache leer oder mit geladener Datei. */
for (const lang of ["de", "en", "es", "fr", "nl", "da", "nb", "sv"]) {
  test(`Tabellenimport passt bei 320 px in die Breite (${lang})`, async ({ page }) => {
    await openDemo(page);
    await page.setViewportSize({ width: 320, height: 800 });
    // Als Trainer, mit langem Namen ohne Trennstelle: dann steht auch die Zielperson da.
    await page.evaluate((l) => {
      localStorage.setItem("kydon.locale", l);
      const store = JSON.parse(localStorage.getItem("kydon.data.v1")!);
      Object.assign(store, { role: "coach", appMode: "coach" });
      store.athletes[0].name = "Testpersonmitsehrlangemnamenohnetrennstelle";
      localStorage.setItem("kydon.data.v1", JSON.stringify(store));
    }, lang);
    await page.goto("/profil/import", { waitUntil: "domcontentloaded" });
    const file = page.locator('input[type="file"]');
    await page.getByTestId("import-target").waitFor();
    await file.waitFor({ state: "attached" });
    const wide = () => page.evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      who: [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("table"))
        .slice(0, 4).map((e) => `${e.tagName}.${e.className} «${e.textContent?.slice(0, 40)}»`),
    }));
    expect(await wide(), "ohne Datei").toMatchObject({ over: 0 });
    await file.setInputFiles({ name: "werte.csv", mimeType: "text/csv", buffer: Buffer.from("Datum;Griffkraft;Bemerkungsspalteohnetrennstelle\n2026-05-04;48,5;gut\n2026-06-04;999;hoch") });
    await page.locator("select").first().waitFor();
    await page.waitForTimeout(200);
    expect(await wide(), "mit Datei").toMatchObject({ over: 0 });
  });
}
