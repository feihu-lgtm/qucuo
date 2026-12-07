import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("startup loading splash", () => {
  it("bundles a lightweight animated WebP mascot under public/art/loading-mascot.webp", () => {
    const file = "public/art/loading-mascot.webp";
    const stat = statSync(file);
    expect(stat.size).toBeGreaterThan(10 * 1024);
    expect(stat.size).toBeLessThan(400 * 1024);

    const buf = readFileSync(file);
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(buf.includes(Buffer.from("ANIM", "ascii"))).toBe(true);
  });

  it("preloads and renders the mascot via relative path for GitHub Pages compatibility", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html).toMatch(/<link[^>]+rel=["']preload["'][^>]+as=["']image["'][^>]+href=["']\.\/art\/loading-mascot\.webp["']/i);
    expect(html).toMatch(/<img[^>]+class=["'][^"']*startup-mascot[^"']*["'][^>]+src=["']\.\/art\/loading-mascot\.webp["']/i);
    expect(html).not.toMatch(/["']\/art\/loading-mascot\.webp["']/);
  });

  it("includes circular crop, outer spinner rings, mobile breakpoint, reduced-motion, and English fallback", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html).toContain('id="startup-splash"');
    expect(html).toContain("border-radius: 50%");
    expect(html).toContain("@keyframes startup-spin");
    expect(html).toContain(".startup-ring-gold");
    expect(html).toContain(".startup-ring-jade");
    expect(html).toMatch(/@media\s*\(max-width:\s*767px\)/);
    expect(html).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(html).toContain("Tiandu · Qucuo");
    expect(html).toContain("The mountains and rivers are entering the scroll. A moment, please.");
  });
});
