// 切片 4·江湖一生总账的四个页签。数据全部来自 store/jianghuLifeView.js 的只读视图；
// 「模拟」类按钮只改本面板的预演态，不写存档。样式在 jianghuLife.css，零内联 style。
// 组件一律写成普通 function 声明、在文件末尾统一导出（props 传递链守卫按 function 声明切分组件）。
import React, { useState } from "react";
import { Icon } from "../../primitives/index.js";
import {
  ART_STEPS, BRANCH_DAILY_CAP, TILL_MAX, CHECK_FEAT_AT, CHECK_FEAT_BONUS, CHEF_STAGES, CIRCLES, EDGE_LABEL, EDGE_TYPES,
  FAVOR_FILTERS, FINAL_ART, HUAJING_AT, NAME_CAP, NAME_TIERS, SUPPLY_GOODS,
  checkValue, filterFavors,
} from "../../../store/jianghuLifeView.js";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

// 细条：SVG 宽度走属性，不走 style，守零内联样式。
function Bar({ value, max = 100, tone = "sub" }) {
  const pct = value === null || value === undefined ? 0 : Math.max(0, Math.min(100, (Number(value) / max) * 100));
  return (
    <svg className="jl-bar" data-tone={tone} viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
      <rect className="jl-bar-track" width="100" height="3" />
      <rect className="jl-bar-fill" width={pct} height="3" />
    </svg>
  );
}

function Num({ value }) {
  return value === null || value === undefined
    ? <span className="jl-dim" title="对应账本尚未开账">未开账</span>
    : <b className="jl-num">{value}</b>;
}

function Section({ title, sub, children }) {
  return (
    <section className="jl-sec">
      <h3 className="jl-sec-label">{title}{sub ? <span className="jl-sec-sub">{sub}</span> : null}</h3>
      {children}
    </section>
  );
}

const rateText = (rate) => `×${Number(rate).toFixed(2).replace(/\.?0+$/, "")}`;

