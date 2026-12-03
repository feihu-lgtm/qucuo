// 开始界面的语言状态：读写 localStorage，同步 <html lang>。存储不可用时静默回落，不影响游戏。
import { useCallback, useEffect, useState } from "react";
import { ENTRY_LANG_KEY, detectEntryLang } from "./entryCopy.js";

function readStored() {
  try { return window.localStorage.getItem(ENTRY_LANG_KEY); } catch { return null; }
}

export function useEntryLang() {
  const [lang, setLangState] = useState(() =>
    detectEntryLang(readStored(), typeof navigator !== "undefined" ? navigator.language : ""));

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  }, [lang]);

  // 离开开始界面（进游戏）时把 lang 还原成中文，因为游戏正文只有中文。
  useEffect(() => () => {
    if (typeof document !== "undefined") document.documentElement.lang = "zh-CN";
  }, []);

  const setLang = useCallback((next) => {
    setLangState(next);
    try { window.localStorage.setItem(ENTRY_LANG_KEY, next); } catch { /* 存不了就只在本次生效 */ }
  }, []);

  return [lang, setLang];
}
