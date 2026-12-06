// LORE-1 镇世奇书《三江天烹录》三卷——全图唯一神器，归属由 varTree.世界.天烹录 账本追踪。
// 铁律：不进随机掉落池/商店/礼物池（noRandomDrop/noShop/noGift 三锁，测试锁死）；
// 借阅抄录不复制物件（全图卷册物件恒 3），转手只经真实事件。
const items = {
"《三江天烹录·蜀卷》": { name: "《三江天烹录·蜀卷》", category: "misc", quality: "红", tags: ["奇书", "神器", "天烹录"], scrollId: "shu", uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true, desc: "巴蜀百味篇。前朝厨道大宗师手迹，纸页被油烟浸得发黄，翻开能闻到百年前的麻辣鲜香。书脊里夹着半张巴蜀山河食性图——苏酥说这东西「不是菜谱，是半部天下」。" },
"《三江天烹录·藏卷》": { name: "《三江天烹录·藏卷》", category: "misc", quality: "红", tags: ["奇书", "神器", "天烹录"], scrollId: "zang", uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true, desc: "雪域燃穹篇。经卷用藏纸誊抄，边缘有酥油灯熏过的痕迹。记载雪鼎锁元之法——炖烤焖之间锁住元气，雪域僧俗两界为此打过三场仗。" },
"《三江天烹录·滇卷》": { name: "《三江天烹录·滇卷》", category: "misc", quality: "红", tags: ["奇书", "神器", "天烹录"], scrollId: "dian", uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true, desc: "秘林百草篇。百草的毒与鲜在页间共生，记载化毒为鲜、化鲜为药的门径。巫婆婆说「读懂它的人，一指能活人，一指能封脉」。" },
};
export default { item: items, itemGroup: { HEAVENLY_TOME: Object.keys(items) } };
