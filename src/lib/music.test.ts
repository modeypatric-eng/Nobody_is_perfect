import { describe, expect, it } from "vitest";
import { COUNTDOWN_HIT, planCues } from "./music";

describe("planCues", () => {
  it("spielt in der Bluffzeit erst das Thema, dann den Countdown bis genau null", () => {
    const [theme, countdown] = planCues("begriffe", 90, 90);
    expect(theme).toMatchObject({ track: "begriffe", delay: 0, offset: 0 });
    expect(theme.stop).toBeCloseTo(90 - COUNTDOWN_HIT);
    expect(countdown).toMatchObject({ track: "countdown", offset: 0 });
    expect(countdown.delay + COUNTDOWN_HIT).toBeCloseTo(90);
  });

  it("wählt die Musik nach der Kategorie", () => {
    expect(planCues("kuriositaeten", 45, 45)[0].track).toBe("kurioses");
    expect(planCues("wahrfalsch", 45, 45)[0].track).toBe("tempo");
    expect(planCues("schaetzfragen", 45, 45)[0].track).toBe("tempo");
  });

  it("steigt nach einem Neuladen an der richtigen Stelle ein", () => {
    expect(planCues("begriffe", 90, 70)[0].offset).toBe(20);
    const late = planCues("begriffe", 90, 10);
    expect(late).toHaveLength(1);
    expect(late[0]).toMatchObject({ track: "countdown", delay: 0 });
    expect(late[0].offset + 10).toBeCloseTo(COUNTDOWN_HIT);
  });

  it("spielt nichts, wenn die Zeit schon um ist", () => {
    expect(planCues("begriffe", 90, 0)).toEqual([]);
  });
});
