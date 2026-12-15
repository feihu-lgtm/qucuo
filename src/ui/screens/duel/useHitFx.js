import { useEffect, useRef, useState } from "react";

// 气血变动 → 挨打/回血的一次性动效：卡片抖一下、浮一个数字。
// 只看前后两次气血之差，不读战斗引擎；首帧不出字。重击（单次掉三成以上）字更大。
const FLOAT_MS = 1150;
const HIT_MS = 460;

export function useHitFx(hp, maxHp) {
  const prev = useRef(hp);
  const seq = useRef(0);
  const [floats, setFloats] = useState([]);
  const [flash, setFlash] = useState(null); // "hit" | "heal" | null
  useEffect(() => {
    const before = prev.current;
    prev.current = hp;
    if (!Number.isFinite(before) || !Number.isFinite(hp) || before === hp) return undefined;
    const delta = hp - before;
    const id = ++seq.current;
    const big = delta < 0 && maxHp > 0 && -delta >= maxHp * 0.3;
    setFloats((list) => [...list.slice(-3), { id, delta, big }]);
    setFlash(delta < 0 ? "hit" : "heal");
    const t1 = setTimeout(() => setFloats((list) => list.filter((f) => f.id !== id)), FLOAT_MS);
    const t2 = setTimeout(() => setFlash((cur) => (seq.current === id ? null : cur)), HIT_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [hp, maxHp]);
  return { floats, flash };
}