function MartialTab({ view }) {
  return (
    <>
      <Section title="六维基本功" sub={view.hasMartialLedger ? "战斗 / 厨艺双效" : "战斗 / 厨艺双效 · 旧档按内外功折算预览"}>
        {view.six.map((dim) => (
          <div className="jl-stat" key={dim.key}>
            <span>{dim.key}</span><Num value={dim.value} /><Bar value={dim.value} />
            <span className="jl-stat-note">战：{dim.war}　厨：{dim.life}</span>
          </div>
        ))}
      </Section>
      <Section title="十二路外功 × 厨中十一艺 × 代表技法" sub={`外功 ≥ ${HUAJING_AT} 以武入厨化境`}>
        <div className="jl-scroll">
          <table className="jl-tbl">
            <thead><tr><th>路</th><th>外功</th><th>值</th><th>厨中艺</th><th>整档反哺 {ART_STEPS.join("/")}</th><th>代表技法</th><th>化境</th></tr></thead>
            <tbody>
              {view.routes.map((route) => (
                <tr key={route.name} data-hi={route.huajingOn}>
                  <td className="jl-dim">{route.group}</td><td>{route.name}</td><td><Num value={route.value} /></td>
                  <td>{route.art}{route.artValue !== null ? <span className="jl-dim"> {route.artValue}</span> : null}</td>
                  <td><span className="jl-ticks">{route.steps.map((on, i) => <i key={ART_STEPS[i]} data-on={on} />)}</span></td>
                  <td className="jl-sub">{route.techs}</td>
                  <td>{route.huajingOn
                    ? <span className="jl-gold">{route.name} {route.value} → {route.huajing || `${route.name}入厨`}化境</span>
                    : <span className="jl-dim">未及 {HUAJING_AT}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="兵厨同源 · 双栖神兵">
        {view.weapons.map((weapon) => (
          <div className="jl-row" key={weapon.name}>
            <div className="jl-row-h"><span className="jl-gold">{weapon.name}</span><span className="jl-dim">{tierNameOf("weapon", tierOfQuality(weapon.quality))} · {weapon.route} · {weapon.owned ? "在身" : "未得"}</span></div>
            <div className="jl-sub">战：{weapon.war}</div><div className="jl-sub">厨：{weapon.kitchen}</div>
          </div>
        ))}
      </Section>
    </>
  );
}

function FameLadder({ item }) {
  return (
    <div className="jl-fame">
      <div className="jl-row-h">
        <span>{item.key} <b className="jl-gold">{item.value}</b><span className="jl-dim"> / {NAME_CAP}</span>　{item.label}</span>
        {item.next ? <span className="jl-dim">冲{item.next.label}（{item.next.min}）</span> : <span className="jl-dim">已至顶档</span>}
      </div>
      <Bar value={item.value} max={NAME_CAP} tone={item.key === "侠名" ? "danger" : item.key === "厨名" ? "warn" : "info"} />
      <div className="jl-fame-scale">{NAME_TIERS.map((tier) => <span key={tier.label} data-on={item.value >= tier.min}>{tier.label}</span>)}</div>
    </div>
  );
}

function CareerTab({ view }) {
  const [sim, setSim] = useState({});
  const career = view.career;
  return (
    <>
      <Section title="三条名号" sub="五档阶梯">{view.fame.map(fame => <FameLadder key={fame.key} item={fame} />)}</Section>
      <Section title="厨行五阶" sub={`当前：${career.stageIndex + 1} 阶 · ${career.stage}`}>
        <div className="jl-ladder">{CHEF_STAGES.map((stage, i) => <span key={stage} data-on={i === career.stageIndex}>{stage}</span>)}</div>
        <p className="jl-note">{career.note}　帮厨 {career.helped} 席 · 独立出菜 {career.dishes} 道 · 均分 {career.dishAvg}</p>
        {career.next
          ? <p className="jl-note">晋{career.next}：{career.canPromote ? <span className="jl-good">条件已齐</span> : career.missing.join("；")}</p>
          : <p className="jl-note">{career.missing.join("；")}</p>}
      </Section>
      <Section title="五处可拜师灶">
        {view.stoves.map((stove) => (
          <div className="jl-row jl-row-h" key={stove.name}><span>{stove.name}</span><span className={stove.master ? "jl-sub" : "jl-dim"}>{stove.master ? `师傅 ${stove.master} · 拜师赠 ${stove.giftArt} +10` : "此处暂无可拜的师傅"}</span></div>
        ))}
        <div className="jl-meter"><div className="jl-row-h"><span>厨侠斗厨 · 常规踢馆</span><span>胜 {view.duels.regular.won} / {view.duels.regular.total}</span></div><Bar value={view.duels.regular.won} max={view.duels.regular.total} tone="warn" /></div>
        <div className="jl-meter"><div className="jl-row-h"><span>游方厨侠 · 野灶斗厨</span><span>胜 {view.duels.roving.won} / {view.duels.roving.total}</span></div><Bar value={view.duels.roving.won} max={view.duels.roving.total} tone="warn" /></div>
        <div className="jl-meter">
          <div className="jl-row-h"><span>分号 {view.branches.count} 家 · 柜上存银</span><span className="jl-gold">{view.branches.till} 两</span></div>
          <Bar value={view.branches.till} max={Math.max(1, view.branches.count) * TILL_MAX} tone="good" />
          <div className="jl-sub">全网日净利封顶 {BRANCH_DAILY_CAP} 两{view.branches.arrears ? ` · 欠账 ${view.branches.arrears} 两` : ""}{view.branches.needsHelp ? ` · ${view.branches.needsHelp} 家告急` : ""}</div>
        </div>
      </Section>
      <Section title="非灶台「熟能生巧」五检定" sub="基础 30 + 每成 +5，封顶 90">
        <div className="jl-scroll">
          <table className="jl-tbl">
            <thead><tr><th>检定</th><th>成功</th><th>成功率</th><th>{CHECK_FEAT_AT} 次成就 +{CHECK_FEAT_BONUS}</th><th /></tr></thead>
            <tbody>
              {view.checks.map((check) => {
                const now = checkValue(check.successes + (sim[check.key] || 0), check.feat);
                return (
                  <tr key={check.key} data-hi={Boolean(sim[check.key])}>
                    <td>{check.key}</td><td>{now.successes} 次{sim[check.key] ? <span className="jl-dim">（模拟 +{sim[check.key]}）</span> : null}</td>
                    <td className="jl-gold">{now.value}{now.bonus ? <span className="jl-good"> +{now.bonus}</span> : null}</td>
                    <td>{now.feat ? <span className="jl-good">已达标 · 检定 +{CHECK_FEAT_BONUS}</span> : <span className="jl-dim">差 {Math.max(0, CHECK_FEAT_AT - now.successes)} 次</span>}</td>
                    <td><button type="button" className="jl-link" onClick={() => setSim((prev) => ({ ...prev, [check.key]: (prev[check.key] || 0) + 1 }))}>模拟成功 +1 次</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {Object.keys(sim).length > 0 && <button type="button" className="jl-link" onClick={() => setSim({})}>清除模拟</button>}
      </Section>
    </>
  );
}

function FavorTab({ view, onRepay }) {
  const [filter, setFilter] = useState(FAVOR_FILTERS[0]);
  const rows = filterFavors(view.favors, filter);
  const warns = view.favors.filter((row) => row.warn);
  return (
    <Section title="人情账" sub="varTree.世界.人情">
      <div className="jl-opts" role="group" aria-label="人情账过滤">
        {FAVOR_FILTERS.map(name => <button type="button" key={name} className="jl-op" data-on={name === filter} aria-pressed={name === filter} onClick={() => setFilter(name)}>{name}</button>)}
      </div>
      {warns.map((row) => (
        <div className="jl-alarm" key={`w-${row.key}`} role="alert">
          <span className="jl-dot" />[我欠别人 · 只收不还警告] {row.counterpart}（好感 {row.affection}）曾于第 {row.day} 日{row.reason || row.kindLabel}，已逾 {row.overdue} 日未还人情，好感每日 -{row.loss} 回落中
          {onRepay && <button type="button" className="jl-btn" data-variant="primary" onClick={() => onRepay(row)}><Icon name="银两" size={14} />备礼登门还人情</button>}
        </div>
      ))}
      <div className="jl-scroll">
        <table className="jl-tbl">
          <thead><tr><th>from</th><th>to</th><th>kind</th><th>weight</th><th>day</th><th>reason</th><th>settled</th><th /></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} data-warn={row.warn} data-done={row.settled}>
                <td>{row.warn ? <span className="jl-dot" /> : null}{row.from}</td><td>{row.to}</td><td>{row.kindLabel}</td><td>{row.weight}</td><td>{row.day}</td>
                <td>{row.reason}{row.near ? <span className="jl-dim">（余 {row.daysLeft} 日过宽限期）</span> : null}</td>
                <td>{row.settled ? "true" : "false"}</td>
                <td>{row.dir === "owe" && !row.settled && onRepay ? <button type="button" className="jl-link" onClick={() => onRepay(row)}>备礼登门</button> : null}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="jl-dim">{view.favors.length ? "此栏无账" : "人情账尚无记录：随礼、帮厨、护场、救命、借银都会记在这里"}</td></tr>}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function EdgeMatrix({ view, cutIds }) {
  return (
    <div className="jl-scroll">
      <div className="jl-mx" role="table" aria-label="势力 × 暗流关系网">
        <span />
        {view.outlaws.map((outlaw) => <span key={outlaw.id} className="jl-mx-ch" data-cut={cutIds.has(outlaw.id)}>{outlaw.label}</span>)}
        {view.factions.map((fac) => (
          <React.Fragment key={fac.name}>
            <span className="jl-mx-rh" title={`${fac.name} · 声誉 ${fac.rep}（${fac.repLabel}）`}>{fac.name}</span>
            {view.outlaws.map((outlaw) => {
              const type = outlaw.edges[fac.name] || null;
              return <i key={outlaw.id} data-edge={type || "none"} data-cut={Boolean(type) && cutIds.has(outlaw.id)} title={`${fac.name} · ${type ? EDGE_LABEL[type] : "无边"} · ${outlaw.label}`} />;
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function LoreTab({ view }) {
  const [sim3, setSim3] = useState(false);
  const [cut, setCut] = useState(false);
  const alreadyCut = view.cutLines.includes("heizhimu");
  const cutIds = new Set([...view.cutLines, ...(cut ? ["heizhimu"] : [])]);
  const strike = view.strike;
  const labelOf = (id) => view.outlaws.find((o) => o.id === id)?.label || id;
  const counts = Object.fromEntries(EDGE_TYPES.map((type) => [type, 0]));
  for (const outlaw of view.outlaws) for (const type of Object.values(outlaw.edges)) if (counts[type] !== undefined) counts[type] += 1;
  return (
    <>
      <Section title="《三江天烹录》实时归属" sub="varTree.世界.天烹录">
        <div className="jl-cards">
          {view.scrolls.map((scroll) => (
            <div className="jl-card" key={scroll.id}>
              <div className="jl-gold">《{scroll.title}》</div>
              <div className="jl-sub">配《{scroll.art}》 · 味型「{scroll.flavor}」</div>
              <div className="jl-sub">当前持有人：{sim3 ? <span className="jl-danger">你（三卷在身，怀璧截杀热度：极）</span>
                : scroll.holder ? <span className={scroll.mine ? "jl-danger" : ""}>{scroll.mine ? "你（已怀璧——怀璧截杀会找上门）" : scroll.holder}</span>
                  : <span className="jl-dim">下落不明</span>}</div>
            </div>
          ))}
        </div>
        <button type="button" className="jl-link" aria-pressed={sim3} onClick={() => setSim3((v) => !v)}>{sim3 ? "退出预览" : `模拟集齐三卷参悟《${FINAL_ART}》`}</button>
        {sim3 && <p className="jl-note">三卷合一：十二路外功无视兵器互通化用，普通食材保底上品，尊号「天烹宗师」。消息一入事件录，宗师礼聘、富商求购与暗流宿敌的多波车轮截杀随之而来。</p>}
      </Section>
      <Section title="23 × 12 势力关系网" sub={`${view.factions.length} 势力 × ${view.outlaws.length} 暗流`}>
        <div className="jl-legend">{EDGE_TYPES.map((type) => <span key={type}><i data-edge={type} />{type} {EDGE_LABEL[type]} {counts[type]}</span>)}</div>
        <EdgeMatrix view={view} cutIds={cutIds} />
        <div className="jl-circles">{Object.entries(CIRCLES).map(([circle, nodes]) => (
          <div className="jl-chain" key={circle}><span className="jl-dim">{circle}：</span>{nodes.map((node) => labelOf(node)).join("、")}</div>
        ))}</div>
      </Section>
      <Section title="涟漪模拟器" sub={alreadyCut ? "黑指姆物流线已断（存档实况）" : "只预演，不落账"}>
        <div className="jl-chain">蜀南毒道地下物流线：黑指姆 —tradeLink→ {Object.keys(SUPPLY_GOODS).map((id) => (
          <span key={id} data-cut={cutIds.has("heizhimu")}>{labelOf(id)}（{SUPPLY_GOODS[id]}）</span>
        ))}</div>
        {!alreadyCut && (
          <button type="button" className="jl-btn" data-variant={cut ? "secondary" : "primary"} aria-pressed={cut} onClick={() => setCut((v) => !v)}>
            <Icon name="江湖" size={14} />{cut ? "复原涟漪模拟" : "端掉黑指姆地下物流线"}
          </button>
        )}
        {cut && (
          <div className="jl-ripple">
            {Object.entries(strike.unrest).map(([id, rate]) => (
              <div className="jl-row jl-row-h" key={id}><span>{labelOf(id)}{SUPPLY_GOODS[id] ? `（${SUPPLY_GOODS[id]}断供）` : ""}</span><span className="jl-good">作乱率 {rateText(rate.before)} → {rateText(rate.now)}</span></div>
            ))}
            {Object.entries(strike.rep).map(([name, delta]) => {
              const now = view.factions.find((fac) => fac.name === name)?.rep ?? 0;
              return <div className="jl-row jl-row-h" key={name}><span>{name} 声誉</span><span className={delta >= 0 ? "jl-good" : "jl-danger"}>{now} → {now + delta}（{delta >= 0 ? "+" : ""}{delta}）</span></div>;
            })}
            {strike.prestige ? <div className="jl-row jl-row-h"><span>威望</span><span className="jl-good">+{strike.prestige}</span></div> : null}
          </div>
        )}
      </Section>
    </>
  );
}

export { MartialTab, CareerTab, FavorTab, LoreTab };
