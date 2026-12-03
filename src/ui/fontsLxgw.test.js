// 霞鹜文楷 Lite 网络字体守卫：授权许可、css 引用与切片文件一一对应、批语栈首位。
import { describe, expect, test } from "vitest";
import fs from "node:fs";

describe("霞鹜文楷 Lite 字体接入守卫", () => {
  test("OFL 许可文件随字体入库且含 SIL Open Font License", () => {
    const lic = fs.readFileSync("public/fonts/lxgw-wenkai-lite/OFL.txt", "utf8");
    expect(lic).toMatch(/SIL OPEN FONT LICENSE/i);
  });

  test("css 每个 url 引用都有对应切片文件，目录里无孤儿文件", () => {
    const css = fs.readFileSync("src/ui/fonts-lxgw.css", "utf8");
    const refs = [...css.matchAll(/url\('\/fonts\/lxgw-wenkai-lite\/files\/([^']+)'\)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const f of refs) {
      expect(fs.existsSync(`public/fonts/lxgw-wenkai-lite/files/${f}`), `缺切片 ${f}`).toBe(true);
    }
    const files = fs.readdirSync("public/fonts/lxgw-wenkai-lite/files");
    expect(files.filter((f) => !refs.includes(f))).toEqual([]);
  });

  test("全部 @font-face 带 unicode-range 分片与 font-display swap 回退", () => {
    const css = fs.readFileSync("src/ui/fonts-lxgw.css", "utf8");
    const faces = css.split("@font-face").length - 1;
    expect(faces).toBeGreaterThan(0);
    expect((css.match(/unicode-range/g) || []).length).toBe(faces);
    expect((css.match(/font-display: swap/g) || []).length).toBe(faces);
  });

  test("批语字体栈首位是 LXGW WenKai Lite，回退系统楷体", () => {
    const tokens = fs.readFileSync("src/ui/tokens.css", "utf8");
    const line = tokens.split("\n").find((l) => l.includes("--font-note:"));
    expect(line).toContain('"LXGW WenKai Lite"');
    expect(line.indexOf('"LXGW WenKai Lite"')).toBeLessThan(line.indexOf('"Kaiti SC"'));
  });

  test("字体 css 在 tokens.css 之前引入（main.jsx）", () => {
    const main = fs.readFileSync("src/main.jsx", "utf8");
    expect(main.indexOf('fonts-lxgw.css')).toBeGreaterThan(-1);
    expect(main.indexOf('fonts-lxgw.css')).toBeLessThan(main.indexOf('tokens.css'));
  });
});
