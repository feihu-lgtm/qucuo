import React from "react";
import {
  buildDebugBundle, crashReportText, downloadDebugBundle, downloadSaveSnapshot, explainCrash,
  lastGoodSnapshot, recordError, resumeFromSnapshot,
} from "../../infra/crashKit.js";
import { crashRescueSnapshots } from "../../store/crashRescue.js";
import { getRngState } from "../../utils/rng.js";
import { CURRENT_VERSION } from "../../utils/version.js";

// 通用错误边界。任何被它包住的子组件在 render / 生命周期 / 副作用里抛错，
// 不再让整个 React 树白屏/黑屏，而是就地显示：白话原因、出错时正在处理什么、完整报错原文
// （报错一句、程序调用栈、界面组件栈），可一键复制全文、下载调试包。
//
// rescue（只给最外层「程序」边界开）：游戏整体崩了时
//   1. 立刻自动下载一份「上一次还好的存档」（撤销点，即最近一次行动之前；没有就用最后一次自动存档），
//      格式就是「设置 → 存档 → 从文件导入存档」认得的 .json，任何时候都能导回来；
//   2. 给两条续玩的路：回到出错前一步继续（回滚），或带着出错时的进度继续；
//      选哪条，另一份都留进存档槽位（「出错留存·…」），选错了还能读回来。
// 局部边界（如切磋界面）不开 rescue：只关掉出错的界面，游戏本体还在。
//
// 为什么需要它：战斗界面(DuelScreen)这类复杂组件一旦在 render 阶段读到
// undefined 属性，错误发生在 React 渲染流程里，事件处理里的 try/catch 兜不到；
// 赴约见面这类副作用里抛的错同理（rdvMeet 漏登记那次就是整页掀翻）。
const VERSION_TEXT = `${CURRENT_VERSION?.codename || ""} ${CURRENT_VERSION?.time || ""}`.trim();

const S = {
  page: {
    position: "fixed", inset: 0, zIndex: 9999, overflowY: "auto",
    background: "rgba(10,12,20,0.96)", color: "var(--error-text)",
    display: "flex", flexDirection: "column", alignItems: "center",
    padding: "24px 16px", fontSize: "var(--fs-md)", lineHeight: 1.6,
  },
  inner: { width: "100%", maxWidth: 680, display: "flex", flexDirection: "column", gap: 12 },
  title: { fontSize: "var(--fs-lg)", color: "var(--error-title)" },
  box: {
    background: "var(--ink-error-bg)", border: "1px solid var(--error-edge)",
    padding: "10px 14px", wordBreak: "break-word",
  },
  heading: { color: "var(--error-hint)", fontSize: "var(--fs-xs)", marginBottom: 4 },
  reason: { color: "var(--error-text)" },
  message: { color: "var(--error-message)", fontFamily: "monospace" },
  raw: {
    whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: "var(--fs-xs)", color: "var(--error-stack)",
    maxHeight: 260, overflowY: "auto", margin: 0,
  },
  hint: { color: "var(--error-hint)", fontSize: "var(--fs-xs)" },
  row: { display: "flex", flexWrap: "wrap", gap: 8 },
  button: {
    cursor: "pointer", color: "var(--error-text)", padding: "8px 16px",
    border: "1px solid var(--error-button-edge)", background: "var(--ink-error-bg)", fontSize: "var(--fs-sm)",
  },
  primary: {
    cursor: "pointer", color: "var(--clay)", padding: "8px 16px",
    border: "1px solid var(--accent)", background: "var(--ink-tier-bg)", fontSize: "var(--fs-sm)",
  },
  disabled: { opacity: 0.45, cursor: "not-allowed" },
  choice: { display: "flex", flexDirection: "column", gap: 4 },
};

