// 重写 scripts/art/itemArtPending.json：命中「必须有专图」规则、但 ITEM_NAME_ART 里还没有图的物品。
// 出完一批专图、在 artManifest.js 登记后跑一次，已出图的就从清单里划掉。
// 守门测试只许清单变短；若因新增物品让清单变长，测试里的上限常量要一并手改，评审时能看见。
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { missingRequiredItemArt } from "./itemArtRequired.mjs";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "itemArtPending.json");
const ORDER = ["橙红档", "传说神兵", "具名孤品", "人物锚定物", "节气英雄兵刃", "任务信物", "锅具", "食材", "菜肴"];
const rows = missingRequiredItemArt().sort((a, b) => (ORDER.indexOf(a.why) - ORDER.indexOf(b.why)) || a.name.localeCompare(b.name, "zh"));
const out = Object.fromEntries(rows.map((r) => [r.name, r.why]));
writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`待出专图 ${rows.length} 件`);
