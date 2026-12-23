import { readDict } from "./helpers";
import { expect, test } from "@playwright/test";
import {
  REFERENCES,
  compareToReferences,
} from "../src/data/references";
import { REFERENCE_GAPS } from "../src/data/referenceGaps";
import { mitSjftKlassen, withReference } from "./referenceFixture";

/**
 * Referenzwerte ordnen einen Menschen ein. Ein Fehler hier erzeugt keine
 * Fehlermeldung, sondern eine falsche Aussage über eine Person — deshalb
 * prüfen diese Fälle vor allem, wann NICHT eingeordnet wird.
 */

test.describe("Vergleich mit Referenzwerten", () => {
  test("ohne Wert gibt es keinen Vergleich", () => {
    expect(compareToReferences("cooper_12min", "vo2max_ml_kg_min", null, "higher_is_better", "male", 30, null)).toEqual([]);
  });

  test("die Athletenkohorte greift nur bei der passenden Disziplin", () => {
    withReference({ testSlug: "grip_strength", metricKey: "gripKg", method: "mean_sd", mean: 40, sd: 8, disciplineIds: ["fencing"] }, () => {
      const mitFechten = compareToReferences("grip_strength", "gripKg", 43, "higher_is_better", "male", 28, "fencing");
      const mitMarathon = compareToReferences("grip_strength", "gripKg", 43, "higher_is_better", "male", 28, "marathon");
      expect(mitFechten.some((c) => c.entry.cohort === "athlete")).toBe(true);
      // Ein Fechtwert darf einem Marathonläufer nicht als Massstab untergeschoben werden.
      expect(mitMarathon.some((c) => c.entry.cohort === "athlete")).toBe(false);
    });
  });

  test("ohne Disziplin bleiben nur Bevölkerungswerte", () => {
    const griff = { testSlug: "grip_strength", metricKey: "gripKg", method: "mean_sd", mean: 40, sd: 8 } as const;
    withReference({ ...griff, cohort: "population", disciplineIds: undefined }, () => withReference(griff, () => {
      const ohne = compareToReferences("grip_strength", "gripKg", 50, "higher_is_better", "male", 30, null);
      expect(ohne.map((c) => c.entry.cohort)).toEqual(["population"]);
    }));
  });

  test("Perzentil und SD-Abstand stimmen überein", () => {
    withReference({ testSlug: "*", metricKey: "vo2max_ml_kg_min", method: "mean_sd", mean: 50, sd: 5 }, (entry) => {
      const bei = (wert: number) =>
        compareToReferences("cooper_12min", "vo2max_ml_kg_min", wert, "higher_is_better", "male", 30, "mma")
          .find((c) => c.entry === entry)!;
      // Genau der Mittelwert = 50. Perzentil.
      expect(bei(50).sdFromMean).toBeCloseTo(0, 5);
      expect(bei(50).percentile).toBeCloseTo(50, 0);
      // Eine Standardabweichung darüber ≈ 84. Perzentil.
      expect(bei(55).sdFromMean).toBeCloseTo(1, 5);
      expect(bei(55).percentile).toBeGreaterThan(83);
      expect(bei(55).percentile).toBeLessThan(85);
    });
  });

  test("bei «kleiner ist besser» zeigt ein kleinerer Wert nach oben", () => {
    withReference({ testSlug: "sprint_10m", metricKey: "durationSeconds", method: "mean_sd", mean: 2, sd: 0.1 }, () => {
      const schnell = compareToReferences("sprint_10m", "durationSeconds", 1.9, "lower_is_better", "male", 25, "mma")[0];
      const langsam = compareToReferences("sprint_10m", "durationSeconds", 2.1, "lower_is_better", "male", 25, "mma")[0];
      expect(schnell.sdFromMean).toBeCloseTo(1, 5);
      expect(langsam.sdFromMean).toBeCloseTo(-1, 5);
      expect(schnell.percentile!).toBeGreaterThan(langsam.percentile!);
    });
  });

  test("Klassifikationen liefern eine Stufe und kein erfundenes Perzentil", () => {
    // SJFT-Metaanalyse, Senioren: ≤ 10,47 excellent … > 15,43 very poor.
    const zurueck = mitSjftKlassen();
    const sehrGut = compareToReferences("special_judo_fitness_test", "sjft_index", 10.4, "lower_is_better", "male", 22, "judo")[0];
    expect(sehrGut.band?.label.de).toBe("Excellent");
    // Die Quelle gibt kein Perzentil her — also gibt es keins.
    expect(sehrGut.percentile).toBeNull();

    const schlecht = compareToReferences("special_judo_fitness_test", "sjft_index", 15.5, "lower_is_better", "male", 22, "judo")[0];
    expect(schlecht.band?.label.de).toBe("Very poor");
    zurueck();
  });

  test("ein Bezugswert zeigt den Abstand, nicht einen Rang", () => {
    // Der Bestand führt derzeit keinen Bezugswert; die Methode bleibt.
    withReference({ testSlug: "hand_release_push_up", metricKey: "reps", method: "anchor", anchor: 50 }, (entry) => {
      const c = compareToReferences("hand_release_push_up", "reps", 45, "higher_is_better", "male", 25, "mma")
        .find((x) => x.entry === entry)!;
      expect(c.percentOfAnchor).toBeCloseTo(90, 5);
      expect(c.percentile).toBeNull();
    });
  });

  test("das Geschlecht wird nicht übergangen", () => {
    const griff = { testSlug: "grip_strength", metricKey: "gripKg", method: "mean_sd", mean: 40, sd: 8 } as const;
    withReference({ ...griff, sex: "female" }, () => withReference(griff, () => {
      const frau = compareToReferences("grip_strength", "gripKg", 30, "higher_is_better", "female", 30, "mma");
      expect(frau.map((c) => c.entry.sex)).toEqual(["female"]);
    }));
  });
});

