import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";
import { flagsFor, largestRegression } from "../src/domain/flags";
import { changeReport, typicalErrorPercent } from "../src/domain/change";
import { allEmphasis, emphasisConfidence, emphasisFor } from "../src/domain/emphasis";
import { testsForDimension } from "../src/domain/insights";
import { PERFORMANCE_DIMENSIONS } from "../src/types/domain";
import type { StoredResult } from "../src/lib/store/localStore";

/**
 * Markierungen (§70–§72), RPE-Analyse (§26) und Trainingsschwerpunkte (§30).
 *
 * Die Grenze, die hier bewacht wird: ein Schwerpunkt darf Qualitäten und ein
 * Zeitfenster zum Nachmessen nennen, aber keinen Umfang und keinen Trainingsplan. Der Datentyp hat kein Feld
 * für Übungen, Sätze oder Wiederholungen — und ein Test hält das fest.
 */

const result = (
  testSlug: string,
  performedAt: string,
  score: number,
  over: Partial<StoredResult> = {},
): StoredResult =>
  ({
    id: `${testSlug}-${performedAt}`,
    testSlug,
    performedAt: `${performedAt}T09:00:00.000Z`,
    values: {},
    metrics: {},
    score,
    bodyWeightKg: 82,
    ageYears: 30,
    sex: "male",
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    context: { surface: "", temperatureC: null, timeOfDay: null, equipment: "", trainingStatus: "" },
    createdAt: `${performedAt}T09:00:00.000Z`,
    ...over,
  }) as StoredResult;

/**
 * Eine Messreihe desselben Tests, monatlich. Seit R11.4 entscheidet über
 * «deutlich besser/schlechter» die eigene Messstreuung aus `change.ts`
 * (Regel 7) statt einer festen 5-%-Schwelle. Dafür braucht es mindestens
 * vier Messungen — die Reihen hier sind deshalb länger als zwei Werte.
 */
const series = (
  testSlug: string,
  scores: number[],
  over: (i: number) => Partial<StoredResult> = () => ({}),
): StoredResult[] =>
  scores.map((score, i) =>
    result(testSlug, `2026-${String(i + 1).padStart(2, "0")}-01`, score, {
      id: `${testSlug}-${i}`,
      ...over(i),
    }),
  );

