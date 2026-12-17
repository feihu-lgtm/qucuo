// 图鉴 · 人物详情：选中一个人后，把这个人的全部立绘与全部字段摊开。
// 上面立绘：大图 + 一排全部变体（常服、清凉、节气、情境；成人内容开着时连私密限定变体一起），点大图放大、可左右翻；
// 下面字段：各份底账（驻场、冒险者、游走、同伴档案）合起来，按「身份 / 性情与来历 / 武学 / 随身与可偷 / 行踪 / 亲密 / 其他」分节。
// 修人设、对立绘就在这里看。字段名翻成中文；底账里新加的字段没登记中文名时，原样列在「其他」。
import React, { useMemo, useState } from "react";
import { getCodexPersonRecords, itemTier, tierNameOf } from "../../domain/data/codex/index.js";
import TierName from "../components/TierName.jsx";
import KeyStar from "../components/KeyStar.jsx";
import { npcAllVariants } from "../art/galleryCatalog.js";
import { useSessionUi } from "../../store/sessionUiStore.js";
import ImageLightbox from "./ImageLightbox.jsx";

const SECTIONS = [
  ["身份", ["name", "title", "nativeName", "aliases", "humanName", "beastName", "gender", "age", "faction", "archetypeLabel", "homeDistrict", "innerRoom", "levelCap", "homeResident", "follower", "adventurer", "companionCandidate", "affectionable", "beast", "cannotSpeak"]],
  ["性情与来历", ["brief", "beastBrief", "personality", "personaCore", "likes", "hobby", "tradeStyle", "preferLabel", "voicePrompt", "lifeHistory", "fullBio", "firstJoinCue"]],
  ["武学", ["kungfu", "unlearnable"]],
  ["随身与可偷", ["carry", "stealables", "stealBias", "guaranteedLoot", "guaranteedDrop", "homeGuaranteed", "shop", "culinary"]],
  ["行踪", ["routineWeights", "timeSlot", "schedule", "lockInnerRoom", "goneFlags", "respawn", "humanFormFlag"]],
  ["亲密", ["intimacy", "nsfw", "nsfwProfile", "bodyProfile", "rainbow", "rainbowStyle"], true],
];

const LABELS = {
  name: "名字", title: "名号", nativeName: "本名", aliases: "别名", humanName: "化形之名", beastName: "兽形之名",
  gender: "性别", age: "年岁", faction: "势力", archetypeLabel: "身份", homeDistrict: "家在", innerRoom: "常在屋子",
  levelCap: "境界上限", homeResident: "据点常驻", follower: "随从", adventurer: "冒险者", companionCandidate: "可结伴",
  affectionable: "可攀好感", beast: "灵兽", cannotSpeak: "不能言语",
  brief: "一句话", beastBrief: "兽形一句话", personality: "性情", personaCore: "人设核心", likes: "喜好", hobby: "爱好",
  tradeStyle: "买卖作风", preferLabel: "偏好", voicePrompt: "口吻", lifeHistory: "来历", fullBio: "生平", firstJoinCue: "初次入队",
  kungfu: "武学", unlearnable: "不可学", school: "路数", moves: "招式",
  carry: "随身所携", stealables: "可偷之物", equipment: "装备", sundries: "杂物", stealBias: "偷取偏向",
  guaranteedLoot: "必掉", guaranteedDrop: "必掉", homeGuaranteed: "家中必有", shop: "店铺", culinary: "厨艺",
  routineWeights: "行踪比重", timeSlot: "出没时段", schedule: "作息", lockInnerRoom: "锁定屋子", goneFlags: "离场条件",
  respawn: "重生", humanFormFlag: "化形条件",
  intimacy: "亲密", threshold: "门槛", nsfw: "私密设定", nsfwProfile: "私密档案", bodyProfile: "体貌", rainbow: "彩虹", rainbowStyle: "彩虹样式",
  quality: "品阶", desc: "说明", slot: "位置", type: "类别", id: "编号", archetype: "身份代号", key: "代号", artCell: "立绘格", bidderKind: "竞买类型", gambleBidder: "赌石竞买",
};
// 底账里用英文记的取值（物件放在哪、随从是什么），显示时翻成中文
const VALUE_LABELS = {
  slot: { mount: "坐骑", equipment: "装备", bag: "行囊", weapon: "兵器", armor: "护甲", accessory: "饰品" },
  type: { beast: "灵兽", mount: "坐骑", pet: "宠物", human: "人" },
};
const HIDDEN = new Set(["name"]); // 名字已在立绘下方大字写着
const label = (k) => LABELS[k] || k;

function isEmpty(v) {
  return v == null || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);
}

