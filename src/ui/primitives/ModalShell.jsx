// 统一弹窗外壳（路线图 U1-1）
// ---------------------------------------------------------------------------
// 负责遮罩、标题栏、关闭按钮、Esc 关闭、点遮罩关闭（可关）、移动端全屏、焦点锁定。
// 层级只能从 tokens.css 的 --z-* 档位里选（data-layer 属性选档），不再在各界面里手写
// zIndex 数字。外壳本身不写内联 style，定位与层级全在 tokens.css 的 .ui-modal-* 类里。
//
// 移动端全屏沿用 mobile.css 里已有的 mobile-overlay-root / -panel / -header / -close
// 四个类，所以迁过来的弹窗在手机上的表现与原先一致。点遮罩关闭沿用
// useOverlayCloseGuard，避免"从弹窗里拖选文字拖到遮罩上松手就被关掉"。
//
// 动效（motion.css §11）：backdrop="soft" 的短菜单在桌面端从触发处展开、取消时沿原路收回；
// exitAnimation={false} 可关掉收回（例如关闭其实是“返回上一页”）。其余外壳行为不变。
//
// 可选外观：backdrop="ink"（默认，--ink-overlay）或 "soft"（--ink-overlay-soft，短菜单用）；
// chrome={false} 去掉面板默认的底色、描边、内边距和尺寸上限，给自带版式的面板用。
//
// 用法：
//   <ModalShell title="版本历史" onClose={onClose} layer="top" panelStyle={{ width: 420 }}>
//     ……正文……
//   </ModalShell>

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useOverlayCloseGuard } from "../../utils/overlayClose.js";
import {
  FOCUSABLE_SELECTOR, isCloseKey, isTopModal, normalizeLayer, nextModalId, popModal, pushModal, wrapFocusIndex,
} from "./modalStack.js";
import { consumeAnchor, installAnchorTracking } from "../motion/anchor.js";
import { ANCHOR_TTL, anchorOrigin, exitKeyframes, exitOptions, isFinePointer, shouldAnchor } from "../motion/modalMotion.js";

// 锚点展开（backdrop="soft" 的短菜单，桌面端）：在捕获阶段记下触发元素的矩形。
if (typeof document !== "undefined") installAnchorTracking(document);

// 取消类关闭的入口：backdrop="soft" 时先沿原路收回再关；其余外壳就是 onClose 本身。
const ModalCloseContext = createContext(null);
export function useModalClose() {
  return useContext(ModalCloseContext);
}
// 面板内的「取消」：取外壳给的关闭入口；不在外壳内时退回 onClick。
export function ModalCancel({ as: Tag = "span", onClick, children, ...rest }) {
  const close = useModalClose();
  return <Tag {...rest} onClick={close || onClick}>{children}</Tag>;
}

const NOOP = () => {};
// 面板内的点击不再往外冒泡，与迁移前各弹窗内层的 stopPropagation 保持一致。
const stopPropagation = (event) => event.stopPropagation();

// 手机端面板的三种形态，都复用 mobile.css 里已有的类：
//   fullscreen —— mobile-overlay-panel，铺满屏幕（设置、版本历史这类长面板）
//   sheet      —— mobile-action-panel，居中的整宽卡片（物品、NPC 这类短菜单）
//   none       —— 不挂手机类，手机上保持桌面写法（大地图卷轴这类自带版式的）
//   custom     —— 根节点挂 mobile-overlay-root，面板不挂，由调用方用 panelClassName 自带手机规则
const MOBILE_PANEL_CLASS = { fullscreen: "mobile-overlay-panel", sheet: "mobile-action-panel", custom: "", none: "" };