test.describe("Markierungen", () => {
  test("die erste Messung wird als solche markiert, nicht bewertet", () => {
    const first = result("back_squat_1rm", "2026-01-01", 150);
    const kinds = flagsFor(first, [first]).map((f) => f.kind);
    expect(kinds).toContain("insufficient_data");
    // Eine erste Messung ist zwangsläufig auch die beste — das ist eine
    // Information, keine Leistung.
    expect(kinds).toContain("personal_best");
    expect(kinds).not.toContain("significant_improvement");
  });

  test("neue Bestleistung: «vorher» ist die beste frühere Messung, nicht die letzte", () => {
    const best = (slug: string, scores: number[]) => {
      const history = series(slug, scores);
      return flagsFor(history[scores.length - 1], history).find((f) => f.kind === "personal_best");
    };
    // 5 km: 21:40, 21:30, 21:45, 21:35, dann 19:10. Gegen 21:30: 140 s von 1290 s.
    const run = best("run_5k", [1300, 1290, 1305, 1295, 1150]);
    expect(run?.values).toMatchObject({ previous: 1290, difference: -140, changePercent: 10.9 });
    const squat = best("back_squat_1rm", [150, 160, 155, 168]);
    expect(squat?.values).toMatchObject({ previous: 160, difference: 8, changePercent: 5 });
    // Eingestellt ist nicht verbessert.
    expect(best("back_squat_1rm", [150, 160, 155, 160])).toBeUndefined();
  });

  test("eine deutliche Verbesserung wird mit ihrem Beleg genannt", () => {
    // Stabile Reihe (± 1 kg), dann +15 kg: weit über der eigenen Streuung.
    const history = series("back_squat_1rm", [150, 151, 150, 151, 150, 165]);
    const flag = flagsFor(history[5], history).find(
      (f) => f.kind === "significant_improvement",
    );
    // Gegen das Mittel der vier davor: (165 − 150,5) / 150,5.
    expect(flag?.values.changePercent).toBe(9.6);
    expect(flag?.values.difference).toBe(14.5);
  });

  test("eine Verschlechterung wird genauso benannt wie eine Verbesserung", () => {
    const history = series("back_squat_1rm", [165, 164, 165, 164, 165, 150]);
    const kinds = flagsFor(history[5], history).map((f) => f.kind);
    expect(kinds).toContain("significant_regression");
    expect(kinds).not.toContain("personal_best");
  });

  test("Regel 7: innerhalb der eigenen Streuung wird nichts gemeldet", () => {
    // Unruhige Reihe: ± 4–6 % von Messung zu Messung. +4 % ist hier Rauschen.
    const history = series("back_squat_1rm", [100, 104, 99, 105, 100, 104]);
    const report = changeReport(history, history[5]);
    expect(report.verdict).toBe("within_noise");
    const kinds = flagsFor(history[5], history).map((f) => f.kind);
    expect(kinds).not.toContain("significant_improvement");
    expect(kinds).not.toContain("significant_regression");
  });

  test("Regel 7: ohne bekannte Streuung (unter fünf Messungen) keine Bewertung, auch nicht bei 10 %", () => {
    // Früher: feste 5-%-Schwelle, hier also «deutliche Verbesserung».
    const history = series("back_squat_1rm", [150, 165]);
    expect(typicalErrorPercent(history, "back_squat_1rm")).toBeNull();
    const kinds = flagsFor(history[1], history).map((f) => f.kind);
    expect(kinds).not.toContain("significant_improvement");
    expect(kinds).not.toContain("efficiency_gain");
    // Die Bestleistung ist eine Tatsache, keine Bewertung — sie bleibt.
    expect(kinds).toContain("personal_best");
  });

  test("Regel 7: dieselbe Schwelle wie change.ts, von Hand nachgerechnet", () => {
    // Reihe 100, 101, 100, 101, 100, dann 106.
    // Schwankung nur aus den fünf davor: √(4·1² / (2·4)) = 0,707107,
    // Freiheitsgrade 2·4²/(3·5−4) = 2,909, t = 3,24.
    // Vergleichswert: Mittel der vier davor (101, 100, 101, 100) = 100,5.
    // Schwelle 3,24 · 0,707107 · √(1 + 1/4) = 2,56 → 2,6 % von 100,5.
    // Änderung (106 − 100,5) / 100,5 = +5,5 % → besser.
    const history = series("back_squat_1rm", [100, 101, 100, 101, 100, 106]);
    const report = changeReport(history, history[5]);
    expect(report.base).toMatchObject({ value: 100.5, count: 4 });
    expect(report.detectable!).toBeCloseTo(2.56, 1);
    expect(report.detectablePercent).toBe(2.6);
    expect(report.changePercent).toBe(5.5);
    expect(report.verdict).toBe("better");
    expect(flagsFor(history[5], history).map((f) => f.kind)).toContain(
      "significant_improvement",
    );
  });

  test("bei Zeitmessungen ist schneller eine Verbesserung", () => {
    const history = series("illinois_agility", [18, 18.1, 18, 18.1, 18, 17]);
    const kinds = flagsFor(history[5], history).map((f) => f.kind);
    expect(kinds).toContain("significant_improvement");
    expect(kinds).toContain("personal_best");
  });

  test("mehr Leistung bei weniger Anstrengung wird als solche erkannt", () => {
    // §26: RPE wird nicht nur gespeichert, sondern gelesen.
    const history = series("back_squat_1rm", [150, 151, 150, 151, 150, 165], (i) =>
      i === 4 ? { values: { rpe: 9 } } : i === 5 ? { values: { rpe: 8 } } : {},
    );
    const flag = flagsFor(history[5], history).find((f) => f.kind === "efficiency_gain");
    expect(flag?.values.changePercent).toBe(9.6);
    expect(flag?.values.rpeDelta).toBe(1);
  });

  test("mehr Leistung bei MEHR Anstrengung ist kein Effizienzgewinn", () => {
    const history = series("back_squat_1rm", [150, 151, 150, 151, 150, 165], (i) =>
      i === 4 ? { values: { rpe: 7 } } : i === 5 ? { values: { rpe: 10 } } : {},
    );
    expect(
      flagsFor(history[5], history).some((f) => f.kind === "efficiency_gain"),
    ).toBe(false);
  });

  test("ein submaximaler Versuch wird markiert", () => {
    const r = result("back_squat_1rm", "2026-03-01", 150, { values: { rpe: 6 } });
    const flag = flagsFor(r, [r]).find((f) => f.kind === "submaximal_effort");
    expect(flag?.values.rpe).toBe(6);
  });
});

