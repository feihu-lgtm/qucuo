// #752 U10 跑马大会客栈/马厩/浴阁服务屏——按钮只点火，落账全走 narrateFestivalBeat 通道。
import React from "react";
import { Overlay, Header, Btn } from "./common.jsx";
import { getPaomaCycleInfo } from "../../../features/festival/logic.js";
import { INN_FEED_COST, INN_BATH_COST, INN_FEED_ITEM, innEventFlag, horseFedFlag } from "../../../features/festival/logic.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { serviceQuote, INN_SERVICE_CAT } from "../../../app/buildingWorld.js";

const dimMarginStyle = { color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginTop: 8 };
const padStyle = { padding: 16 };
const textStyle = { color: "var(--text)", marginBottom: 12, fontSize: "var(--fs-md)" };
const rowStyle = { display: "flex", gap: 8, flexWrap: "wrap" };

export default function PaomaServiceScreen({ building, char, flags, time, inv, innerRoomName, inline, onClose, onInnEvent, onFeed, onBath, onRest }) {
  // 住宿显价与 restAtInn 结算同源：这里只加局势倍率做展示，结算以当下局势重算
  const lens = useBuildingLens(building);
  const innBase = building.innPrice || 10;
  const restCost = serviceQuote(innBase, lens, INN_SERVICE_CAT.rest);
  const superCost = serviceQuote(innBase * 3, lens, INN_SERVICE_CAT.rest);
  const day = Math.floor((time || 0) / 24);
  const phase = getPaomaCycleInfo(time).phase;
  const monthIndex = getPaomaCycleInfo(time).monthIndex;
  const dim = { color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 8 };
  const money = char?.money || 0;
  const isInn = building.id === "inn_paoma_grand";
  const isStable = building.id === "paoma_stable_feed";
  const isBath = building.id === "paoma_inn_bath";
  const eventRoom = isBath ? "客栈暖汤浴阁" : isStable ? "客栈后院大马厩" : (innerRoomName || "跑马大客栈大堂");
  const eventDone = (flags || []).includes(innEventFlag(day, eventRoom));
  const fed = (flags || []).includes(horseFedFlag(monthIndex));
  const hasFeed = (inv || []).some((it) => it.name === INN_FEED_ITEM);
  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building.name} onClose={onClose} />
      <div style={padStyle}>
        <p style={textStyle}>{building.desc}</p>
        <div style={dim}>银两 {money} 两{phase === "idle" ? " · 大会未开" : ""}</div>
        <div style={rowStyle}>
          {(isInn || isBath || isStable) && (
            // Review F3：四间房各有际遇权重（设计稿 2.3）——浴阁/马厩/雅间不再只有大堂有戏。
            // 按钮归本建筑所在内房；大堂屏按玩家当下所站内房掷（站在雅间按雅间权重）。
            <Btn label={eventDone ? "今日际遇已了" : "坐坐看（听钟声）"}
              disabled={eventDone || phase === "idle"}
              onClick={() => onInnEvent?.(isBath ? "客栈暖汤浴阁" : isStable ? "客栈后院大马厩" : (innerRoomName || "跑马大客栈大堂"))} />
          )}
          {isStable && (
            <Btn label={fed ? "本届已喂足" : `喂料（${INN_FEED_COST}两+${INN_FEED_ITEM}）`}
              disabled={fed || phase === "idle" || !hasFeed || money < INN_FEED_COST}
              onClick={() => onFeed?.()} />
          )}
          {isBath && (
            <Btn label={`泡暖汤（${INN_BATH_COST}两）`}
              disabled={phase === "idle" || money < INN_BATH_COST}
              onClick={() => onBath?.()} />
          )}
          {isInn && (
            // Review：际遇屏不能把住宿功能顶掉——普通/上等客房同 InnScreen 口径补上。
            <>
              <Btn label={`普通客房（${restCost}两）`}
                disabled={money < restCost}
                onClick={() => onRest?.(innBase, "普通客房")} />
              <Btn label={`上等厢房（${superCost}两）`}
                disabled={money < superCost}
                onClick={() => onRest?.(innBase * 3, "上等厢房")} />
            </>
          )}
          <Btn secondary label="关闭" onClick={onClose} />
        </div>
        {isStable && !hasFeed && !fed && (
          <div style={dimMarginStyle}>包里得有{INN_FEED_ITEM}——集市货摊或赛马集上寻来。</div>
        )}
      </div>
    </Overlay>
  );
}
