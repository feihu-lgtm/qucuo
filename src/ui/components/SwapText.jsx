// 点一下变换：同一处位置在两（多）个面之间切换——不是展开收起，不缩放、不挪位。
// 用于「低声说了几句」⇄ 真正说的内容、战报正文 ⇄ 招式账、结算一行 ⇄ 大卡。
// faces 是要切换的内容；labels 是每个面的名字，角标写「当前 ⇄ 下一面」。点按或回车、空格切换。
import { useState } from "react";

export default function SwapText({ faces = [], labels = [], renderFace, className = "", initial = 0 }) {
  const count = faces.length;
  const [face, setFace] = useState(Math.min(Math.max(0, initial), Math.max(0, count - 1)));
  if (!count) return null;
  const next = (face + 1) % count;
  const swap = () => setFace(next);
  return (
    <div
      className={`swap-text ${className}`.trim()}
      role="button"
      tabIndex={0}
      data-face={face}
      aria-label={`当前是${labels[face] || "这一面"}，点一下换成${labels[next] || "另一面"}`}
      title={`点一下换成${labels[next] || "另一面"}`}
      onClick={swap}
      onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); swap(); } }}
    >
      <div className="swap-text-face">{renderFace ? renderFace(faces[face], face) : faces[face]}</div>
      {count > 1 && <span className="swap-text-tag" aria-hidden="true">{labels[face]} ⇄ {labels[next]}</span>}
    </div>
  );
}