test.describe("Grösste Verschlechterung", () => {
  test("gefunden wird die stärkste, nicht die jüngste", () => {
    const results = [
      ...series("back_squat_1rm", [165, 164, 165, 164, 165, 150]), // −9,1 %
      ...series("cooper_12min", [3000, 3010, 3000, 3010, 3000, 2400]), // −20 %
    ];
    const worst = largestRegression(results);
    expect(worst?.result.id).toBe("cooper_12min-5");
    // Gegen das Mittel der vier davor (3010, 3000, 3010, 3000 → 3005).
    expect(worst?.report.changePercent).toBe(-20.1);
  });

  test("ohne Verschlechterung über der eigenen Streuung gibt es keine Meldung", () => {
    const results = series("back_squat_1rm", [150, 151, 150, 151, 150, 165]);
    expect(largestRegression(results)).toBeNull();
  });

  test("Regel 7: ein Rückgang ohne bekannte Streuung wird nicht als Verschlechterung gemeldet", () => {
    // Zwei Messungen, −9,1 %: früher gemeldet (feste 5 %), jetzt nicht.
    const results = series("back_squat_1rm", [165, 150]);
    expect(largestRegression(results)).toBeNull();
    // Und ein Rückgang innerhalb der Streuung ebenso wenig.
    expect(largestRegression(series("back_squat_1rm", [100, 96, 101, 95, 100, 96]))).toBeNull();
  });
});

test.describe("Trainingsschwerpunkte", () => {
  test("jede Achse hat einen Schwerpunkt mit Fokus, Zeitfenster und Nachweis", () => {
    const all = allEmphasis();
    expect(all).toHaveLength(PERFORMANCE_DIMENSIONS.length);
    for (const e of all) {
      expect(e.focusKeys.length, e.dimension).toBeGreaterThan(0);
      expect(e.weeksToRetest[1], e.dimension).toBeGreaterThanOrEqual(e.weeksToRetest[0]);
      // Der Nachweis muss wirklich auf diese Achse einzahlen.
      expect(e.verifyWith.length, e.dimension).toBeGreaterThan(0);
      for (const slug of e.verifyWith) {
        expect(testsForDimension(e.dimension), `${e.dimension}: ${slug}`).toContain(slug);
      }
    }
  });

  test("das Zeitfenster zum Nachmessen ist eine Bandbreite, keine Punktzahl", () => {
    for (const e of allEmphasis()) {
      // Eine einzelne Wochenzahl würde eine Genauigkeit vortäuschen, die
      // niemand belegen kann.
      expect(e.weeksToRetest[1], e.dimension).toBeGreaterThan(e.weeksToRetest[0]);
    }
  });

  test("ein Schwerpunkt enthält keinen Trainingsplan", () => {
    // Der Datentyp hat gar kein Feld für Übungen, Sätze oder
    // Wiederholungen. Bricht dieser Test, wurde die Grenze verschoben.
    for (const e of allEmphasis()) {
      expect(Object.keys(e).sort()).toEqual(
        ["dimension", "focusKeys", "verifyWith", "weeksToRetest"].sort(),
      );
    }
  });

  test("die Belastbarkeit wird von der Achse geerbt", () => {
    expect(emphasisConfidence("strong")).toBe("high");
    expect(emphasisConfidence("moderate")).toBe("medium");
    expect(emphasisConfidence("weak")).toBe("low");
  });

  test("neuromuskuläre Achsen werden früher nachgemessen als aerobe", () => {
    // Die Faustregel hinter den Zeitfenstern, festgenagelt.
    expect(emphasisFor("power").weeksToRetest[0]).toBeLessThan(
      emphasisFor("endurance").weeksToRetest[0],
    );
    expect(emphasisFor("agility").weeksToRetest[0]).toBeLessThan(
      emphasisFor("max_strength").weeksToRetest[0],
    );
  });
});

test.describe("In der Oberfläche", () => {
  test("Schwerpunkt und Abgrenzung stehen zusammen", async ({ page }) => {
    await openDemo(page);
    await page.goto("/analyse", { waitUntil: "domcontentloaded" });

    const emphasis = page.getByText("Schwerpunkt", { exact: true }).first();
    if ((await emphasis.count()) > 0) {
      await expect(emphasis).toBeVisible();
      await expect(page.getByText(/keine medizinische oder trainingsplanerische/)).toBeVisible();
      await expect(page.getByText(/Nachprüfen mit:/)).toBeVisible();
    } else {
      // Kein Limiter im Demobestand: dann darf auch kein Schwerpunkt
      // dastehen — eine Empfehlung ohne Befund wäre erfunden.
      await expect(page.getByText(/Nachprüfen mit:/)).toHaveCount(0);
    }
  });
});
