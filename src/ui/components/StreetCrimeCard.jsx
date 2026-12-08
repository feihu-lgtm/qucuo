// BATTLE-2 市井恶行四路抉择：即时剧情写完后，在底部抉择区多出一行（紧贴任务推进/行动抉择条、输入框之上），
// 与「行动抉择」同一形态——左侧标签、右侧按钮，零内联样式。
// 「交涉」点开是第二层：晓之以理（标明几成把握）、破财消灾（标明价钱，钱不够置灰）、罢了（收回）。
// 只读 store 层的现场摘要，点按钮交给上层 duelHandlers.chooseCrime，不碰任何状态直写。
import { useState } from "react";
import { useGameStore } from "../../store/gameStore.js";
import { CRIME_CHOICES, selectCrimeChoiceKey } from "../../store/crimeView.js";

const TENTHS = ["一", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

export default function StreetCrimeCard({ onChoose }) {
  // 选成字符串再解析：zustand v5 无比较函数，返回新对象会每帧重渲
  const key = useGameStore(selectCrimeChoiceKey);
  const [parleyOpenFor, setParleyOpenFor] = useState(null);
  if (!key) return null;
  const crime = JSON.parse(key);
  const parleyOpen = parleyOpenFor === crime.id && crime.canParley;
  const pick = (choice) => { setParleyOpenFor(null); onChoose?.(choice); };
  const options = crime.parleyFailed
    ? [{ key: CRIME_CHOICES.BRAVE, label: "迎战", title: `说和不成，${crime.perp}已亮出兵刃` }]
    : parleyOpen
    ? [
      { key: CRIME_CHOICES.PARLEY_REASON, label: `晓之以理（约${TENTHS[crime.parleyTenths] || "一"}成把握）`, title: `劝${crime.perp}罢手；说不动他就当场翻脸，只能动手` },
      { key: CRIME_CHOICES.PARLEY_PAY, label: `破财消灾（${crime.parleyPrice}两）`, title: crime.parleyAffordable ? `替${crime.victim}掏钱打发${crime.perp}` : `身上银两不够${crime.parleyPrice}两`, disabled: !crime.parleyAffordable },
      { key: "back", label: "罢了", title: "收回，另作打算", onClick: () => setParleyOpenFor(null) },
    ]
    : [
      { key: CRIME_CHOICES.BRAVE, label: "见义勇为", title: `与${crime.perp}生死相搏` },
      ...(crime.canParley ? [{ key: "parley", label: "交涉", title: `出面与${crime.perp}说和或破财消灾`, onClick: () => setParleyOpenFor(crime.id) }] : []),
      { key: CRIME_CHOICES.STANDBY, label: "袖手旁观", title: `由${crime.perp}与${crime.victim}自己了断` },
      ...(crime.canAbet ? [{ key: CRIME_CHOICES.ABET, label: "助纣为虐", title: `与${crime.perp}二打一围攻${crime.victim}` }] : []),
    ];
  return (
    <div className="footer-action-bar footer-crime-bar" data-part="street-crime-bar">
      <span className="footer-choice-tag">{parleyOpen ? `交涉·${crime.perp}` : `市井恶行·${crime.label}`}</span>
      <span className="footer-choice-group">
        {options.map((option) => (
          <button key={option.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={option.key} title={option.title}
            disabled={option.disabled} onClick={option.onClick || (() => pick(option.key))}>
            {option.label}
          </button>
        ))}
      </span>
    </div>
  );
}