// 通用的值渲染：字串照写，是非写「是/否」，数组列成标签或条目，对象摊成小表
function Value({ k, v }) {
  if (typeof v === "boolean") return <span>{v ? "是" : "否"}</span>;
  if (typeof v === "number") return <span>{k === "levelCap" ? `${tierNameOf("person", v)}（${v}）` : v}</span>;
  if (typeof v === "string") return <span className="cps-text">{VALUE_LABELS[k]?.[v] || v}</span>;
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object" || x == null)) return <span className="cps-text">{v.join("、")}</span>;
    return (
      <ul className="cps-items">
        {v.map((x, i) => (
          <li key={i} className="cps-item">
            {x && typeof x === "object" && x.name ? (
              <>
                <span className="cps-item-name">{x.name}</span>
                {x.quality && <span className="cps-item-tag"><TierName tier={itemTier(x).tier}>{itemTier(x).name}</TierName></span>}
                {x.desc && <span className="cps-item-desc">{x.desc}</span>}
              </>
            ) : <Value k={k} v={x} />}
          </li>
        ))}
      </ul>
    );
  }
  if (v && typeof v === "object") {
    return (
      <dl className="cps-sub">
        {Object.entries(v).filter(([, x]) => !isEmpty(x)).map(([sk, sv]) => (
          <React.Fragment key={sk}>
            <dt>{label(sk)}</dt>
            <dd><Value k={sk} v={sv} /></dd>
          </React.Fragment>
        ))}
      </dl>
    );
  }
  return <span>{String(v)}</span>;
}

function Portraits({ name, variants }) {
  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState(null);
  if (!variants.length) return <div className="cps-noart">暂无立绘</div>;
  const v = variants[Math.min(current, variants.length - 1)];
  const items = variants.map((x) => ({ url: x.url, title: `${name}·${x.label}` }));
  return (
    <div className="cps-art">
      <button type="button" className="cps-art-main" onClick={() => setZoom(current)} title="点开看大图">
        <img src={v.url} alt={`${name}·${v.label}`} decoding="async" />
        <span className="cps-art-label">{v.label}　{current + 1} / {variants.length}</span>
      </button>
      {variants.length > 1 && (
        <div className="cps-art-strip" role="listbox" aria-label={`${name}的全部立绘`}>
          {variants.map((x, i) => (
            <button key={x.key + i} type="button" role="option" aria-selected={i === current} className="cps-art-thumb"
              data-private={x.private ? "" : undefined} onClick={() => setCurrent(i)} title={x.label}>
              <img src={x.url} alt="" loading="lazy" decoding="async" />
              <span>{x.label}</span>
            </button>
          ))}
        </div>
      )}
      {zoom != null && <ImageLightbox items={items} index={zoom} onIndexChange={(i) => { setZoom(i); setCurrent(i); }} onClose={() => setZoom(null)} />}
    </div>
  );
}

export default function CodexPersonSheet({ person, locked = false, affection = null, ledger = [] }) {
  const nsfwOn = useSessionUi((s) => s.nsfwOn);
  const records = useMemo(() => (person ? getCodexPersonRecords(person.name) : []), [person]);
  // 各份底账合成一份：先登记的（驻场）优先，后面的只补空缺
  const merged = useMemo(() => {
    const out = {};
    for (const { data } of records) for (const [k, v] of Object.entries(data)) if (isEmpty(out[k]) && !isEmpty(v)) out[k] = v;
    return out;
  }, [records]);
  const variants = useMemo(() => (person && !locked ? npcAllVariants(person.name, { includePrivate: nsfwOn }) : []), [person, locked, nsfwOn]);

  if (!person) return <div className="cps-empty">选一个人，这里摊开他的全部立绘与设定。</div>;
  if (locked) {
    return (
      <div className="cps">
        <div className="cps-noart">？</div>
        <div className="cps-name">未谋面之人</div>
        <p className="cps-note">尚未在江湖中正面相逢。打开上方「全览」可看全部人物。</p>
      </div>
    );
  }

  const known = new Set(SECTIONS.flatMap(([, keys]) => keys));
  const others = Object.keys(merged).filter((k) => !known.has(k) && !HIDDEN.has(k) && !isEmpty(merged[k]));
  const sections = [
    ...SECTIONS.filter(([, , adult]) => !adult || nsfwOn).map(([title, keys]) => [title, keys.filter((k) => !HIDDEN.has(k) && !isEmpty(merged[k]))]),
    ["其他", others],
  ].filter(([, keys]) => keys.length);

  return (
    <div className="cps">
      <Portraits key={person.name} name={person.name} variants={variants} />
      <div className="cps-name">{person.name}</div>
      <KeyStar name={person.name} labelled />
      <div className="cps-where">{[person.region, person.room].filter(Boolean).join(" · ")}</div>
      {records.length > 0 && <div className="cps-sources">出自：{records.map((r) => r.source).join("、")}</div>}

      {affection != null && (
        <div className="cps-aff">
          <span>好感</span><span>{affection}/100</span>
          <div className="night-bar"><div className="night-bar-fill night-bar-fill--good" style={{ width: `${Math.min(100, affection)}%` }} /></div>
        </div>
      )}

      {sections.length === 0 && <p className="cps-note">{person.bio || person.brief || "底账里还没有这个人的设定，只有小像。"}</p>}
      {sections.map(([title, keys]) => (
        <section key={title} className="cps-sec">
          <h4 className="cps-sec-title">{title}</h4>
          <dl className="cps-fields">
            {keys.map((k) => (
              <React.Fragment key={k}>
                <dt>{label(k)}</dt>
                <dd><Value k={k} v={merged[k]} /></dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      ))}

      {ledger.length > 0 && (
        <section className="cps-sec">
          <h4 className="cps-sec-title">心账近期</h4>
          {ledger.map((entry, idx) => (
            <div key={entry.id || idx} className="cps-ledger">[{entry.tag || entry.kind || "见"}] {entry.summary || entry.reason}</div>
          ))}
        </section>
      )}
    </div>
  );
}
