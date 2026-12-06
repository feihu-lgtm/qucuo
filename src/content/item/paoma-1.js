// 跑马大会集市货（总纲 v3 4.1 外围集市：锦官商号/土特产/小礼物/食品/药品）。
const items = {
"鎏银发簪": { name: "鎏银发簪", category: "accessory", quality: "绿", sixDim: { 魅力: 1 }, tags: ["礼物", "首饰"], desc: "小礼物摊上最拿得出手的一件：鎏银簪头錾着卷草纹，不是足银但擦得极亮，摊主说「送姑娘，这个最稳妥」。" },
"绣纹荷包": { name: "绣纹荷包", category: "accessory", quality: "绿", sixDim: { 魅力: 1 }, tags: ["礼物", "杂物"], desc: "本地妇人绣的荷包，针脚密实，里面塞一撮干薰衣草。跑马大会一天能卖出两百个——送人的比自用的多。" },
"安神香囊": { name: "安神香囊", category: "accessory", quality: "蓝", tags: ["礼物", "香料"], consumable: { energyRestore: 2 }, effect: { energyRestore: 1 }, desc: "锦官商号摊上挂了字号牌的香囊，安息香掺冰片，针脚是蜀绣的「打籽绣」。挂床头助眠，送人显心意。" },
"锦官琉璃珠": { name: "锦官琉璃珠", category: "accessory", quality: "蓝", sixDim: { 魅力: 1, 气运: 1 }, tags: ["礼物", "舶来"], desc: "锦官城商号压箱的琉璃珠串，珠子在阳光下透出孔雀蓝的底。掌柜的说这是「外洋来的玩意儿」，价钱也确实像外洋来的。" },
"牦牛皮护腕": { name: "牦牛皮护腕", category: "armor", quality: "白", tags: ["土特产"], desc: "本地皮匠收摊前赶出来的护腕，牦牛皮双层缝合，针脚粗但皮料厚。跑马的、赶路的都爱戴一副。" },
"黑豆健蹄料": { name: "黑豆健蹄料", category: "sundry", quality: "绿", tags: ["药材", "马料"], desc: "达摩药堂师父配的一袋黑豆药料，黑豆炒得焦香，掺了碎骨粉和几味藏药。师父叮嘱：赛前三天开始喂，马蹄才压得住弯道的碎石子。" },
// 风干牦牛肉沿用 sundries-1.js 的既有词条（带体魄临时加成），这里不重复定义。
// 土司府仪卫戟沿用 standard-weapons-1.js 的制式词条（橙·atkMul 1.5·forceFirst），
// 比武彩头经 fromCatalog 直接发制式戟，这里不重复定义以免覆盖标准件。
};
// G3 年度总魁传世彩头：只经鱼定土司府颁总魁发一次，不进集市货、商店、掉落与礼物池。
const prizes = {
"跑马山传世金鞍": { name: "跑马山传世金鞍", category: "accessory", quality: "红", tags: ["彩头", "坐骑", "传世"], sixDim: { 身法: 2, 魅力: 3 }, uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true, desc: "土司府库里传了几代的金鞍，鞍桥包金錾着八宝纹，只颁给十二届联赛积分榜首的年度总魁。府里老人说，上一回从库里请出来，是三十年前的事。" },
};
export default { item: { ...items, ...prizes }, itemGroup: { PAOMA_GOODS: Object.keys(items), PAOMA_PRIZES: Object.keys(prizes) } };
