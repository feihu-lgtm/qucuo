import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("startup loading splash", () => {
  it("bundles a lightweight animated WebP and static reduced-motion fallback under public/art/", () => {
    const animFile = "public/art/loading-mascot.webp";
    const animStat = statSync(animFile);
    expect(animStat.size).toBeGreaterThan(10 * 1024);
    expect(animStat.size).toBeLessThan(400 * 1024);

    const animBuf = readFileSync(animFile);
    expect(animBuf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(animBuf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(animBuf.includes(Buffer.from("ANIM", "ascii"))).toBe(true);

    const staticFile = "public/art/loading-mascot-static.webp";
    const staticStat = statSync(staticFile);
    expect(staticStat.size).toBeGreaterThan(1024);
    expect(staticStat.size).toBeLessThan(50 * 1024);

    const staticBuf = readFileSync(staticFile);
    expect(staticBuf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(staticBuf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(staticBuf.includes(Buffer.from("ANIM", "ascii"))).toBe(false);
  });

  it("preloads and selects animated vs static mascot via relative paths and prefers-reduced-motion", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html).toMatch(
      /<link[^>]+rel=["']preload["'][^>]+as=["']image["'][^>]+href=["']\.\/art\/loading-mascot\.webp["'][^>]+media=["']\(prefers-reduced-motion:\s*no-preference\)["']/i,
    );
    expect(html).toMatch(
      /<link[^>]+rel=["']preload["'][^>]+as=["']image["'][^>]+href=["']\.\/art\/loading-mascot-static\.webp["'][^>]+media=["']\(prefers-reduced-motion:\s*reduce\)["']/i,
    );
    expect(html).toMatch(
      /<source[^>]+srcset=["']\.\/art\/loading-mascot\.webp["'][^>]+media=["']\(prefers-reduced-motion:\s*no-preference\)["']/i,
    );
    expect(html).toMatch(
      /<img[^>]+class=["'][^"']*startup-mascot[^"']*["'][^>]+src=["']\.\/art\/loading-mascot-static\.webp["']/i,
    );
    expect(html).not.toMatch(/["']\/art\/loading-mascot(?:-static)?\.webp["']/);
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
