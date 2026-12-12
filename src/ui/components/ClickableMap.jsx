import React from "react";
import { getMapDragUpdate } from "./mapDrag.js";
import { makeNodeHitArea } from "./mapHitArea.js";
import { getMapFitView } from "./mapViewFit.js";
import HubBadgeMark from "./worldHub/HubBadgeMark.jsx";

// 可点击移动地图：节点即操作。点相邻据点/房间 = 往那个方向走（复用 act 移动链）。
// nodes: [{name,x,y,explored,current,reachable,dir,dest,locked}]  onGo(dir,dest,locked)
// explored=去过（亮·实心）; !explored=战争迷雾（问号·虚线）; reachable=当前有出口可点；
// locked=有路但未解锁（点了触发 AI 叙事拦截）。current=当前所在（金框脉冲）。
export default function ClickableMap({ nodes, onGo, cell, pad = 40, maxHeight = "62vh", accent = "var(--accent)", loading, onHubBadge }) {
  const [hover, setHover] = React.useState(null);
  const mapNodes = React.useMemo(() => {
    const occupied = new Set();
    const spiral = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[2,0],[0,2],[-2,0],[0,-2]];
    return nodes.map(node => {
      for (const [dx, dy] of spiral) {
        const x = node.x + dx, y = node.y + dy, key = `${x},${y}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          return dx || dy ? { ...node, x, y } : node;
        }
      }
      return node;
    });
  }, [nodes]);
  const fitZoom = React.useMemo(() => getMapFitView(mapNodes, { cell: cell || 132, pad }), [mapNodes, cell, pad]);
  const [view, setView] = React.useState(fitZoom);
  const dragRef = React.useRef(null); // 拖动中：{ startX, startY, baseTx, baseTy }
  const suppressClickRef = React.useRef(false);
  const [dragging, setDragging] = React.useState(false);
  if (!mapNodes.length) return null;
  nodes = mapNodes;

  // 节点用固定尺寸的正方贴图格子（贴图是正方，显示也正方，统一比例）。
  const NW = 84, NH = 84; // 节点贴图显示宽高（正方）
  const CELL = cell || 132; // 格间距（含节点+留白），略大于节点保证连线看得清
  // 统一字号：取全图最长地名的字数当基准，所有节点用同一字号，大小一致不参差。
  const labelLen = (n) => [...(n.name ? (n.name.includes("·") ? n.name.split("·").pop() : n.name) : "")].length;
  const maxLabelLen = Math.max(2, ...nodes.map(labelLen));
  const uniformFs = maxLabelLen >= 5 ? 18 : maxLabelLen >= 4 ? 19 : 21;
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  const mnX = Math.min(...xs), mxX = Math.max(...xs), mnY = Math.min(...ys), mxY = Math.max(...ys);
  const w = (mxX - mnX + 1) * CELL + pad * 2, h = (mxY - mnY + 1) * CELL + pad * 2;
  const px = (x) => (x - mnX) * CELL + pad + CELL / 2;
  const py = (y) => (y - mnY) * CELL + pad + CELL / 2;
  const byName = {}; nodes.forEach(n => { if (n.name) byName[n.name] = n; });
  const cur = nodes.find(n => n.current);
  // 悬停远处据点时沿现有道路描出去路：在已探明的连线上广搜最短一条，
  // 描红的每一段都是图上原有的那条（横、竖或斜），不新画、不改任何连线关系。
  const routeTo = (target) => {
    if (!cur?.name || !target || target === cur.name) return [];
    const prev = { [cur.name]: null };
    const queue = [cur.name];
    while (queue.length) {
      const at = queue.shift();
      if (at === target) break;
      const node = byName[at];
      const nexts = [...(node?.links || []), ...nodes.filter(m => (m.links || []).includes(at)).map(m => m.name)];
      for (const nx of nexts) {
        if (!byName[nx]?.explored || nx in prev) continue;
        prev[nx] = at; queue.push(nx);
      }
    }
    if (!(target in prev)) return [];
    const segs = [];
    for (let at = target; prev[at] != null; at = prev[at]) segs.push([prev[at], at]);
    return segs.reverse();
  };
  const hoverNode = hover ? byName[hover] : null;
  const hoverRoute = hoverNode && hoverNode.reachable && !hoverNode.dir ? routeTo(hoverNode.name) : [];

  // ── 拖动 ──
  const onPointerDown = (e) => {
    suppressClickRef.current = false;
    if (e.target.closest?.("[data-map-node-hit-target]")) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseTx: view.tx, baseTy: view.ty, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
  };
  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const update = getMapDragUpdate(drag, e.clientX, e.clientY);
    drag.moved = update.moved;
    if (update.moved) suppressClickRef.current = true;
    setView(v => ({ ...v, tx: update.tx, ty: update.ty }));
  };
  const onPointerUp = (e) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };
  // ── 缩放（滚轮）──
  const onWheel = (e) => {
    e.preventDefault();
    setView(v => {
      const next = Math.min(3, Math.max(0.4, v.scale * (e.deltaY < 0 ? 1.12 : 0.89)));
      return { ...v, scale: next };
    });
  };
  const zoomBtn = (factor) => setView(v => ({ ...v, scale: Math.min(3, Math.max(0.4, v.scale * factor)) }));
  const resetView = () => setView(fitZoom);

  return (
    <div data-testid="clickable-map" style={{ position: "relative", width: "100%", maxHeight, minHeight: 90, overflow: "hidden" }}>
      {/* 缩放控制按钮 */}
      <div data-testid="map-zoom-controls" className="map-zoom-controls" style={{ position: "absolute", top: 6, right: 6, zIndex: 3, display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="map-zoom-btn" onClick={() => zoomBtn(1.25)} style={cmZoomBtn}>＋</span>
        <span className="map-zoom-btn" onClick={() => zoomBtn(0.8)} style={cmZoomBtn}>－</span>
        <span className="map-zoom-btn" role="button" tabIndex={0} aria-label="重置地图视图" title="重置地图视图"
          onClick={resetView} onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); resetView(); }
          }} style={{ ...cmZoomBtn, fontSize: "var(--fs-2xs)" }}>⤢</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`}
        style={{ width: "100%", maxHeight, display: "block", cursor: dragging ? "grabbing" : "grab", touchAction: "none" }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp} onLostPointerCapture={onPointerUp}
        onWheel={onWheel}>
        <defs>
          <style>{`@keyframes cmPulse{0%,100%{opacity:.4}50%{opacity:1}}`}</style>
        </defs>
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`} style={{ transformOrigin: "center" }}>
          {/* 连线 */}
          {nodes.flatMap(n => (n.links || []).map(dest => {
            const d = byName[dest]; if (!d || !n.explored || !d.explored) return null;
            const diag = n.x !== d.x && n.y !== d.y;
            return <line key={`${n.name}-${dest}`.split("").sort().join("")} x1={px(n.x)} y1={py(n.y)} x2={px(d.x)} y2={py(d.y)}
              stroke="var(--map-path)" strokeWidth={2.5} strokeDasharray={diag ? "6,4" : "none"} opacity={0.75} pointerEvents="none" />;
          }).filter(Boolean))}
          {/* 悬停远处据点：沿现有道路描红去路（段段都是原有连线） */}
          {hoverRoute.map(([a, b]) => (
            <line key={`route-${a}-${b}`} x1={px(byName[a].x)} y1={py(byName[a].y)} x2={px(byName[b].x)} y2={py(byName[b].y)}
              stroke={accent} strokeWidth={2.5} opacity={0.85} pointerEvents="none" />
          ))}
          {/* 朱红引线只连当前所在与相邻出口（带方向的）；远处已探明的据点不再从脚下拉一把扇形直线
              穿过别的据点（12 日截图）——悬停时改沿道路描红，见上。连线关系不动。 */}
          {cur && nodes.filter(n => (n.reachable && n.dir) || n.locked).map(n => (
            <line key={`go-${n.dir}-${n.name || n.dest}`} x1={px(cur.x)} y1={py(cur.y)} x2={px(n.x)} y2={py(n.y)}
              stroke={n.locked ? "var(--map-locked)" : accent} strokeWidth={2} strokeDasharray={n.explored ? "none" : "6,5"} opacity={0.6} pointerEvents="none" />
          ))}
          {/* 连线的隐形加粗命中条：点目的地时落点常在连线上，把这段线也算作该节点的命中面。
              按线长倒序绘制——短线最后画：两条线在共扇区重叠时 SVG 命中最上层，
              让近处目的地赢（否则远处的长连线会盖住整段近连线）。 */}
          {!loading && cur && nodes.filter(n => (n.reachable && n.dir) || n.locked)
            .slice()
            .sort((a, b) => ((b.x - cur.x) ** 2 + (b.y - cur.y) ** 2) - ((a.x - cur.x) ** 2 + (a.y - cur.y) ** 2))
            .map(n => (
            <line key={`go-hit-${n.dir}-${n.name || n.dest}`} x1={px(cur.x)} y1={py(cur.y)} x2={px(n.x)} y2={py(n.y)}
              stroke="rgba(0,0,0,0)" strokeWidth={36} pointerEvents="stroke" data-map-node-hit-target=""
              style={{ cursor: "pointer" }}
              onClick={(e) => {
                if (suppressClickRef.current) { suppressClickRef.current = false; return; }
                onGo(n.dir, n.explored ? n.name : n.dest, n.locked);
              }} />
          ))}
          {/* 节点：用九宫格三态贴图 */}
          {nodes.map(n => {
            const cx = px(n.x), cy = py(n.y);
            const label = n.name ? (n.name.includes("·") ? n.name.split("·").pop() : n.name) : "";
            const clickable = !loading && (n.reachable || n.locked);
            const hov = hover === (n.name || n.dir);
            const fs = uniformFs;
            // 名牌即节点：双线框+大字。当前所在=唯一朱红边。
            const pw = labelLen(n) * fs + 28;
            const ph = fs + 24;
            const hitArea = makeNodeHitArea(cx, cy, pw, ph);
            const edge = n.current || (hov && clickable) ? accent : "var(--map-node-edge)";
            const onClickNode = (e) => {
              // 拖动过就不触发点击（避免拖完误跳转）
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (clickable) onGo(n.dir, n.explored ? n.name : n.dest, n.locked);
            };
            return <g key={n.name || n.dir} style={{ cursor: clickable ? "pointer" : "default" }}
              onClick={onClickNode}
              onMouseEnter={() => setHover(n.name || n.dir)} onMouseLeave={() => setHover(null)}>
              {clickable && <rect data-map-node-hit-target="" {...hitArea} fill="transparent" pointerEvents="all" />}
              {!n.explored && (
                <rect x={cx - NW/2} y={cy - NH/2} width={NW} height={NH} fill="none"
                  stroke={hov && clickable ? "var(--text-dim)" : "var(--border)"} strokeWidth={1} strokeDasharray="4 3" />
              )}
              {!n.explored ? (
                <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fill={hov ? "var(--parchment)" : "var(--map-unknown)"} fontSize="20" fontWeight="bold" style={{ pointerEvents: "none", textShadow: "0 1px 2px var(--black)" }}>?</text>
              ) : (
                <g style={{ pointerEvents: "none" }}>
                  <g style={{ animation: n.current ? "cmPulse 2.4s ease-in-out infinite" : "none" }}>
                    <rect x={cx - pw / 2} y={cy - ph / 2} width={pw} height={ph} fill="var(--map-node-bg)" stroke={edge} strokeWidth={2} />
                    <rect x={cx - pw / 2 + 3} y={cy - ph / 2 + 3} width={pw - 6} height={ph - 6} fill="none" stroke={edge} strokeWidth={1} />
                  </g>
                  <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle"
                    fill={n.current ? accent : "var(--map-node-text)"} fontSize={fs} fontFamily="inherit" fontWeight="bold">{label}</text>
                </g>
              )}
              {n.locked && <text x={cx + pw / 2 - 8} y={cy - ph / 2 + 12} textAnchor="middle" fontSize="12" style={{ pointerEvents: "none" }}>🔒</text>}
              {n.hubBadge && <HubBadgeMark badge={n.hubBadge} pos={{ cx, cy, ph }} onOpen={(hubId) => onHubBadge?.(hubId)} />}
            </g>;
          })}
        </g>
      </svg>
    </div>
  );
}

const cmZoomBtn = {
  cursor: "pointer", width: 22, height: 22, lineHeight: "20px", textAlign: "center",
  fontSize: "var(--fs-lg)", color: "var(--map-title-text)", background: "rgba(240,232,210,0.85)",
  border: "1px solid var(--map-locked)", borderRadius: 0, userSelect: "none", display: "block", fontWeight: "bold",
};