test.describe("Belegbarkeit der Einträge", () => {
  test("jeder Eintrag nennt Kohorte, Quelle und Datenqualität", () => {
    for (const e of REFERENCES) {
      expect(e.cohortLabel.de.length, e.metricKey).toBeGreaterThan(5);
      expect(e.source.study.length, e.metricKey).toBeGreaterThan(5);
      expect(["A", "B", "C", "D"]).toContain(e.quality);
    }
  });

  test("jede Methode bringt die Felder mit, die sie braucht", () => {
    for (const e of REFERENCES) {
      if (e.method === "mean_sd") {
        expect(e.mean, e.metricKey).not.toBeUndefined();
        expect(e.sd, e.metricKey).toBeGreaterThan(0);
      }
      if (e.method === "bands") expect(e.bands!.length).toBeGreaterThan(1);
      if (e.method === "anchor") expect(e.anchor).toBeGreaterThan(0);
      if (e.method === "percentiles") {
        // Sechs Stützstellen, wenn der Eintrag die Standardreihe benutzt —
        // sonst genau so viele Werte, wie er Perzentile benennt. Eine Reihe
        // mit vier Werten und sechs Perzentilen wäre still verschoben.
        expect(e.values!.length).toBe(e.percentileAnchors?.length ?? 6);
        if (e.percentileAnchors) {
          expect(e.percentileAnchors.length).toBeGreaterThan(0);
          const rising = e.percentileAnchors.every(
            (p, i, all) => i === 0 || p > all[i - 1],
          );
          expect(rising, "Perzentile müssen aufsteigen").toBe(true);
        }
      }
    }
  });

  test("Athletenkohorten sind an Disziplinen gebunden", () => {
    // Ohne diese Bindung würde ein Elitewert jedem Nutzer vorgehalten.
    for (const e of REFERENCES.filter((x) => x.cohort === "athlete")) {
      // Eine Gruppe über viele Sportarten hat keine; dann muss das Niveau verlangt sein, und mehr als Orientierung ist sie nie.
      const uebergreifend = !!e.requires?.performanceLevels?.length && !!e.orientationOnly;
      expect((e.disciplineIds?.length ?? 0) > 0 || uebergreifend, e.cohortLabel.de).toBe(true);
    }
  });

  test("die Bänder einer Klassifikation sind aufsteigend und oben offen", () => {
    for (const e of REFERENCES.filter((x) => x.method === "bands")) {
      const bands = e.bands!;
      expect(bands[bands.length - 1].upTo).toBeNull();
      for (let i = 1; i < bands.length - 1; i++) {
        expect(bands[i].upTo!).toBeGreaterThan(bands[i - 1].upTo!);
      }
    }
  });

  test("jede nicht übernommene Quellzeile nennt ihren Grund", () => {
    expect(REFERENCE_GAPS.length).toBeGreaterThan(0);
    for (const gap of REFERENCE_GAPS) {
      expect(gap.reason.length, gap.subject).toBeGreaterThan(60);
    }
  });
});

test.describe("Median als Bezug", () => {
  test("die FRIEND-Mediane sind entfernt — kein Median ohne geprüfte Quelle", () => {
    // FRIEND-I (Peterman 2019) belegte nur zwei Dekaden; die vier dazwischen
    // waren fortgeschrieben. Die Arbeit ist nur noch Fundstelle.
    const friend = REFERENCES.filter((e) => /FRIEND|Peterman|ACSM|Cooper Institute/.test(e.source.study));
    expect(friend).toHaveLength(0);
    const vo2 = compareToReferences("cooper_12min", "vo2max_ml_kg_min", 55, "higher_is_better", "male", 25, null);
    expect(vo2.some((c) => c.entry.method === "median")).toBe(false);
  });

  test("jeder Medianeintrag nennt einen Median und eine Quelle", () => {
    // Derzeit gibt es keinen; die Methode bleibt für eine geprüfte Quelle.
    const medians = REFERENCES.filter((e) => e.method === "median");
    for (const e of medians) {
      expect(e.median, e.cohortLabel.de).toBeGreaterThan(0);
      expect(e.source.study.length, e.cohortLabel.de).toBeGreaterThan(10);
    }
  });

  test("beide Sprachen benennen den Medianbezug", () => {
    for (const file of ["de", "en"]) {
      const dict = readDict(file as "de" | "en");
      expect(dict.rating.gap.median_only, file).toBeTruthy();
      expect(dict.result.percentFromMedian, file).toContain("{{percent}}");
      expect(dict.result.groupMedian, file).toBeTruthy();
    }
  });
});
