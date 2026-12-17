// 开始界面的菜单：哪几项、什么顺序、副题怎么写、哪项暂时收起。
// 只给数据与对应的动作名，点下去做什么由开始界面把动作接上（on.start、on.load…）。
// 斗蛐蛐、酒馆经营（醉三江）和角色入册暂时收起：hidden 只是不显示，功能都在，去掉 hidden 即恢复。
export function startMenuItems({ t, hasAutoSave = false, slotCount = 0, on = {} }) {
  const hasAnySave = hasAutoSave || slotCount > 0;
  return [
    { key: "start", label: t.start, sub: t.startSub, action: on.start, always: true, primary: true },
    // 没存档也能进：里面可以从文件导入
    { key: "load", label: t.load, sub: hasAnySave ? t.saves(slotCount + (hasAutoSave ? 1 : 0)) : t.noSaves, action: on.load, always: true },
    { key: "quickbattle", label: t.quickBattle, sub: t.quickBattleSub, action: on.quickBattle, always: true, hidden: true },
    { key: "tavernsim", label: t.tavernSim, sub: t.tavernSimSub, action: on.tavernSim, always: true, hidden: true },
    // 入册放在开局之前：导入的卡要当主角，只能在角色还没创建的时候用。
    { key: "cards", label: t.cards, sub: t.cardsSub, action: on.cards, always: true, hidden: true },
    { key: "gallery", label: t.gallery, sub: t.gallerySub, action: on.gallery, always: true },
    { key: "settings", label: t.settings, sub: t.settingsSub, action: on.settings, always: true },
    { key: "exit", label: t.exit, sub: t.exitSub, action: on.exit, always: true },
  ];
}
