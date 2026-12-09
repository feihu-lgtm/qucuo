// 点一下变换：同一处位置在两（多）个面之间切换——不是展开收起，不缩放、不挪位。
// 用于「低声说了几句」⇄ 真正说的内容、战报正文 ⇄ 招式账、结算一行 ⇄ 大卡。
// faces 是要切换的内容；labels 是每个面的名字，角标是真 button，与内容区用 aria-controls 关联，
// 正文留在按钮无障碍子树之外，读屏器能完整读出两面内容。
import { useId, useState } from "react";
import "./SwapText.css";

export default function SwapText({ faces = [], labels = [], renderFace, className = "", initial = 0 }) {
  const count = faces.length;
  const [face, setFace] = useState(Math.min(Math.max(0, initial), Math.max(0, count - 1)));
  const contentId = useId();
  if (!count) return null;
  const next = (face + 1) % count;
  const swap = () => setFace(next);
  const onContainerClick = (ev) => {
    if (ev.target?.closest?.("button, a, input, select, textarea")) return;
    swap();
  };
  return (
    <div
      className={`swap-text ${className}`.trim()}
      data-face={face}
      onClick={count > 1 ? onContainerClick : undefined}
    >
      <div id={contentId} className="swap-text-face" aria-live="polite">
        {renderFace ? renderFace(faces[face], face) : faces[face]}
      </div>
      {count > 1 && (
        <button
          type="button"
          className="swap-text-tag"
          aria-controls={contentId}
          aria-pressed={face > 0}
          aria-label={`当前是${labels[face] || "这一面"}，点一下换成${labels[next] || "另一面"}`}
          title={`点一下换成${labels[next] || "另一面"}`}
          onClick={swap}
        >
          {labels[face]} ⇄ {labels[next]}
        </button>
      )}
    </div>
  );
}
