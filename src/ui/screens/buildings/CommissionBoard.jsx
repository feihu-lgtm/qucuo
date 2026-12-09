// 告示栏「民间委托」一栏：委托人、对手、要的东西都是活世界里真有的；
// 卡片上的标题、事由、箱底报酬名与来历由说书人现写（app/calls/commissionText.js），写成之前与写不出时只显示事实行。
// 七维加成在卡片上明写，看得见才有意义。
import { useEffect, useMemo } from "react";
import { Btn } from "./common.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { commissionBoardView } from "../../../store/commissionBoardView.js";
import { useCommissionTexts } from "../../../store/commissionTextStore.js";
import { writeCommissionTexts } from "../../../app/calls/commissionText.js";
import { factTitle } from "../../../domain/data/quests/commissionFacts.js";

const factLine = (c) => {
  if (c.kind === "punish") return `找${c.target.name}${c.target.title ? `（${c.target.title}）` : ""} · 人在${c.target.district}`;
  if (c.kind === "spar") return `跟${c.target.name}${c.target.title ? `（${c.target.title}）` : ""}切磋赢一场 · 人在${c.target.district}`;
  return `要「${c.item.name}」 · ${c.item.district}「${c.item.shopName}」有卖`;
};
const waitLine = (c) => (c.kind === "fetch" ? "东西还没到手" : c.kind === "spar" ? "还没赢下这一场" : "人还没打服");

function CommissionReward({ reward }) {
  return (
    <span className="commission-reward">
      {reward.money} 两
      {reward.item && <> · {reward.heirloom && <span className="commission-heirloom">箱底</span>}<span className="commission-item" data-quality={reward.item.quality} title={reward.item.desc || undefined}>{reward.item.name}</span></>}
    </span>
  );
}

function CommissionCard({ c, children }) {
  return (
    <div className="commission-card" data-state={c.ready ? "ready" : c.active ? "active" : "open"} data-quirk={c.quirk ? "" : undefined}>
      <div className="commission-title">
        <span className="commission-giver">{c.giver}</span>
        {c.giverTitle && <span className="commission-giver-title">{c.giverTitle}</span>}
        <span>{c.title}</span>
      </div>
      {c.reason && <p className="commission-reason">{c.reason}</p>}
      <div className="commission-fact">{factLine(c)}</div>
      <div className="commission-foot">
        <CommissionReward reward={c.reward} />
        {(c.tags || c.boosts || []).map((t) => <span key={t} className="commission-boost">{t}</span>)}
      </div>
      {children}
    </div>
  );
}

// 现写文字并进卡片：标题写不出用事实标题；箱底报酬写了名就用写的名
function withText(c, t) {
  if (!t) return { ...c, title: c.title || factTitle(c) };
  const item = c.reward?.item && c.reward.heirloom && t.rewardName ? { ...c.reward.item, name: t.rewardName, desc: t.rewardDesc } : c.reward?.item;
  return { ...c, title: t.title || factTitle(c), reason: t.reason || "", reward: { ...c.reward, item }, text: t };
}

export default function CommissionBoard({ district, onAccept, onClaim }) {
  const time = useGameStore((s) => s.time);
  const varTree = useGameStore((s) => s.varTree);
  const questProgress = useGameStore((s) => s.questProgress);
  const flags = useGameStore((s) => s.flags);
  const special = useGameStore((s) => s.char?.special);
  const inv = useGameStore((s) => s.inv);
  const texts = useCommissionTexts((s) => s.texts);
  const view = useMemo(
    () => commissionBoardView({ district, time, varTree, questProgress, flags, special, inv }),
    [district, time, varTree, questProgress, flags, special, inv],
  );
  const openIds = view.available.map((c) => c.id).join(",");
  useEffect(() => {
    if (view.available.length) void writeCommissionTexts({ district, cards: view.available });
  }, [district, openIds]);
  if (!view.available.length && !view.active.length) return null;
  return (
    <section className="commission-board" aria-label="民间委托">
      <div className="commission-head">民间委托<span className="commission-sub">每三日换一批 · 手头最多接五件</span></div>
      {view.active.map((c) => (
        <CommissionCard key={c.id} c={{ ...c, title: c.title || factTitle(c), active: true }}>
          {c.ready
            ? <Btn label="交差" onClick={() => onClaim?.(c)} />
            : <div className="commission-wait">{waitLine(c)}</div>}
        </CommissionCard>
      ))}
      {view.available.map((raw) => {
        const c = withText(raw, texts[raw.id]);
        return (
          <CommissionCard key={c.id} c={c}>
            {view.full
              ? <div className="commission-wait">手头差事已满五件，先交了再接</div>
              : <Btn label="接下" onClick={() => onAccept?.(c)} />}
          </CommissionCard>
        );
      })}
    </section>
  );
}
