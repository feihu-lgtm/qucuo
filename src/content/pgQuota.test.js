import { describe, expect, it } from "vitest";
import { pgQuotaOf } from "./pgQuota.js";

describe("PG 额度表", () => {
  it("按档位查额度；这一档用不了返回 null；表外型号返回 undefined；不计档位不画", () => {
    expect(pgQuotaOf("gemini-3.8-flash", "free")).toEqual({ calls: 50, tokens: 5e6 });
    expect(pgQuotaOf("gemini-4-neon", "ultra").calls).toBe(100);
    expect(pgQuotaOf("gemini-4-neon", "free")).toBeNull();
    expect(pgQuotaOf("gemini-4-argon", "ultra")).toBeNull();
    expect(pgQuotaOf("gemini-4-neon-high", "pro").calls).toBe(50);
    expect(pgQuotaOf("glm-4-flash", "pro")).toBeUndefined();
    expect(pgQuotaOf("gemini-3.8-flash", "")).toBeUndefined();
  });
});
