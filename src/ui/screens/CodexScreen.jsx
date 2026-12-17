// 图鉴（夜色精修）：人物 · 百物 · 武学 · 锅谱 · 画卷，首页「图鉴」与局内顶栏「图鉴」是同一个。
// -----------------------------------------------------------------------------
// 数据只从图鉴总账一处取（domain/data/codex）。人物页按「每个地方的谁」排：左栏据点→屋子，中栏那里的人，右栏这个人。
// home：从首页打开，还没有存档——不分已结识/已得，人物全览。
import React, { useState, useMemo } from "react";
import {
  CODEX_ITEMS as CATALOG, moveCodexBySource, groupMoves, moveCodexStats, MOVE_SOURCE,
  ITEM_DISTRIBUTION, DISTRICT_REGION, getCodexPeople, getCodexPlaceCards, peopleAtPlace,
  QUALITY_COLOR, itemTier, tierNameOf, tierOfQuality, KEY_CHARACTERS,
} from "../../domain/data/codex/index.js";
import { CATEGORY_LABEL, QUALITY } from "../../domain/rules/economy/equipment.js";
import { moveEffectBrief, passiveBonusBrief } from "../../domain/rules/economy/itemEffectText.js";
import { Icon } from "../primitives/index.js";
import ModalShell from "../primitives/ModalShell.jsx";
import NpcAvatar from "../components/NpcAvatar.jsx";
import ArtTierToggle from "../components/ArtTierToggle.jsx";
import ItemIcon from "../components/ItemIcon.jsx";
import CulinaryCompendium from "./culinary/CulinaryCompendium.jsx";
import GalleryPane from "./GalleryPane.jsx";
import PlaceBrowser from "../components/PlaceBrowser.jsx";
import CodexPersonSheet from "./CodexPersonSheet.jsx";
import KeyStar from "../components/KeyStar.jsx";
import { npcAllVariants } from "../art/galleryCatalog.js";
import { useSessionUi } from "../../store/sessionUiStore.js";
import { useArtTier } from "../../store/sessionUiStore.js";
import TierName from "../components/TierName.jsx";
import "./codex.css";

const CODEX_TABS = [["key", "★ 重要角色"], ["npc", "人物"], ["item", "百物"], ["skill", "武学"], ["cook", "百味锅谱"], ["art", "画卷"]];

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

const CAT_FILTERS = [
  { key: "all", label: "全部" },
  { key: "weapon", label: "武器" },
  { key: "armor", label: "护甲" },
  { key: "accessory", label: "饰品" },
  { key: "misc", label: "杂物" },
];
const Q_FILTERS = ["全部", ...QUALITY];
const SRC_TABS = [MOVE_SOURCE.WUGUAN, MOVE_SOURCE.SIGNATURE, MOVE_SOURCE.STANDARD, MOVE_SOURCE.BURDEN];

