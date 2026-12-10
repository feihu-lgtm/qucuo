// 按六档品阶给一个名字上色：一到五档只上品阶色，第六档用流光（四个数见 domain/data/items/tierGlow.js）。
// 两种用法同一个组件：正文里的人名、物名、菜名直接上色；说明里写出的档位名（如「龙渊泰阿」）也按档上色。
// 样式在 ui/motion.css 第 9 节；流光的四个数经 CSS 变量传入，不写内联样式字面量。
import React from "react";
import { TOP_TIER } from "../../domain/data/items/tierNames.js";
import { glowFromSeed, normalizeGlow } from "../../domain/data/items/tierGlow.js";

export function tierGlowVars(glow) {
  return { "--tg-h": glow.h, "--tg-h2": glow.h + glow.o, "--tg-p": `${glow.t}s` };
}

export default function TierName({ tier = 0, glow = null, mark = null, children }) {
  const t = Number.isFinite(tier) ? Math.max(0, Math.min(TOP_TIER, tier)) : 0;
  if (t < TOP_TIER) return <span className={`tier-name tier-${t + 1}`}>{children}</span>;
  const g = normalizeGlow(glow) || glowFromSeed(typeof children === "string" ? children : "");
  const vars = tierGlowVars(g);
  const inner = <span className={`tier-name tier-glow tier-glow--${g.d}`} style={vars}>{children}</span>;
  if (!mark) return inner;
  return <span className="tier-mark" data-mark={mark} style={vars}>{inner}</span>;
}
