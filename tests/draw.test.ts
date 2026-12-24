import { describe, expect, it } from "vitest";
import { drawNames } from "@/lib/draw";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("drawNames", () => {
  it.each([4, 5, 8, 30])("gives %i people one valid match each, 10,000 times", (n) => {
    const ids = people(n);
    let bad = 0;
    for (let i = 0; i < 10_000; i++) {
      const draw = drawNames(ids);
      if (draw.size !== n || new Set(draw.values()).size !== n || ids.some((id) => draw.get(id) === id)) bad++;
    }
    expect(bad).toBe(0);
  });

  it("makes all 9 results for 4 people equally likely", () => {
    const counts = new Map<string, number>();
    const runs = 90_000;
    for (let i = 0; i < runs; i++) {
      const key = [...drawNames(people(4)).values()].join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(9);
    // Expected 10,000 each, standard deviation about 94. 600 is over 6 deviations.
    for (const count of counts.values()) expect(Math.abs(count - runs / 9)).toBeLessThan(600);
  });

  it("rejects small groups and duplicates", () => {
    expect(() => drawNames(people(3))).toThrow();
    expect(() => drawNames(["a", "a", "b", "c"])).toThrow();
  });
});
