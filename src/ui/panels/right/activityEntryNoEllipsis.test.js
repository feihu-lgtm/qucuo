// 右栏「此地可入」与「行程」：去处名、人名一个字都不省——窄栏折行，不打省略号。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf-8");
const rule = (css, selector) => {
  const at = css.lastIndexOf(`${selector} {`);
  expect(at).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf("}", at));
};

describe("右栏去处名不省略", () => {
  const entry = read("./activityEntry.css");
  const itinerary = read("../../screens/itinerary/itinerary.css");

  it("此地可入的去处名折行，不截断", () => {
    const name = rule(entry, ".activity-entry-name");
    expect(name).not.toMatch(/text-overflow:\s*ellipsis/);
    expect(name).not.toMatch(/white-space:\s*nowrap/);
    expect(name).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("门前可入那句可以收窄折行，不再把去处名挤没", () => {
    expect(rule(entry, ".activity-entry-state")).toMatch(/flex:\s*0 1 auto/);
  });

  it("行程条目的人名折行，不截断", () => {
    const who = rule(itinerary, ".itin-who");
    expect(who).not.toMatch(/text-overflow:\s*ellipsis/);
    expect(who).not.toMatch(/white-space:\s*nowrap/);
  });
});
