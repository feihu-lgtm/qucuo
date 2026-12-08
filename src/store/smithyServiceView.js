// SMITHY 进阶：铁匠铺改造面板视图（UI 只经此读，不直连 domain/rules）。
import { SMITHY_FORGE_TIERS, SMITHY_SERVICES } from "../domain/data/shops/smithyServices.js";
import { favorOf, forgeWeaponOf, forgedOf, localMaterialsOf, serviceEligible, smithOf } from "../domain/rules/economy/smithyService.js";

export function smithyServiceView(state, shopKey) {
  const svc = SMITHY_SERVICES[shopKey];
  if (!svc) return null;
  const favor = favorOf(state, shopKey);
  const inv = state?.inv || [];
  const forged = forgedOf(state, shopKey);
  return {
    shopKey, smith: smithOf(shopKey)?.smith || "铁匠", favor,
    service: {
      name: svc.name, desc: svc.desc, money: svc.money, materials: svc.materials, minFavor: svc.minFavor || 0, engrave: !!svc.engrave,
      items: inv.filter((it) => serviceEligible(it, svc, shopKey)).map((it) => ({ id: it.id, name: it.engraveName ? `${it.name}「${it.engraveName}」` : it.name, quality: it.quality })),
    },
    forge: Object.entries(SMITHY_FORGE_TIERS).map(([tier, rule]) => ({
      tier, name: forgeWeaponOf(shopKey, tier), minFavor: rule.minFavor, money: rule.money,
      materials: localMaterialsOf(shopKey), matCount: rule.matCount, done: forged[tier] != null,
    })).filter((f) => f.name),
  };
}
