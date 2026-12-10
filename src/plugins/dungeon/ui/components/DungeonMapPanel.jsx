import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DIRS } from "../../../../utils/mudHelpers.js";
import { THEME_VARS } from "../../../../utils/theme.js";
import { Button } from "../../../../ui/primitives/index.js";
import { placeCursor, shouldSlideCursor } from "../motion/dungeonMotion.js";

// 地宫内层地图房间面板（docs/_archive/设计_地宫内层地图.md §A 呈现顺序）。
// 纯受控组件：不读 domain/store 状态，接线方传入 room/runState 与三个回调。
const DIR_KEYS = ["n", "s", "e", "w", "u", "d"];

// 13×13 一格只有约 21px，只放单字（设计稿第七节修订四）：你、门、宝、阶、敌；其余房型按原字
const KIND_GLYPH = {
  entry: "门",
  exit: "门",
  boss: "敌",
  merchant: "商",
  trade: "易",
  supply: "补",
  puzzle: "谜",
  chest: "宝",
  trap_chest: "宝",
  combat: "敌",
  stairs: "阶",
  neutral: "·",
};

function FogGrid({ runState, theme }) {
  const size = runState?.map?.gridSize;
  const rooms = runState?.map?.rooms;
  // 当前格游标（模式 h）：全图唯一一枚，同图换格时从旧格滑到新格；新旧格底色同时过渡。
  const gridRef = useRef(null);
  const cursorRef = useRef(null);
  const lastPlaceRef = useRef(null);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    const cursor = cursorRef.current;
    if (!grid || !cursor) return;
    const cell = grid.querySelector("[data-cur]");
    if (!cell) {
      cursor.removeAttribute("data-on");
      lastPlaceRef.current = null;
      return;
    }
    const next = { map: runState?.map, current: runState?.current };
    placeCursor(cursor, { x: cell.offsetLeft, y: cell.offsetTop }, shouldSlideCursor(lastPlaceRef.current, next));
    lastPlaceRef.current = next;
  });
  if (!size || !rooms) return null;

  const visited = new Set(runState.visited || []);
  const revealed = new Set(runState.revealedExits || []);
  const unlocked = new Set(runState.unlockedExits || []);
  const byCoord = new Map();
  for (const [name, r] of Object.entries(rooms)) {
    if (Number.isInteger(r.x) && Number.isInteger(r.y)) {
      byCoord.set(`${r.x},${r.y}`, { name, room: r });
    }
  }
  const isAdjacentToVisited = (r) =>
    Object.values(r?.exits || {}).some((target) => visited.has(target));

  return (
    <div className="dungeon-map-fog">
      <div className="dungeon-map-fog-hint">
        内层平面迷雾（{size}×{size} · 你＝当前 / ?＝闻声未至 / 门＝出入口 / 宝＝宝箱 / 敌＝有人拦路）
      </div>
      <div ref={gridRef} className="dungeon-map-fog-grid" style={{
        display: "grid",
        gridTemplateColumns: `repeat(${size}, 18px)`,
        gap: 2,
        padding: 6,
        background: "rgba(0,0,0,0.28)",
        border: `1px solid ${theme.border}`,
        width: "fit-content",
      }}>
        {Array.from({ length: size * size }, (_, idx) => {
          const x = idx % size;
          const y = Math.floor(idx / size);
          const entry = byCoord.get(`${x},${y}`);
          if (!entry) {
            return <span key={idx} className="dungeon-map-fog-empty" />;
          }
          const { name, room: r } = entry;
          const isCur = name === runState.current;
          const isVis = visited.has(name);
          const isRev = revealed.has(name) || unlocked.has(name);
          const isAdj = !isVis && isAdjacentToVisited(r);

          let ch = "";
          let color = theme.textDim;
          let bg = "rgba(255,255,255,0.03)";
          let border = `1px solid ${theme.border}`;

          if (isCur) {
            ch = "你";
            color = theme.bgPanel || "#111";
            bg = theme.accent;
            border = `1px solid ${theme.accent}`;
          } else if (isVis) {
            ch = KIND_GLYPH[r.roomKind] || "·";
            if (r.roomKind === "exit" || r.roomKind === "entry") color = theme.turquoise || theme.green;
            else if (r.roomKind === "chest" || r.roomKind === "merchant") color = theme.gold;
            else if (r.roomKind === "boss") color = theme.accent;
            else color = theme.text;
            bg = "rgba(255,255,255,0.08)";
          } else if (isRev) {
            ch = "门";
            color = theme.gold;
            border = `1px dashed ${theme.gold}`;
          } else if (isAdj) {
            ch = "?";
            color = theme.textDim;
            border = `1px dashed ${theme.border}`;
          } else {
            border = "1px solid transparent";
            bg = "rgba(0,0,0,0.22)";
          }

          return (
            <span
              key={idx}
              className="dungeon-map-fog-cell"
              data-cur={isCur ? "true" : undefined}
              title={isVis || isRev ? name : isAdj ? "???" : ""}
              style={{
                width: 18, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "center",
                fontSize: "var(--fs-2xs)", lineHeight: 1, boxSizing: "border-box",
                color, background: bg, border,
              }}
            >
              {ch}
            </span>
          );
        })}
        <span ref={cursorRef} className="dungeon-map-fog-cursor" aria-hidden="true" />
      </div>
    </div>
  );
}

