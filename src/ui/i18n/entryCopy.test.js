import { describe, it, expect } from "vitest";
import { ENTRY_COPY, VERSION_PANEL_COPY, BUG_REPORT_COPY, detectEntryLang } from "./entryCopy.js";

describe("entry bilingual copy", () => {
  it.each([["ENTRY_COPY", ENTRY_COPY], ["VERSION_PANEL_COPY", VERSION_PANEL_COPY], ["BUG_REPORT_COPY", BUG_REPORT_COPY]])(
    "%s has identical keys in zh and en", (_name, table) => {
      expect(Object.keys(table.en).sort()).toEqual(Object.keys(table.zh).sort());
    });

  it("English mode states its coverage and that the game itself is Chinese", () => {
    expect(ENTRY_COPY.en.scopeNote).toMatch(/start screen/);
    expect(ENTRY_COPY.en.scopeNote).toMatch(/inside the game are in Chinese/);
    expect(ENTRY_COPY.en.scopeNote).not.toMatch(/fully|entire game is in English/i);
  });

  it("picks a default language", () => {
    expect(detectEntryLang("en", "zh-CN")).toBe("en");
    expect(detectEntryLang("zh", "en-US")).toBe("zh");
    expect(detectEntryLang(null, "zh-TW")).toBe("zh");
    expect(detectEntryLang(null, "en-GB")).toBe("en");
    expect(detectEntryLang("fr", "")).toBe("zh");
  });

  it("pluralises save counts in English", () => {
    expect(ENTRY_COPY.en.saves(1)).toBe("1 save");
    expect(ENTRY_COPY.en.saves(3)).toBe("3 saves");
  });
});