// 「带着出错时进度」时留存的那份好档叫什么：撤销点叫出错前一步，退回来的自动存档照实叫上一次自动存档
const keepKindFor = (lastGood) => (lastGood?.source === "undo" ? "出错前一步" : "上一次自动存档");

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "absolute";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false, error: null, info: null, caughtAt: null,
      rescue: null, downloadedFile: "", downloadFailed: false, busy: "", note: "", failedResume: "",
    };
    this.rescuedFor = null;
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error, caughtAt: new Date() };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    if (this.props.rescue && this.rescuedFor !== error) {
      this.rescuedFor = error;
      this.prepareRescue();
    }
  }

  prepareRescue() {
    const { previous, current } = crashRescueSnapshots();
    const lastGood = lastGoodSnapshot(previous);
    let downloadedFile = "";
    let downloadFailed = false;
    if (lastGood.snapshot) {
      try {
        downloadedFile = downloadSaveSnapshot(lastGood.snapshot, "出错前存档") || "";
      } catch (err) {
        downloadFailed = true;
        recordError(err, { source: "ErrorBoundary.autoDownloadSave" });
      }
    }
    this.setState({ rescue: { previous, current, lastGood }, downloadedFile, downloadFailed });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, info: null, rescue: null, downloadedFile: "", note: "" });
    this.props.onReset?.();
  };

  handleDownloadDebugBundle = () => {
    try {
      downloadDebugBundle(buildDebugBundle({ version: CURRENT_VERSION, rngState: getRngState }));
    } catch (error) {
      recordError(error, { source: "ErrorBoundary.debugBundle" });
    }
  };

  reportText() {
    return crashReportText({
      error: this.state.error, info: this.state.info, version: VERSION_TEXT,
      label: this.props.label || "界面", when: this.state.caughtAt || new Date(),
    });
  }

  handleCopy = async () => {
    const ok = await copyText(this.reportText());
    this.setState({ note: ok ? "报错全文已复制。" : "复制没成功，请长按上面的报错原文手动选取。" });
  };

  handleRedownload = () => {
    const snapshot = this.state.rescue?.lastGood?.snapshot;
    try {
      const file = downloadSaveSnapshot(snapshot, "出错前存档");
      this.setState({ downloadedFile: file || "", downloadFailed: !file });
    } catch (error) {
      recordError(error, { source: "ErrorBoundary.redownloadSave" });
      this.setState({ downloadFailed: true });
    }
  };

  handleDownloadCurrent = () => {
    try {
      downloadSaveSnapshot(this.state.rescue?.current, "出错时进度");
    } catch (error) {
      recordError(error, { source: "ErrorBoundary.downloadCurrent" });
    }
  };

  resume = async (which) => {
    const rescue = this.state.rescue;
    if (!rescue || this.state.busy) return;
    const rollback = which === "previous";
    const target = rollback ? rescue.previous : rescue.current;
    if (!target) return;
    this.setState({ busy: which, note: rollback ? "正在回到出错前一步……" : "正在保留出错时的进度……" });
    try {
      // 带着出错时进度续玩会盖掉自动存档：先把上一次还好的存档（撤销点，没有就是那份自动存档）留进槽位
      await resumeFromSnapshot(target, rollback
        ? { keep: rescue.current, keepKind: "出错时进度" }
        : { keep: rescue.lastGood.snapshot, keepKind: keepKindFor(rescue.lastGood) });
      (this.props.reload || (() => window.location.reload()))();
    } catch (error) {
      recordError(error, { source: `ErrorBoundary.resume.${which}` });
      this.setState({
        busy: "",
        note: `没能写入存档：${error?.message || error}。页面没有刷新，进度都还在。请点「下载${rollback ? "出错前存档" : "出错时进度"}」把文件存下来，回开始界面后在「设置 → 存档 → 从文件导入存档」导回。`,
        failedResume: which,
      });
    }
  };

  renderRescue() {
    const { rescue, downloadedFile, downloadFailed, busy } = this.state;
    if (!rescue) return null;
    const { previous, current, lastGood } = rescue;
    const lastGoodText = lastGood.source === "undo" ? "你最近一次行动之前的进度" : "最后一次自动存档";
    return (
      <>
        <div style={S.box}>
          <div style={S.heading}>存档</div>
          {downloadedFile && (
            <div style={S.reason}>已自动下载上一次还好的存档（{lastGoodText}）：{downloadedFile}</div>
          )}
          {!lastGood.snapshot && <div style={S.reason}>这次没有找到可下载的存档。</div>}
          {lastGood.snapshot && !downloadedFile && (
            <div style={S.reason}>{downloadFailed ? "自动下载没成功，" : "浏览器拦下了自动下载，"}请点下面「再下载一次出错前存档」。</div>
          )}
          <div style={S.hint}>
            这份文件随时可以导回来：回开始界面，打开「设置 → 存档」，点「⬆ 从文件导入存档」，选这个文件，再在下方槽位里读取。
          </div>
        </div>
        <div style={S.choice}>
          <button type="button" disabled={!previous || !!busy} onClick={() => this.resume("previous")}
            style={previous && !busy ? S.primary : { ...S.primary, ...S.disabled }}>
            回到出错前一步，继续玩
          </button>
          <div style={S.hint}>
            {previous
              ? "撤掉最近一次行动的结果，从它之前接着玩。出错时的进度会另存为槽位「出错留存·出错时进度」。"
              : "没有可回滚的上一步（刚读档或刚开局时没有撤销点）。"}
          </div>
        </div>
        <div style={S.choice}>
          <button type="button" disabled={!current || !!busy} onClick={() => this.resume("current")}
            style={current && !busy ? S.button : { ...S.button, ...S.disabled }}>
            带着出错时的进度，继续玩
          </button>
          <div style={S.hint}>
            {!current && "这次拿不到出错时的进度。"}
            {current && lastGood.snapshot
              && `保留崩之前已经发生的一切（比如刚说完的话）。如果一进去又崩，就回开始界面，读槽位「出错留存·${keepKindFor(lastGood)}」。`}
            {current && !lastGood.snapshot && "保留崩之前已经发生的一切（比如刚说完的话）。这次没有可留存的旧存档，一进去又崩的话只能回开始界面重来。"}
          </div>
        </div>
      </>
    );
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const { error, info, note } = this.state;
    const { reason } = explainCrash(error);
    const raw = [
      `${error?.name || "Error"}: ${error?.message || String(error ?? "")}`,
      error?.stack ? `\n程序调用栈：\n${error.stack}` : "",
      info?.componentStack ? `\n界面组件栈：${info.componentStack}` : "",
    ].join("");
    return (
      <div style={S.page} role="alert">
        <div style={S.inner}>
          <div style={S.title}>⚠ {this.props.label || "界面"}出错了（已拦截，未黑屏）</div>
          <div style={S.box}>
            <div style={S.heading}>白话原因</div>
            <div style={S.reason}>{reason}</div>
          </div>
          <div style={S.box}>
            <div style={S.heading}>报错原文</div>
            <div style={S.message}>{error?.message || String(error ?? "")}</div>
            <pre style={S.raw}>{raw}</pre>
          </div>
          {this.props.rescue && this.renderRescue()}
          <div style={S.row}>
            <button type="button" onClick={this.handleCopy} style={S.button}>复制报错全文</button>
            <button type="button" onClick={this.handleDownloadDebugBundle} style={S.button}>下载调试包</button>
            {this.props.rescue && this.state.rescue?.lastGood?.snapshot && (
              <button type="button" onClick={this.handleRedownload} style={S.button}>
                {this.state.failedResume === "previous" ? "下载出错前存档" : "再下载一次出错前存档"}
              </button>
            )}
            {this.props.rescue && this.state.failedResume === "current" && this.state.rescue?.current && (
              <button type="button" onClick={this.handleDownloadCurrent} style={S.button}>下载出错时进度</button>
            )}
            <button type="button" onClick={this.handleReset} style={S.button}>
              {this.props.rescue ? "回开始界面" : "关闭，返回"}
            </button>
          </div>
          {note && <div style={S.hint}>{note}</div>}
          <div style={S.hint}>把报错全文或调试包发给作者，就能定位到具体是哪一行崩的。</div>
        </div>
      </div>
    );
  }
}
