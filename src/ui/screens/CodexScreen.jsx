// 图鉴（夜色精修）：人物 · 百物 · 武学 · 锅谱 · 画卷，首页「图鉴」与局内顶栏「图鉴」是同一个。
// -----------------------------------------------------------------------------
// 数据只从图鉴总账一处取（domain/data/codex）。人物页按「每个地方的谁」排：左栏据点→屋子，中栏那里的人，右栏这个人。
// home：从首页打开，还没有存档——不分已结识/已得，人物全览。
import React, { useState, useMemo } from "react";
import {
  CODEX_ITEMS as CATALOG, moveCodexBySource, groupMoves, moveCodexStats, MOVE_SOURCE,
  ITEM_DISTRIBUTION, DISTRICT_REGION, getCodexPeople, getCodexPlaceTree, peopleAtPlace,
  CODEX_PLACE_ALL, CODEX_ROOM_LOOSE, QUALITY_COLOR, NPC_ART_VARIANTS, itemTier, tierNameOf, tierOfQuality,
} from "../../domain/data/codex/index.js";
import { CATEGORY_LABEL, QUALITY } from "../../domain/rules/economy/equipment.js";
import { moveEffectBrief, passiveBonusBrief } from "../../domain/rules/economy/itemEffectText.js";
import { Icon } from "../primitives/index.js";
import ModalShell from "../primitives/ModalShell.jsx";
import NpcAvatar from "../components/NpcAvatar.jsx";
import ArtTierToggle from "../components/ArtTierToggle.jsx";
import { npcArtUrl } from "../art/art.js";
import ItemIcon from "../components/ItemIcon.jsx";
import CulinaryCompendium from "./culinary/CulinaryCompendium.jsx";
import GalleryPane from "./GalleryPane.jsx";
import { useArtTier } from "../../store/sessionUiStore.js";
import TierName from "../components/TierName.jsx";
import "./codex.css";

const CODEX_TABS = [["npc", "人物"], ["item", "百物"], ["skill", "武学"], ["cook", "百味锅谱"], ["art", "画卷"]];

const REGION_DISTRICTS = (() => {
  const m = {};
  for (const [district, region] of Object.entries(DISTRICT_REGION)) {
    (m[region] = m[region] || []).push(district);
  }
  return m;
})();

function itemDistText(name) {
  const d = ITEM_DISTRIBUTION[name];
  if (!d) return { kind: "special", text: "奇遇 · 剧情或支线获得，寻常货架无售" };
  const regions = (d.regions || []).map(r => {
    const districts = (REGION_DISTRICTS[r] || []).slice(0, 3);
    return districts.length ? `${r}（${districts.join("、")}）` : r;
  }).join("、");
  const shops = (d.shopTypes || []).join("、");
  return { kind: "shop", text: `${regions || "各地"} 的 ${shops || "店铺"} 有售` };
}

function affectionTierName(v) {
  if (v >= 80) return "亲近";
  if (v >= 60) return "信任";
  if (v >= 40) return "熟络";
  if (v >= 20) return "初识";
  return "陌生";
}

function levelTierLabel(levelCap) {
  return tierNameOf("person", levelCap);
}

const CAT_FILTERS = [
  { key: "all", label: "全部" },
  { key: "weapon", label: "武器" },
  { key: "armor", label: "护甲" },
  { key: "accessory", label: "饰品" },
  { key: "misc", label: "杂物" },
];
const Q_FILTERS = ["全部", ...QUALITY];
const SRC_TABS = [MOVE_SOURCE.WUGUAN, MOVE_SOURCE.SIGNATURE, MOVE_SOURCE.STANDARD, MOVE_SOURCE.BURDEN];

