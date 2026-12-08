// BATTLE-2 市井恶行四路抉择：即时剧情写完后，在底部抉择区多出一行（紧贴任务推进/行动抉择条、输入框之上），
// 与「行动抉择」同一形态——左侧标签、右侧按钮，零内联样式。
// 「交涉」点开是第二层：晓之以理（标明几成把握）、破财消灾（标明价钱，钱不够置灰）、罢了（收回）。
// 「借刀」点开是旁人名单：请谁（几成把握）、当面说服、看他出手、与他同去。
// 只读 store 层的现场摘要，点按钮交给上层 duelHandlers.chooseCrime，不碰任何状态直写。
import { useState } from "react";
import { useGameStore } from "../../store/gameStore.js";
import { CRIME_CHOICES, selectAftermathKey, selectCrimeChoiceKey } from "../../store/crimeView.js";

const TENTHS = ["一", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

export default function StreetCrimeCard({ onChoose }) {
  // 选成字符串再解析：zustand v5 无比较函数，返回新对象会每帧重渲
  const key = useGameStore(selectCrimeChoiceKey);
  const afterKey = useGameStore(selectAftermathKey);
  const [parleyOpenFor, setParleyOpenFor] = useState(null);
  const [borrowOpenFor, setBorrowOpenFor] = useState(null);
  const [armed, setArmed] = useState(null);
  if (!key && afterKey) return <AftermathBar after={JSON.parse(afterKey)} onChoose={onChoose} />;
  if (!key) return null;
  const crime = JSON.parse(key);
  const parleyOpen = parleyOpenFor === crime.id && crime.canParley;
  const borrowOpen = borrowOpenFor === crime.id && !crime.parleyFailed && (crime.borrow || []).length > 0;
  const pick = (choice, payload) => {
    setParleyOpenFor(null); setBorrowOpenFor(null); setArmed(null);
    if (payload) onChoose?.(choice, payload); else onChoose?.(choice);
  };
  // 借刀：点一下选中、再点才动身；说动的人分「看他出手」「与他同去」，掷不中的可「当面说服」
  const borrowOptions = (crime.borrow || []).flatMap((c) => {
    if (c.status === "won") return [
      { key: `w:${c.name}`, label: `看${c.name}出手`, title: `${c.name}已说动：他与${crime.perp}当场一架，你在旁观战`, onClick: () => pick(CRIME_CHOICES.BORROW_WATCH, { helper: c.name }) },
      { key: `j:${c.name}`, label: `与${c.name}同去`, title: `${c.name}作临时随从与你并肩上阵，只按自己的路数出手，不听调遣`, onClick: () => pick(CRIME_CHOICES.BORROW_JOIN, { helper: c.name }) },
    ];
    if (c.status === "failed") return [{ key: `t:${c.name}`, label: `当面说服${c.name}`, title: "开口说服，不耗时辰；说不动就作罢", onClick: () => pick(CRIME_CHOICES.BORROW_TALK, { helper: c.name }) }];
    if (c.status === "refused") return [{ key: `r:${c.name}`, label: `${c.name}（不肯）`, title: "已说不动", disabled: true }];
    const key = `b:${c.name}`;
    return [{
      key, tone: c.tone,
      label: armed === key ? `再点一下请${c.name}` : `请${c.name}（${c.temper ? `${c.temper}·` : ""}约${TENTHS[c.tenths] || "一"}成）`,
      title: `${c.temper || ""}；说服越高、交情越深越易请动`,
      onClick: () => { if (armed !== key) { setArmed(key); return; } pick(CRIME_CHOICES.BORROW, { helper: c.name }); },
    }];
  });
  const options = crime.parleyFailed
    ? [{ key: CRIME_CHOICES.BRAVE, label: "迎战", title: `说和不成，${crime.perp}已亮出兵刃` }]
    : borrowOpen
    ? [...borrowOptions, { key: "back", label: "罢了", title: "收回，另作打算", onClick: () => { setBorrowOpenFor(null); setArmed(null); } }]
    : parleyOpen
    ? [
      { key: CRIME_CHOICES.PARLEY_REASON, tone: crime.parleyTone, label: `晓之以理（约${TENTHS[crime.parleyTenths] || "一"}成把握）`, title: `劝${crime.perp}罢手；说不动他就当场翻脸，只能动手` },
      { key: CRIME_CHOICES.PARLEY_PAY, label: `破财消灾（${crime.parleyPrice}两）`, title: crime.parleyAffordable ? `替${crime.victim}掏钱打发${crime.perp}` : `身上银两不够${crime.parleyPrice}两`, disabled: !crime.parleyAffordable },
      { key: "back", label: "罢了", title: "收回，另作打算", onClick: () => setParleyOpenFor(null) },
    ]
    : [
      { key: CRIME_CHOICES.BRAVE, label: "见义勇为", title: `与${crime.perp}生死相搏` },
      ...(crime.canParley ? [{ key: "parley", label: "交涉", title: `出面与${crime.perp}说和或破财消灾`, onClick: () => setParleyOpenFor(crime.id) }] : []),
      ...((crime.borrow || []).length ? [{ key: "borrow", label: "借刀", title: "请旁边的人替你出手", onClick: () => setBorrowOpenFor(crime.id) }] : []),
      { key: CRIME_CHOICES.STANDBY, label: "袖手旁观", title: `由${crime.perp}与${crime.victim}自己了断` },
      ...(crime.canAbet ? [{ key: CRIME_CHOICES.ABET, label: "助纣为虐", title: `与${crime.perp}二打一围攻${crime.victim}` }] : []),
    ];
  return (
    <div className="footer-action-bar footer-crime-bar" data-part="street-crime-bar">
      <span className="footer-choice-tag">{borrowOpen ? "借刀·请谁出手" : parleyOpen ? `交涉·${crime.perp}` : `市井恶行·${crime.label}`}</span>
      <span className="footer-choice-group">
        {options.map((option) => (
          <button key={option.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={option.key} title={option.title}
            disabled={option.disabled} onClick={option.onClick || (() => pick(option.key))}>
            {/* 成算色调：七成以上泥金流光，四到七成暖黄 */}
            <span className="odds-text" data-tone={option.tone || "plain"}>{option.label}</span>
          </button>
        ))}
      </span>
    </div>
  );
}

// 借刀事后：出手的人还在跟前，道谢、酬谢、与他攀谈，或作罢；他怎么回应交说书人现写
function AftermathBar({ after, onChoose }) {
  const options = [
    { key: CRIME_CHOICES.AFTER_THANK, label: "道谢", title: `向${after.helper}道谢` },
    { key: CRIME_CHOICES.AFTER_PAY, label: `${after.win ? "酬谢" : "付汤药钱"}（${after.price}两）`, title: after.affordable ? "" : `银两不足${after.price}两`, disabled: !after.affordable },
    { key: CRIME_CHOICES.AFTER_TALK, label: "与他攀谈", title: `道谢之后 @${after.helper} 接着说话` },
    { key: CRIME_CHOICES.AFTER_SKIP, label: "作罢", title: "不作表示，转身离开" },
  ];
  return (
    <div className="footer-action-bar footer-crime-bar" data-part="crime-aftermath-bar">
      <span className="footer-choice-tag">{`事后·${after.helper}（${after.temper}）`}</span>
      <span className="footer-choice-group">
        {options.map((option) => (
          <button key={option.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={option.key} title={option.title}
            disabled={option.disabled} onClick={() => onChoose?.(option.key)}>
            {option.label}
          </button>
        ))}
      </span>
    </div>
  );
}