// 地宫共屏（主聊天框融合）：showInput=false 时不出独立小输入框（打字走主聊天框底部输入栏），
// showMap 控迷雾平面图展开收起，showDesc=false 时房间描写交给正文流；onEntity 让人物/物品芯片可点（交谈 / 拾取）；
// busy 时（说书人落笔中）按钮置灰防连点。缺省值保持旧契约。
// sections：副本三栏外壳把一块面板拆到两栏——"map" 只出房名、迷雾图与出口（左栏），
// "events" 只出房内人物物品、可行之事与机关谜题（右栏事件段）；缺省 "all" 维持旧契约顺序。
export default function DungeonMapPanel({ room, runState, onMove, onAction, onText, onEntity, showInput = true, showMap = true, showDesc = true, busy = false, sections = "all" }) {
  const mapPart = sections !== "events";
  const eventPart = sections !== "map";
  const seqBufRef = useRef([]);
  const puzzleKey = `${runState?.current}|${runState?.activePuzzle?.instance?.type || ""}`;
  useEffect(() => { seqBufRef.current = []; }, [puzzleKey]);
  const theme = THEME_VARS;
  const [text, setText] = useState("");
  const exits = room?.exits || {};
  const options = room?.roomEvent?.options || [];
  const npcs = room?.residentNpcName ? [room.residentNpcName] : [];
  const loot = (room?.groundLoot || []).map(g => (typeof g === "string" ? g : g?.name)).filter(Boolean);
  const isGrid = Boolean(runState?.map?.gridSize);
  const visitedSet = isGrid ? new Set(runState.visited || []) : null;

  const submit = () => {
    const t = text.trim();
    if (!t) return;
    onText?.(t);
    setText("");
  };


  return (
    <div className="dungeon-map-panel">
      {/* 1. 房名 */}
      {mapPart && <div data-part="room-name" className="dungeon-map-room-name">
        {room?.name || "无名之室"}
        {room?.isTreasure && <span className="dungeon-map-chip dungeon-map-chip-head">✦ 藏宝</span>}
        {room?.isExit && (
          <span className="dungeon-map-chip dungeon-map-chip-head">
            {room.exitUnlocked ? "◈ 已通出口" : "◇ 封堵出口"}
          </span>
        )}
        {room?.isCheckpoint && <span className="dungeon-map-chip dungeon-map-chip-head">◈ 检点</span>}
        {/* envTag 多是机关规则的内部键（baitaPrayerWheel 之类），只有写成中文的才给玩家看 */}
        {/[\u4e00-\u9fff]/.test(room?.envTag || "") && <span className="dungeon-map-chip dungeon-map-chip-head">{room.envTag}</span>}
      </div>}

      {/* 13x13 迷雾平面图（无 data-part，不影响现有契约顺序） */}
      {mapPart && isGrid && showMap && <FogGrid runState={runState} theme={theme} />}

      {/* 2. 描述 */}
      {showDesc && (
        <div data-part="room-desc" className="dungeon-map-desc">
          {room?.desc || ""}
        </div>
      )}

      {/* 3. 房内实体：人物 / 地面物品 */}
      {eventPart && (npcs.length > 0 || loot.length > 0) && (
        <div data-part="room-entities" className="dungeon-map-entities">
          {npcs.length > 0 && (
            <div className="dungeon-map-entity-group">
              <div className="dungeon-map-label">此地之人</div>
              {npcs.map(n => (onEntity
                ? <button type="button" key={n} className="dungeon-map-chip dungeon-map-chip-btn" disabled={busy} title={`与${n}搭话`} onClick={() => onEntity({ kind: "npc", name: n })}>{n}</button>
                : <span key={n} className="dungeon-map-chip">{n}</span>))}
            </div>
          )}
          {loot.length > 0 && (
            <div>
              <div className="dungeon-map-label">地上之物</div>
              {loot.map(n => (onEntity
                ? <button type="button" key={n} className="dungeon-map-chip dungeon-map-chip-btn" disabled={busy} title={`拾取${n}`} onClick={() => onEntity({ kind: "item", name: n })}>{n}</button>
                : <span key={n} className="dungeon-map-chip">{n}</span>))}
            </div>
          )}
        </div>
      )}

      {/* 4. 六向按钮：有出口的亮，无出口的暗置；大平面未探之地显示 ??? */}
      {/* 外壳左栏：东南西北排成 44px 十字键，上下两向挂在右下角（画布原型「曲措 · 副本整备区」） */}
      {sections === "map" && (
        <div data-part="room-exits" className="dungeon-map-cross" aria-label="移动">
          {DIR_KEYS.map((dir) => {
            const target = exits[dir];
            const label = !target ? DIRS[dir] : (visitedSet && !visitedSet.has(target)) ? `${DIRS[dir]}：未探` : `${DIRS[dir]}：${target}`;
            return (
              <button type="button" key={dir} className="dungeon-map-cross-btn" data-dir={dir} disabled={!target || busy}
                aria-label={label} title={label} onClick={() => target && onMove?.(dir)}>{DIRS[dir]}</button>
            );
          })}
          <span className="dungeon-map-cross-hub" aria-hidden="true">行</span>
        </div>
      )}
      {sections === "all" && <div data-part="room-exits" className={options.length > 0 ? "dungeon-map-exits" : "dungeon-map-exits-end"}>
        <div className="dungeon-map-label">出口</div>
        <div className="dungeon-map-flexrow">
          {DIR_KEYS.map(dir => {
            const target = exits[dir];
            const enabled = Boolean(target);
            const targetLabel = !enabled
              ? DIRS[dir]
              : (visitedSet && !visitedSet.has(target))
                ? `${DIRS[dir]}：???`
                : `${DIRS[dir]}：${target}`;
            return (
              <Button
                variant="chrome"
                font="native"
                active={enabled}
                key={dir}
                type="button"
                disabled={!enabled || busy}
                aria-disabled={!enabled || busy}
                onClick={() => enabled && onMove?.(dir)}
                title={targetLabel}
                style={{ opacity: enabled ? 1 : 0.35, cursor: enabled ? "pointer" : "default" }}
              >
                {DIRS[dir]}
              </Button>
            );
          })}
        </div>
      </div>}

      {/* 5. 房间事件动作按钮 */}
      {eventPart && options.length > 0 && (
        <div data-part="room-actions" className="dungeon-map-actions">
          <div className="dungeon-map-label">可行之事</div>
          <div className="dungeon-map-flexrow">
            {options.map((o, i) => (
              <Button variant="chrome" font="native" key={i} type="button" disabled={busy} onClick={() => onAction?.(o.label)}>
                {o.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* 5b. 谜题交互面板：按钮与打字同口径——点击即把同样文本喂给 onText → parseIntent */}
      {eventPart && runState?.activePuzzle?.instance && runState.activePuzzle.room === runState.current && (
        <div data-part="puzzle-panel" className="dungeon-map-actions">
          <div className="dungeon-map-label">机关谜题</div>
          <div className="dungeon-map-flexrow">
            {(runState.activePuzzle.instance.actions?.(runState.activePuzzle.state) || [])
              // sequenceReset 的「提交顺序」必须带顺序文本——裸按钮会落空进 AI，只留线索钮，顺序靠下方拼接钮
              .filter((label) => !(runState.activePuzzle.instance.type === "sequenceReset" && label === "提交顺序"))
              .map((label, i) => (
                <Button variant="chrome" font="native" key={i} type="button" onClick={() => onText?.(label)}>
                  {label}
                </Button>
              ))}
          </div>
          {runState.activePuzzle.instance.type === "sequenceReset" && (
            <div className="dungeon-map-flexrow">
              {(runState.activePuzzle.state?.current || []).map((item, i) => (
                <Button
                  variant="chrome" font="native" key={i} type="button"
                  onClick={() => {
                    const buf = [...(seqBufRef.current || []), item];
                    if (buf.length >= (runState.activePuzzle.state?.correct || []).length) {
                      seqBufRef.current = [];
                      onText?.(buf.join("、"));
                    } else {
                      seqBufRef.current = buf;
                    }
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. 自由文本输入：parseIntent / AI 意图兜底（共屏模式下改由主聊天框底部输入栏承接） */}
      {showInput && (
      <div data-part="room-input" className="dungeon-map-inputrow">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") submit(); }}
          placeholder="输入动作（如：推开石门 / 查看角落）"
          className="dungeon-map-input"
        />
        <Button variant="chrome" font="native" active={Boolean(text.trim())} type="button" onClick={submit}>行</Button>
      </div>
      )}

      {/* 底栏：runState 摘要（可选） */}
      {sections === "all" && runState && (
        <div data-part="run-state" className="dungeon-map-runstate">
          {`第 ${runState.step ?? 0} 步`}{runState.hp != null && ` · 气血 ${Array.isArray(runState.hp) ? runState.hp[0] : runState.hp}`}
          {Array.isArray(runState.loot) && runState.loot.length > 0 && ` · 得物 ${runState.loot.length} 件`}
        </div>
      )}
    </div>
  );
}
