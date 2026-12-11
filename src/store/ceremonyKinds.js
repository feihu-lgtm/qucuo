// 盛事种类谓词的口径在 domain（src/domain/rules/festival/ceremonyKinds.js），这里转出给 store/ui 与地宫插件沿用旧路径。
export {
  CEREMONY_VARIANT_KINDS, CEREMONY_FUNERAL_KIND, ceremonyKindOfState, isSupportedCeremony,
} from "../domain/rules/festival/ceremonyKinds.js";
// 会场在哪、人在不在会场门前（口径在 domain ceremonyKnowledge.js）：地宫插件的盛事界面经这里读，不另开对主干的依赖
export { ceremonyVenue, isAtCeremonyVenue } from "../domain/rules/festival/ceremonyKnowledge.js";