export default function CodexScreen({ inv = [], skills = [], varTree = {}, onClose, home = false, initialTab = "npc" }) {
  useArtTier(); // 订阅立绘档位（三档），切档即时重绘本组件立绘
  const [tab, setTab] = useState(initialTab); // npc | item | skill | cook | art
  const [srcTab, setSrcTab] = useState(MOVE_SOURCE.WUGUAN);
  const [catFilter, setCatFilter] = useState("all");
  const [qFilter, setQFilter] = useState("全部");
  const [place, setPlace] = useState(CODEX_PLACE_ALL);   // 据点名或分组名
  const [room, setRoom] = useState(null);                 // 据点里的哪间屋，null = 整个据点
  const [openDistrict, setOpenDistrict] = useState(null); // 左栏展开着哪个据点
  const [metOnly, setMetOnly] = useState(false);
  const [revealAll, setRevealAll] = useState(home);
  const [search, setSearch] = useState("");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [codexStance, setCodexStance] = useState("normal"); // normal | wartime（有战时立绘的角色在图鉴切看）

  const ownedItems = useMemo(() => new Set(inv.map(i => (typeof i === "string" ? i : i.name))), [inv]);
  const ownedSkills = useMemo(() => new Set(skills.map(s => s.name)), [skills]);

  const metSet = useMemo(() => {
    const set = new Set();
    const w = varTree?.世界 || {};
    for (const n of w.已认识人物 || []) if (n) set.add(n);
    for (const n of w.曾经出现人物 || []) if (n) set.add(n);
    for (const n of w.端详过人物 || []) if (n) set.add(n);
    for (const [n, v] of Object.entries(varTree?.角色 || {})) {
      if (n && typeof v?.好感度 === "number") set.add(n);
    }
    return set;
  }, [varTree]);

  const allNpcs = useMemo(() => getCodexPeople(), []);
  const placeTree = useMemo(() => getCodexPlaceTree(), []);
  const placeSet = useMemo(() => peopleAtPlace(place, room), [place, room]);
  const pickPlace = (nextPlace, nextRoom = null) => { setPlace(nextPlace); setRoom(nextRoom); };
  const [selectedNpcName, setSelectedNpcName] = useState(() => allNpcs[0]?.name || null);
  const kw = search.trim();

  const visibleNpcs = useMemo(() => {
    return allNpcs.filter((npc) => {
      if (placeSet && !placeSet.has(npc.name)) return false;
      const met = metSet.has(npc.name);
      if (metOnly && !met) return false;
      if (kw && !npc.name.includes(kw) && !npc.region.includes(kw) && !(npc.room || "").includes(kw) && !(met && (npc.brief.includes(kw) || npc.bio.includes(kw)))) {
        return false;
      }
      return true;
    });
  }, [allNpcs, placeSet, metOnly, metSet, kw]);

  const selectedNpc = useMemo(() => {
    return visibleNpcs.find(n => n.name === selectedNpcName)
      || allNpcs.find(n => n.name === selectedNpcName)
      || visibleNpcs[0]
      || allNpcs[0]
      || null;
  }, [visibleNpcs, allNpcs, selectedNpcName]);

  const items = useMemo(() => {
    return CATALOG.filter(it =>
      (catFilter === "all" || it.category === catFilter) &&
      (qFilter === "全部" || it.quality === qFilter) &&
      (!kw || it.name.includes(kw) || (it.desc || "").includes(kw)) &&
      (!ownedOnly || ownedItems.has(it.name))
    );
  }, [catFilter, qFilter, kw, ownedOnly, ownedItems]);

  const codexStats = useMemo(() => moveCodexStats(), []);
  const skillGroups = useMemo(() => {
    const list = (moveCodexBySource()[srcTab] || []).filter(mv =>
      (!kw || mv.name.includes(kw) || (mv.desc || "").includes(kw) || (mv.owner || "").includes(kw)) &&
      (!ownedOnly || ownedSkills.has(mv.name))
    );
    return groupMoves(list).filter(([, l]) => l.length > 0);
  }, [kw, ownedOnly, ownedSkills, srcTab]);

  const itemOwnedCount = useMemo(() => CATALOG.filter(it => ownedItems.has(it.name)).length, [ownedItems]);
  const metCount = useMemo(() => allNpcs.filter(n => metSet.has(n.name)).length, [allNpcs, metSet]);

  const placeTitle = place === CODEX_PLACE_ALL ? "全部人物" : [place, room].filter(Boolean).join(" · ");
  const selectedMet = selectedNpc ? metSet.has(selectedNpc.name) : false;
  const selectedLocked = selectedNpc ? (!selectedMet && !revealAll) : true;
  const hasWartimeArt = Boolean(selectedNpc && !selectedLocked && NPC_ART_VARIANTS[selectedNpc.name]?.["战时"]);
  const showWartime = hasWartimeArt && codexStance === "wartime";
  const selectedAttrs = selectedNpc ? (varTree?.角色?.[selectedNpc.name] || {}) : {};
  const selectedAff = typeof selectedAttrs.好感度 === "number" ? selectedAttrs.好感度 : null;
  const selectedLedger = Array.isArray(selectedAttrs.心账) ? selectedAttrs.心账.slice(-4) : [];

  const tabButtons = CODEX_TABS.map(([tabId, label]) => (
    <button key={tabId} type="button" role="tab" aria-selected={tab === tabId} className="codex-tab" data-on={tab === tabId} onClick={() => setTab(tabId)}>{label}</button>
  ));

  return (
    <ModalShell
      onClose={onClose}
      layer="screen-high"
      showClose={false}
      ariaLabel="图鉴"
      panelClassName="mobile-codex-panel codex-shell"
    >
      <div className="mobile-overlay-header codex-header">
        <div className="codex-title-wrap">
          <span className="codex-title">图鉴</span>
          <span className="codex-subtitle">曲措乡的人、物、武学与画卷</span>
        </div>
        <div className="codex-header-actions">
          <ArtTierToggle />
          <div className="codex-tabs" role="tablist" aria-label="图鉴分类">
            {tabButtons}
          </div>
          <button type="button" className="mobile-overlay-close codex-close" onClick={onClose} title="合上（也可按 ESC）">× 关闭</button>
        </div>
      </div>

      <div className="codex-search-bar">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={tab === "npc" ? "搜人名、据点、屋子或身份…" : tab === "art" ? "搜名字、地点、物件…" : "搜名字或介绍…"}
          aria-label="搜索图鉴"
          className="codex-search-input"
        />
        {search && <button type="button" className="codex-clear-btn" onClick={() => setSearch("")}>清空</button>}
        {tab === "npc" ? (home ? (
          <span className="codex-stat-count">共 {allNpcs.length} 人</span>
        ) : (
          <>
            <span className="codex-stat-count">已结识 {metCount}/{allNpcs.length}</span>
            <button type="button" className="codex-chip" data-on={metOnly} onClick={() => setMetOnly(v => !v)}>只看已结识</button>
            <button type="button" className="codex-chip" data-on={revealAll} onClick={() => setRevealAll(v => !v)} title="开启后预览尚未谋面的人物真容">
              全览 {revealAll ? "开" : "关"}
            </button>
          </>
        )) : (tab === "cook" || tab === "art" || home) ? null : (
          <button type="button" className="codex-chip" data-on={ownedOnly} onClick={() => setOwnedOnly(v => !v)}>
            {ownedOnly ? "✓ 只看已得" : "只看已得"}
          </button>
        )}
      </div>

      {tab === "npc" && (
        <div className="codex-npc-body">
          <nav className="codex-places" aria-label="按地点看人物">
            <button type="button" className="codex-place" data-on={place === CODEX_PLACE_ALL} onClick={() => pickPlace(CODEX_PLACE_ALL)}>
              <span className="codex-place-name">全部人物</span><span className="codex-place-count">{allNpcs.length}</span>
            </button>
            <div className="codex-place-group">据点</div>
            {placeTree.districts.map((d) => {
              const open = openDistrict === d.name;
              return (
                <div key={d.name} className="codex-place-node" data-open={open ? "" : undefined}>
                  <button type="button" className="codex-place" aria-expanded={open} data-on={place === d.name && !room}
                    onClick={() => { pickPlace(d.name); setOpenDistrict(open && place === d.name && !room ? null : d.name); }}>
                    <span className="codex-place-caret" aria-hidden="true">▸</span>
                    <span className="codex-place-name">{d.name}</span><span className="codex-place-count">{d.count}</span>
                  </button>
                  {open && (
                    <div className="codex-rooms">
                      {d.rooms.map((r) => (
                        <button key={r.name} type="button" className="codex-room" data-loose={r.name === CODEX_ROOM_LOOSE ? "" : undefined}
                          data-on={place === d.name && room === r.name} onClick={() => pickPlace(d.name, r.name)}>
                          <span className="codex-place-name">{r.name}</span><span className="codex-place-count">{r.people.length}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="codex-place-group">江湖</div>
            {placeTree.groups.map((g) => (
              <button key={g.name} type="button" className="codex-place" data-on={place === g.name} onClick={() => { pickPlace(g.name); setOpenDistrict(null); }}>
                <span className="codex-place-name">{g.name}</span><span className="codex-place-count">{g.people.length}</span>
              </button>
            ))}
          </nav>
          <div className="codex-npc-left">
            <div className="codex-place-title">
              <span>{placeTitle}</span>
              <span className="codex-place-title-count">{visibleNpcs.length} 人</span>
            </div>
            <div className="mobile-codex-content codex-npc-grid">
              {visibleNpcs.map((npc) => {
                const met = metSet.has(npc.name);
                const locked = !met && !revealAll;
                const aff = typeof varTree?.角色?.[npc.name]?.好感度 === "number" ? varTree.角色[npc.name].好感度 : null;
                return (
                  <button
                    key={npc.name}
                    type="button"
                    className="codex-npc-card"
                    data-on={selectedNpc?.name === npc.name}
                    onClick={() => setSelectedNpcName(npc.name)}
                  >
                    <NpcAvatar name={npc.name} size="xl" locked={locked} />
                    <div className="codex-npc-name">{locked ? "？？？" : npc.name}</div>
                    <div className="codex-npc-meta">
                      {(place !== CODEX_PLACE_ALL && npc.room) ? npc.room : npc.region}
                      {aff != null && !locked ? ` · ${affectionTierName(aff)} ${aff}` : (!npc.hasArt && !locked ? " · 暂无小像" : "")}
                    </div>
                  </button>
                );
              })}
              {visibleNpcs.length === 0 && <div className="codex-empty">无匹配人物</div>}
            </div>
          </div>

          {selectedNpc && (
            <aside className="codex-npc-detail">
              <div className="codex-detail-hero">
                <NpcAvatar
                  name={selectedNpc.name}
                  src={showWartime ? npcArtUrl(selectedNpc.name, null, "战时") : null}
                  size="dossier"
                  locked={selectedLocked}
                />
                <div className="codex-detail-name">{selectedLocked ? "未谋面之人" : selectedNpc.name}</div>
                {hasWartimeArt && (
                  <div className="codex-filter-row" role="group" aria-label="立绘姿态切换">
                    <button type="button" className="codex-chip" data-on={!showWartime} onClick={() => setCodexStance("normal")}>平日</button>
                    <button type="button" className="codex-chip" data-on={showWartime} onClick={() => setCodexStance("wartime")}>战时</button>
                  </div>
                )}
                <div className="codex-detail-sub">
                  {[selectedNpc.region, selectedNpc.room].filter(Boolean).join(" · ")} · {selectedLocked ? "行踪未明" : (selectedNpc.brief || "江湖中人")}
                  {!selectedLocked && <span className="codex-tier-pill">{levelTierLabel(selectedNpc.levelCap)}</span>}
                </div>
              </div>

              {!selectedLocked && selectedAff != null && (
                <div className="codex-detail-aff">
                  <div className="codex-detail-aff-row">
                    <span>好感 · {affectionTierName(selectedAff)}</span>
                    <span>{selectedAff}/100</span>
                  </div>
                  <div className="night-bar"><div className="night-bar-fill night-bar-fill--good" style={{ width: `${Math.min(100, selectedAff)}%` }} /></div>
                </div>
              )}

              <div className="codex-detail-bio">
                {selectedLocked ? "尚未在江湖中正面相逢。可打开上方「全览」查看全部人物小像。" : (selectedNpc.bio || selectedNpc.brief || "暂未记入详细生平。")}
              </div>

              {!selectedLocked && selectedNpc.carry?.length > 0 && (
                <div className="codex-detail-section">
                  <div className="panel-sec-label">随身所携</div>
                  <div className="codex-tag-wrap">
                    {selectedNpc.carry.slice(0, 6).map((c, idx) => (
                      <span key={idx} className="codex-mini-tag">{c}</span>
                    ))}
                  </div>
                </div>
              )}

              {!selectedLocked && selectedLedger.length > 0 && (
                <div className="codex-detail-section">
                  <div className="panel-sec-label">心账近期</div>
                  {selectedLedger.map((entry, idx) => (
                    <div key={entry.id || idx} className="codex-ledger-item">
                      [{entry.tag || entry.kind || "见"}] {entry.summary || entry.reason}
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {tab === "item" && (
        <div className="codex-list-body">
          <div className="codex-filter-bar">
            <div className="codex-filter-row">
              <span className="codex-filter-label">类别</span>
              {CAT_FILTERS.map(c => (
                <button key={c.key} type="button" className="codex-chip" data-on={catFilter === c.key} onClick={() => setCatFilter(c.key)}>{c.label}</button>
              ))}
            </div>
            <div className="codex-filter-row">
              <span className="codex-filter-label">品阶</span>
              {Q_FILTERS.map(q => (
                <button key={q} type="button" className="codex-chip" data-on={qFilter === q} onClick={() => setQFilter(q)}>{q}</button>
              ))}
            </div>
          </div>
          <div className="mobile-codex-content codex-scroll-list">
            <div className="codex-list-summary">共 {items.length} 件 · 已收录 {itemOwnedCount}/{CATALOG.length}</div>
            {items.map((it, i) => <ItemRow key={it.name + i} it={it} owned={ownedItems.has(it.name)} />)}
            {items.length === 0 && <div className="codex-empty">{ownedOnly ? "尚无已获得的物件" : "此类暂无记载"}</div>}
          </div>
        </div>
      )}

      {tab === "cook" && <CulinaryCompendium keyword={search} />}

      {tab === "art" && <GalleryPane keyword={search} />}

      {tab === "skill" && (
        <div className="codex-list-body">
          <div className="codex-filter-row codex-filter-bar">
            {SRC_TABS.map(src => (
              <button key={src} type="button" className="codex-chip" data-on={srcTab === src} onClick={() => setSrcTab(src)}>
                {src}·{codexStats.bySource[src] || 0}
              </button>
            ))}
          </div>
          <div className="mobile-codex-content codex-scroll-list">
            <div className="codex-list-summary">全图共 {codexStats.total} 招 · 本页 {skillGroups.reduce((n, [, l]) => n + l.length, 0)} 招</div>
            {skillGroups.map(([grp, list]) => (
              <div key={grp}>
                <div className="codex-skill-group">{grp}</div>
                {list.map((sk, i) => <SkillRow key={sk.id || i} sk={sk} owned={ownedSkills.has(sk.name)} />)}
              </div>
            ))}
            {skillGroups.length === 0 && <div className="codex-empty">{ownedOnly ? "尚未习得任何武学" : "无匹配武学"}</div>}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function ItemRow({ it, owned }) {
  const qc = QUALITY_COLOR[it.quality] || "var(--text-dim)";
  const statBits = [];
  if (it.atkMul) statBits.push(`攻·倍率${it.atkMul}`);
  if (it.defMul) statBits.push(`防·倍率${it.defMul}`);
  if (it.sixDim) statBits.push(Object.entries(it.sixDim).map(([k, v]) => `${k}+${v}`).join(" "));
  const effectName = it.effect && typeof it.effect === "object"
    ? (Object.values(it.effect).find(v => v && v.name)?.name || "特效")
    : null;
  const dist = itemDistText(it.name);
  return (
    <div className="codex-entry-row" data-owned={Boolean(owned)}>
      <div className="codex-entry-thumb">
        <ItemIcon item={it} size="lg" fallbackIcon="饰品" dim={!owned} />
        {owned && <span className="codex-owned-mark" aria-label="已获得">✓</span>}
      </div>
      <div className="codex-entry-main">
        <div className="codex-entry-head">
          <span className="codex-entry-name" style={{ color: qc }}>{it.name}</span>
          <span className="codex-entry-quality"><TierName tier={itemTier(it).tier} glow={it.glow}>{itemTier(it).name}</TierName></span>
          <span className="codex-entry-cat">{CATEGORY_LABEL[it.category] || it.category}</span>
          {statBits.length > 0 && <span className="codex-entry-stat">{statBits.join(" · ")}</span>}
          {effectName && <span className="codex-entry-stat">· {effectName}</span>}
          {owned && <span className="codex-entry-owned">· 已获得</span>}
        </div>
        {it.desc && <div className="codex-entry-desc">{it.desc}</div>}
        <div className="codex-entry-dist" data-special={dist.kind === "special"}>{dist.text}</div>
      </div>
    </div>
  );
}

function SkillRow({ sk, owned }) {
  const qc = QUALITY_COLOR[sk.quality] || "var(--text-dim)";
  const bonusBits = [];
  if (sk.owner) bonusBits.push(`${sk.owner}·${sk.slot || ""}`);
  if (sk.skillType) bonusBits.push(sk.skillType + (sk.type ? `·${sk.type}` : ""));
  else if (sk.type) bonusBits.push(`招式·${sk.type}`);
  if (sk.unlearnable) bonusBits.push("不可学");
  const pb = passiveBonusBrief(sk.passiveBonus);
  if (pb) bonusBits.push(pb);
  const fx = moveEffectBrief(sk);
  if (fx) bonusBits.push(fx);
  const iconName = sk.skillType || sk.type || "招式";
  return (
    <div className="codex-entry-row" data-owned={Boolean(owned)}>
      <div className="codex-entry-thumb codex-entry-thumb--svg">
        <Icon name={iconName} size={20} />
        {owned && <span className="codex-owned-mark" aria-label="已习得">✓</span>}
      </div>
      <div className="codex-entry-main">
        <div className="codex-entry-head">
          <span className="codex-entry-name" style={{ color: qc }}>{sk.name}</span>
          <span className="codex-entry-quality"><TierName tier={tierOfQuality(sk.quality)}>{tierNameOf("martial", tierOfQuality(sk.quality))}</TierName></span>
          <span className="codex-entry-cat">{sk.type}</span>
          {typeof sk.price === "number" && <span className="codex-entry-stat">{sk.price} 两</span>}
          {owned && <span className="codex-entry-owned">· 已习得</span>}
        </div>
        {bonusBits.length > 0 && <div className="codex-entry-dist">{bonusBits.join(" · ")}</div>}
        {sk.desc && <div className="codex-entry-desc">{sk.desc}</div>}
      </div>
    </div>
  );
}
