// 陈飞狐（adv_chen_feihu）随身物具名条目——祁连角弓/狼皮箭囊/铜扣皮护臂，照 spec 原文落地。
// 照 residents-fill 先例：OC 冒险者 carry 必须命中 CATALOG_INDEX，缺口在此补入目录。
const items = {
"祁连角弓": { name: "祁连角弓", category: "weapon", quality: "蓝", tags: ["弓", "塞外"], desc: "以桑柘木为胎、贴牦牛角与牛筋制成的边地硬弓，是部族老猎人传给陈飞狐的旧物，弓梢缠着褪色的红毡条。" },
"狼皮箭囊": { name: "狼皮箭囊", category: "accessory", quality: "绿", sixDim: { 身法: 1 }, tags: ["饰品", "箭囊", "塞外"], desc: "陈飞狐用自己射倒的头狼的皮缝成的箭囊，里面插着雕翎箭和几支专射飞禽的鸣镝。" },
"铜扣皮护臂": { name: "铜扣皮护臂", category: "armor", quality: "绿", tags: ["衣甲", "护臂", "塞外"], desc: "母亲亲手缝制的牛皮护臂，扣环是凉州集市上换来的黄铜，内侧还套着一枚骨制扳指。" },
};
export default { item: items, itemGroup: { FEIHU_GOODS: Object.keys(items) } };
