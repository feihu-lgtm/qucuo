import React, { useState } from "react";
import { SERVICE_MENUS } from "../../../domain/data/buildings/menuData.js";
import { VENUE_SERVICE_DEFS, venueServicePrice } from "../../../features/buildings/brothel.js";
import { Overlay, Header, Btn } from "./common.jsx";
import { useSessionUi } from "../../../store/sessionUiStore.js";
import { pickLayerText, dailyOpera, dishPrice, restaurantMenuLike } from "../../../app/buildingWorld.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";

// WO-27B 风月档面板：建筑命中 venueService 白名单时渲染档位列表。
// 两态邀伴芯片皆可点——未过线走半价清谈态（halfPrice 标注），forbidden 硬锁不渲染。
export function venueTiersFor(building) {
  if (!building?.id) return [];
  return Object.entries(VENUE_SERVICE_DEFS)
    .filter(([, def]) => def.buildings.includes(building.id))
    .map(([key, def]) => ({ key, def }));
}

// 饭馆/酒楼/戏楼：点菜/点单，生成 buff flag，消耗银两
export default function ServiceScreen({ building, char, time, flags, onClose, inline, onOrder, onEnterBasement, onVenueService, dualCompanions = [], varTree, presentNpcNames = [] }) {
  // 表里双轨（WO-27A）：■模式下档位名换 innerLabel，数值/解锁条件不变。
  const nsfwOn = useSessionUi((s) => s.nsfwOn);
  const menuKey = building.menuKey || "饭馆";
  const isRestaurant = building.type === "restaurant";
  const money = char.money || 0;
  // WO-26F：戏园今日戏目取材近事；酒楼菜价随粮米平价（显示与结算同调 restaurantPriceMod/dishPrice）
  const lens = useBuildingLens(building);
  const isOpera = menuKey === "戏楼" || building.type === "theater";
  const opera = isOpera ? dailyOpera(lens) : null;
  const restaurantLike = restaurantMenuLike(building);
  const priceOf = (base) => (restaurantLike ? dishPrice(base, lens) : base);
  const venueTiers = venueTiersFor(building);
  const stateLike = { char, flags: flags || [], time };
  const presentSet = new Set(presentNpcNames);

  // 素斋地下室入口（仅 hasBasement 建筑显示）
  const menu = SERVICE_MENUS[menuKey] || [];
  const visibleMenu = menu.filter(item => !item.isHidden);

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building.name} onClose={onClose} />
      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--ink-text-dim)", marginBottom: 12, fontSize: "var(--fs-xs)" }}>
          银两 {money} 两
        </div>
        <div style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 10 }}>
          {building.desc}
        </div>

        {venueTiers.length > 0 && (
          <div className="venue-tier-list">
            {venueTiers.map(({ key, def }) => {
              const price = venueServicePrice(stateLike, key) ?? def.price;
              const npcBlocked = def.requireNpc && !presentSet.has(def.requireNpc);
              const tierLabel = pickLayerText(def, "label", nsfwOn);
              if (def.dual) {
                return (
                  <div key={key} className="venue-tier-card">
                    <div className="venue-tier-head">
                      <span className="venue-tier-name">{tierLabel}</span>
                      <span className="venue-tier-price">{price} 两起</span>
                    </div>
                    <div className="venue-tier-desc">邀一名同屋可双修的同伴合修（每日一回）；未过线半价清谈护法。</div>
                    <div className="venue-dual-chips">
                      {dualCompanions.length === 0 && <span className="venue-tier-desc">同屋暂无可邀的同伴。</span>}
                      {dualCompanions.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          className={`venue-dual-chip${c.unlocked ? "" : " venue-dual-chip-locked"}`}
                          disabled={money < (c.unlocked ? price : Math.max(1, Math.round(price * 0.5)))}
                          onClick={() => onVenueService?.(key, c)}
                        >
                          {c.name}{c.unlocked ? "·合修" : "·清谈"}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }
              return (
                <div key={key} className="venue-tier-card">
                  <div className="venue-tier-head">
                    <span className="venue-tier-name">{tierLabel}</span>
                    <span className="venue-tier-price">{price} 两</span>
                  </div>
                  <div className="venue-tier-desc">
                    {npcBlocked ? `${def.requireNpc}不在场，这档暂且办不了。` : `耗时 ${def.timeCost} 时辰`}
                  </div>
                  <Btn
                    label={tierLabel}
                    disabled={money < price || npcBlocked}
                    onClick={() => onVenueService?.(key)}
                  />
                </div>
              );
            })}
          </div>
        )}

        {opera && (
          <div style={{ marginBottom: 12 }}>
            <div className="world-opera-title">今日戏目 {opera.title}</div>
            <div className="world-opera-line">{opera.line}</div>
          </div>
        )}
        {visibleMenu.map(item => (
          <div key={item.name} style={{ marginBottom: 10, padding: "10px 12px", background: "var(--bg-ink)", borderRadius: 0, border: `1px solid var(--border)` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <span style={{ color: "var(--ink-text)", fontSize: "var(--fs-md)" }}>{item.name}</span>
              <span style={{ color: "var(--gold-bright)", fontSize: "var(--fs-sm)" }}>{priceOf(item.price)} 两</span>
            </div>
            <div style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 6 }}>{item.desc}</div>
            <div style={{ color: "var(--service-hint)", fontSize: "var(--fs-2xs)", marginBottom: 6 }}>
              +{item.buff} {item.val} · 持续 {item.duration} 时间单位
            </div>
            <Btn
              label={`点${item.name}`}
              disabled={money < priceOf(item.price)}
              onClick={() => onOrder(item)}
            />
          </div>
        ))}

        {building.hasBasement && (
          <div style={{ marginTop: 16, borderTop: `1px solid var(--border)`, paddingTop: 12 }}>
            <div
              onClick={onEnterBasement}
              style={{ color: "var(--service-dismiss)", fontSize: "var(--fs-xs)", cursor: "pointer", opacity: 0.6 }}
            >
              ∿ 往里走走…
            </div>
          </div>
        )}
      </div>
    </Overlay>
  );
}

// 素斋地下室（荤食）
export function BasementScreen({ char, time, onClose, inline, onOrder }) {
  const money = char.money || 0;
  const menu = SERVICE_MENUS["荤食地下室"] || [];

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name="素斋地下室" onClose={onClose} />
      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--service-note)", fontSize: "var(--fs-sm)", marginBottom: 12 }}>
          嗯…这里和楼上大不一样。香气扑鼻，烛光昏黄，不问来路，不问因由。
        </div>
        <div style={{ color: "var(--ink-text-dim)", marginBottom: 12, fontSize: "var(--fs-xs)" }}>
          银两 {money} 两（消耗功德，在此用餐 karma -2）
        </div>
        {menu.map(item => (
          <div key={item.name} style={{ marginBottom: 10, padding: "10px 12px", background: "var(--ink-cocoa-panel)", borderRadius: 0, border: `1px solid var(--service-card-edge)` }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "var(--service-item-name)", fontSize: "var(--fs-md)" }}>{item.name}</span>
              <span style={{ color: "var(--gold-bright)" }}>{item.price} 两</span>
            </div>
            <div style={{ color: "var(--service-item-desc)", fontSize: "var(--fs-xs)", marginBottom: 6 }}>{item.desc}</div>
            <Btn
              label="点这个"
              disabled={money < item.price}
              onClick={() => onOrder(item, -2)}
            />
          </div>
        ))}
      </div>
    </Overlay>
  );
}