export default function CodexScreen({ inv = [], skills = [], varTree = {}, onClose, home = false, initialTab = "key" }) {
  useArtTier(); // 订阅立绘档位（三档），切档即时重绘本组件立绘
  const [tab, setTab] = useState(initialTab); // key | npc | item | skill | cook | art
  const nsfwOn = useSessionUi((st) => st.nsfwOn);
  const [srcTab, setSrcTab] = useState(MOVE_SOURCE.WUGUAN);
  const [catFilter, setCatFilter] = useState("all");
  const [qFilter, setQFilter] = useState("全部");
  const placeCards = useMemo(() => getCodexPlaceCards(), []);
  const [place, setPlace] = useState(() => placeCards[0]?.district || null); // 据点（或「江湖行走」）
  const [room, setRoom] = useState(null);                                    // 其中的屋子（或分组），null = 整个据点
  const [metOnly, setMetOnly] = useState(false);
  const [revealAll, setRevealAll] = useState(home);
  const [search, setSearch] = useState("");
  const [ownedOnly, setOwnedOnly] = useState(false);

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
  const placeSet = useMemo(() => peopleAtPlace(place, room), [place, room]);
  const pickPlace = (nextPlace, nextRoom = null) => { setPlace(nextPlace); setRoom(nextRoom); };
  const [selectedNpcName, setSelectedNpcName] = useState(() => KEY_CHARACTERS.find((n) => allNpcs.some((p) => p.name === n)) || allNpcs[0]?.name || null);
  // 重要角色页：按名册顺序取人，算眼下实有几张立绘；三张以上归「立绘较全」，一两张归「待补立绘」，补了图会自动挪组
  const keyGroups = useMemo(() => {
    const rows = KEY_CHARACTERS
      .map((name) => allNpcs.find((p) => p.name === name))
      .filter(Boolean)
      .map((person) => ({ person, count: npcAllVariants(person.name, { includePrivate: nsfwOn }).length }));
    const byCount = (a, b) => b.count - a.count;
    return [
      ["立绘较全", rows.filter((r) => r.count >= 3).sort(byCount)],
      ["待补立绘", rows.filter((r) => r.count < 3).sort(byCount)],
    ];
  }, [allNpcs, nsfwOn]);
  const kw = search.trim();

  const visibleNpcs = useMemo(() => {
    return allNpcs.filter((npc) => {
      // 搜索时不论地点，全图找；不搜时只看选中的地方
      if (!kw && placeSet && !placeSet.has(npc.name)) return false;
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

  const placeTitle = kw ? `搜「${kw}」` : [place, room].filter(Boolean).join(" · ");
  const selectedMet = selectedNpc ? metSet.has(selectedNpc.name) : false;
  const selectedLocked = selectedNpc ? (!selectedMet && !revealAll) : true;
  const selectedAttrs = selectedNpc ? (varTree?.角色?.[selectedNpc.name] || {}) : {};
  const selectedAff = typeof selectedAttrs.好感度 === "number" ? selectedAttrs.好感度 : null;
  const selectedLedger = Array.isArray(selectedAttrs.心账) ? selectedAttrs.心账.slice(-4) : [];

  const keySections = keyGroups.filter(([, rows]) => rows.length > 0).map(([groupTitle, rows]) => (
              <section key={groupTitle} className="codex-key-group">
                <div className="codex-place-title">
                  <span>{groupTitle}</span>
                  <span className="codex-place-title-count">{rows.length} 位</span>
                </div>
                <div className="codex-key-grid">
                  {rows.map(({ person, count }) => {
                    const locked = !metSet.has(person.name) && !revealAll;
                    return (
                      <button key={person.name} type="button" className="codex-key-card" data-on={selectedNpc?.name === person.name}
                        onClick={() => setSelectedNpcName(person.name)}>
                        <NpcAvatar name={person.name} size="xl" locked={locked} />
                        <span className="codex-key-name">{locked ? "？？？" : person.name}<KeyStar name={person.name} /></span>
                        <span className="codex-key-count" data-few={count < 3 ? "" : undefined}>{count} 张立绘</span>
                        <span className="codex-key-where">{[person.region, person.room].filter(Boolean).join(" · ")}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ));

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

      {tab === "key" && (
        <div className="codex-npc-body codex-people">
          <div className="mobile-codex-content codex-people-main">
            <p className="codex-key-lead">重要角色单列在这里。游戏里他们的头像角上、名字旁都有一颗小金星。立绘张数按眼下实有的算，补了图会自动挪到「立绘较全」。</p>
            {keySections}
          </div>
          <aside className="codex-npc-detail codex-sheet">
            <CodexPersonSheet person={selectedNpc} locked={selectedLocked} affection={selectedLocked ? null : selectedAff} ledger={selectedLocked ? [] : selectedLedger} />
          </aside>
        </div>
      )}

      {tab === "npc" && (
        <div className="codex-npc-body codex-people">
          <div className="mobile-codex-content codex-people-main">
            <PlaceBrowser
              places={placeCards}
              hint="先挑地方，再挑屋子，屋里的人在下面"
              selected={room ? { district: place, inner: room } : null}
              initialDistrict={place}
              onDistrict={(d) => pickPlace(d, null)}
              onSelect={({ district, inner }) => pickPlace(district, room === inner && place === district ? null : inner)}
            />
            <div className="codex-place-title">
              <span>{placeTitle}</span>
              <span className="codex-place-title-count">{visibleNpcs.length} 人{room && !kw ? "　再点一次屋子回到整个据点" : ""}</span>
            </div>
            <div className="codex-npc-grid">
              {visibleNpcs.map((npc) => {
                const met = metSet.has(npc.name);
                const locked = !met && !revealAll;
                const aff = typeof varTree?.角色?.[npc.name]?.好感度 === "number" ? varTree.角色[npc.name].好感度 : null;
                return (
                  <button key={npc.name} type="button" className="codex-npc-card" data-on={selectedNpc?.name === npc.name} onClick={() => setSelectedNpcName(npc.name)}>
                    <NpcAvatar name={npc.name} size="xl" locked={locked} />
                    <div className="codex-npc-name">{locked ? "？？？" : npc.name}<KeyStar name={npc.name} /></div>
                    <div className="codex-npc-meta">
                      {npc.room || npc.region}
                      {aff != null && !locked ? ` · ${affectionTierName(aff)} ${aff}` : (!npc.hasArt && !locked ? " · 暂无小像" : "")}
                    </div>
                  </button>
                );
              })}
              {visibleNpcs.length === 0 && <div className="codex-empty">这里没有人</div>}
            </div>
          </div>
          <aside className="codex-npc-detail codex-sheet">
            <CodexPersonSheet person={selectedNpc} locked={selectedLocked} affection={selectedLocked ? null : selectedAff} ledger={selectedLocked ? [] : selectedLedger} />
          </aside>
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
