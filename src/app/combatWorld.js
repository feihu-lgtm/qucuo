// app 层转发：战斗规则进 ui 的入口——与 buildingWorld 之于建筑规则同一路数，
// ui 不直接 import domain/rules/combat（README 自述与代码保持一致）。
export { duelSpoilsAllowed } from "../domain/rules/combat/duelSpoils.js";