export default function ModalShell({
  title = null,
  onClose = NOOP,
  children,
  layer = "dialog",
  closeOnBackdrop = true,
  closeOnEsc = true,
  showClose = true,
  closeLabel = "关闭",
  closeText = "× 关闭",
  headerExtra = null,
  mobile = "fullscreen",
  backdrop = "ink",
  chrome = true,
  className = "",
  panelClassName = "",
  rootStyle = undefined,
  panelStyle = undefined,
  ariaLabel = undefined,
  exitAnimation = true,
}) {
  const [id] = useState(nextModalId);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  const soft = backdrop === "soft";
  const exitRef = useRef(exitAnimation);
  useEffect(() => { exitRef.current = exitAnimation; }, [exitAnimation]);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // 取消类关闭（Esc、点遮罩、关闭钮、面板内 ModalCancel）：软遮罩菜单先播收回，再交给父层卸载；
  // 离场中不接点击（底层照常可点），重复触发忽略；超时兜底照常关闭。动作项仍直接调 onClose，立即收起。
  const requestClose = useCallback(() => {
    if (leavingRef.current) return;
    const panel = panelRef.current;
    if (!exitRef.current || !isFinePointer() || !panel || typeof panel.animate !== "function") {
      onCloseRef.current();
      return;
    }
    leavingRef.current = true;
    setLeaving(true);
    // 离场动画期间面板内焦点让出：否则焦点停在「送出」之类按钮上，回车仍会触发动作（取消后照样送礼扣物）。
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    const options = exitOptions();
    let animation = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onCloseRef.current();
      // 父层若没有因此卸载外壳（例如换页而非关闭），把面板复原。
      requestAnimationFrame(() => {
        if (!mountedRef.current) return;
        animation?.cancel();
        leavingRef.current = false;
        setLeaving(false);
      });
    };
    try {
      animation = panel.animate(exitKeyframes(), options);
      animation.finished.then(finish, finish);
    } catch {
      finish();
      return;
    }
    setTimeout(finish, options.duration + 100);
  }, []);
  const closeFor = soft ? requestClose : onClose;
  const closeGuard = useOverlayCloseGuard(closeOnBackdrop ? closeFor : NOOP);

  // 锚点展开：只在挂载时读一次锚点（600ms 内的触发才算，Suspense 迟挂载则回落到默认浮起）。
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !shouldAnchor({ backdrop })) return;
    const anchor = consumeAnchor(ANCHOR_TTL);
    const origin = anchorOrigin(anchor, panel.getBoundingClientRect());
    if (!origin) return;
    panel.style.setProperty("--cont-ox", `${origin.x}px`);
    panel.style.setProperty("--cont-oy", `${origin.y}px`);
    panel.setAttribute("data-anchor", "on");
  }, []);

  useEffect(() => {
    pushModal(id);
    const previousFocus = typeof document !== "undefined" ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });

    const onKeyDown = (event) => {
      if (!isTopModal(id)) return;
      if (closeOnEsc && isCloseKey(event)) {
        event.stopPropagation();
        if (soft) requestClose();
        else onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusables = [...panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR)];
      const target = wrapFocusIndex(focusables.length, focusables.indexOf(document.activeElement), event.shiftKey);
      if (focusables.length === 0) {
        event.preventDefault();
      } else if (target !== -1) {
        event.preventDefault();
        focusables[target].focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popModal(id);
      if (previousFocus && typeof previousFocus.focus === "function" && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [id, closeOnEsc]);

  const titleId = title ? `${id}-title` : undefined;
  const mobileMode = MOBILE_PANEL_CLASS[mobile] === undefined ? "fullscreen" : mobile;
  const rootClass = ["ui-modal-root", mobileMode !== "none" && "mobile-overlay-root", className].filter(Boolean).join(" ");
  const panelClass = ["ui-modal-panel", MOBILE_PANEL_CLASS[mobileMode], panelClassName].filter(Boolean).join(" ");
  const hasHeader = title !== null || headerExtra !== null || showClose;

  return (
    <div
      className={rootClass}
      data-layer={normalizeLayer(layer)}
      data-backdrop={backdrop === "soft" ? "soft" : "ink"}
      data-leaving={leaving ? "true" : undefined}
      style={rootStyle}
      onMouseDown={closeGuard.onMouseDown}
      onClick={closeGuard.onClick}
    >
      <div
        ref={panelRef}
        className={panelClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={titleId ? undefined : ariaLabel}
        data-chrome={chrome ? undefined : "none"}
        tabIndex={-1}
        style={panelStyle}
        onClick={stopPropagation}
      >
        {hasHeader && (
          <div className={mobileMode === "none" ? "ui-modal-header" : "ui-modal-header mobile-overlay-header"}>
            <div id={titleId} className="ui-modal-title">{title}</div>
            {headerExtra}
            {showClose && (
              <button type="button" className={mobileMode === "none" ? "ui-modal-close" : "ui-modal-close mobile-overlay-close"} aria-label={closeLabel} onClick={closeFor}>
                {closeText}
              </button>
            )}
          </div>
        )}
        <ModalCloseContext.Provider value={closeFor}>
          {children}
        </ModalCloseContext.Provider>
      </div>
    </div>
  );
}
