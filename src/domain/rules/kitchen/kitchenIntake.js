// 六维十一路大一统 PR C2（设计稿 3.3）：厨艺前哨 kitchen.intake。
// 一锅菜练哪几门功夫，由小模型读玩家自己写的「做法备注」判，不靠固定的技法动词表；代码只做确定性裁决：
// 键必须在十七功内、出处必须是备注原文片段（无备注则出处必空）、把握不低于 0.4、每锅至多三门。
// 前哨失败或关掉判官管线时，调用方退回技法映射 + 内功，照常出菜。提示词注册在 prompt/calls/cookCalls.js。
import { GONG17, mergePracticeKeys } from "./kitchenMartial.js";

export const INTAKE_NOTE_MAX = 200;
export const INTAKE_READ_MAX = 40;
export const INTAKE_METHOD_MAX = 60;
export const INTAKE_ARTS_MAX = 3;
export const INTAKE_MIN_CONFIDENCE = 0.4;

// 十七功候选与一句释义（只进提示词，不进正文）
export const GONG_GLOSS = Object.freeze({
  内功: "运气守火候", 眼功: "看火色、辨生熟", 耳功: "听油响、听沸声", 硬功: "抡重锅、扛重物", 软功: "柔腕卸力、揉面化劲",
  轻功: "灶前腾挪", 拳掌: "捶、擂、捣、拍、按、推", 指爪: "掐、捏、剥、撕", 腿法: "踩、踏", 剑法: "片、削、挑",
  刀法: "切、剁、斩", 长柄: "串、穿、擀、搅、杵、劈骨开料", 短柄: "使筷、铲、钩一类短兵器具",
  暗器: "颠勺抛料、撒料入锅", 琴功: "合着节拍掌勺，听声调味", 毒术: "辨毒、以毒炼鲜", 医术: "配药材、药膳、腌渍发酵",
});

export const KITCHEN_INTAKE_SCHEMA = Object.freeze({
  name: "kitchen_intake",
  schema: {
    type: "object",
    properties: {
      read: { type: "string" },
      method: { type: "string" },
      arts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            key: { type: "string", enum: [...GONG17] },
            text: { type: "string" },
            confidence: { type: "number" },
          },
          required: ["key", "text", "confidence"],
          additionalProperties: false,
        },
      },
    },
    required: ["read", "method", "arts"],
    additionalProperties: false,
  },
});

// 喂料：食材（带分区）、技法、锅、味型、菜谱、做法备注原文（上限 200 字）
export function kitchenIntakeFeed({ materials = [], technique = "", cookware = "", flavor = "", recipe = "", note = "" } = {}) {
  return {
    materials: (materials || []).map((m) => (typeof m === "string" ? m : `${m.name}${m.zone ? `（${m.zone}）` : ""}`)).filter(Boolean),
    technique: String(technique || ""),
    cookware: String(cookware || ""),
    flavor: String(flavor || ""),
    recipe: String(recipe || ""),
    note: String(note || "").trim().slice(0, INTAKE_NOTE_MAX),
  };
}

export function kitchenIntakeUserLines(feed = {}) {
  const gloss = GONG17.map((k) => `${k}：${GONG_GLOSS[k]}`).join("；");
  return [
    `食材：${(feed.materials || []).join("、") || "（无）"}`,
    `技法：${feed.technique || "（无）"}`,
    `炊具：${feed.cookware || "（无）"}`,
    feed.flavor ? `味型：${feed.flavor}` : "",
    feed.recipe ? `菜谱：${feed.recipe}` : "",
    `做法备注：${feed.note || "（无）"}`,
    `十七功候选：${gloss}`,
  ].filter(Boolean).join("\n");
}

// 确定性裁决：返回 { read, method, keys }，keys 为通过校验的十七功键（至多三门）
export function judgeKitchenIntake(data, { note = "" } = {}) {
  const n = String(note || "").trim();
  const str = (v, max) => {
    const t = typeof v === "string" ? v.trim() : "";
    return t.length <= max ? t : "";
  };
  const keys = [];
  for (const a of Array.isArray(data?.arts) ? data.arts : []) {
    if (keys.length >= INTAKE_ARTS_MAX) break;
    const key = typeof a?.key === "string" ? a.key.trim() : "";
    if (!GONG17.includes(key) || keys.includes(key)) continue;
    if (!(Number(a?.confidence) >= INTAKE_MIN_CONFIDENCE)) continue;
    const t = typeof a?.text === "string" ? a.text.trim() : "";
    if (n ? !(t && n.includes(t)) : t) continue;
    keys.push(key);
  }
  return { read: str(data?.read, INTAKE_READ_MAX), method: str(data?.method, INTAKE_METHOD_MAX), keys };
}

// 合并：技法映射 + 前哨判出 + 内功必练，同键取大
export const intakePracticeKeys = (baseKeys, verdict) => mergePracticeKeys(baseKeys, verdict?.keys || []);
