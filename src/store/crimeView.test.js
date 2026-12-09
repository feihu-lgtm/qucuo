import { describe, expect, it } from "vitest";
import { oddsTone } from "./crimeView.js";

describe("成算色调", () => {
  it("七成以上泥金流光，四到七成暖黄，以下不着色", () => {
    expect([0.8, 0.7, 0.5, 0.2].map(oddsTone)).toEqual(["gold", "gold", "warm", "plain"]);
  });
});
