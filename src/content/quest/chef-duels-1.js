// KITCHEN-3 PR-B 踢馆挑战（设计稿 §4.2/第九章）：十八厨侠谱的「野灶斗厨」挑战池。
// 每人一条两段式踢馆链：到厨侠本人面前接战 → 在其真实灶房真做菜（requiresCook 段级下厨闸，
// 判据读 cookMeal 实际 cook.score，minScore 即该厨侠的守擂线=击败线）→ 回本人面前复命落账。
// 复用 localStages/legworkGate/stageBrief/questCookGate 现有闸，不建平行任务系统；
// 只预制事实与提示词种子，正文 AI 写，AI 失败零状态变化。
// 守擂线口径：按厨侠 levelCap（与 residentGroup 常驻表同值，测试锁）映射——
//   1→45 / 2→55 / 3→65 / 4→75 / 5→88。分数即 cook.score 实分，不做第二套评分。
// 余味（品馔录人·评委）不入挑战池；古玄衣邀战需「集锅/持卷」库存门槛，
// 现有 questGate 不读背包，本批如实不开，留后续单（PR 报备）。
// 奖励：常客好感 +30（收为常客事实）、阅历/威望；★奇珍与菜谱名录缺位——如实不挂，报备留后续单。

// ── 踢馆名册（key/据点/接战房间/灶房/档位全部对真实内容核验，守卫测试锁）──
const DUELS = [
  { key: "lao_sun", name: "老孙", epithet: "孙长灶", district: "鱼定村", room: "老孙饭馆", kitchen: "老孙饭馆·灶房", cap: 1,
    flavor: "鲜香", techniques: "炖卤", cookware: "溪边旧铁锅",
    hook: "村口饭馆的掌勺师父把锅铲往灶口一搁：馆子开了一辈子，还没遇上几个真敢踢灶的。" },
  { key: "am_quzhen", name: "阿姆曲珍", epithet: "熊山屠婆", district: "大草甸", room: "熊山口", kitchen: "熊山口·陶罐灶", cap: 3,
    flavor: "酱香", techniques: "煨焖", cookware: "熊山陶炖罐",
    hook: "熊山口的老汤十年不熄，女屠户拍着陶罐说：谁敢在这口罐前班门弄斧，她就把谁的菜倒进雪里喂鹰。" },
  { key: "ba_te_er", name: "巴特尔", epithet: "草甸炙王", district: "大草甸", room: "断鞍古驿", kitchen: "古驿炙棚", cap: 4,
    flavor: "糊辣", techniques: "烤串", cookware: "跑马会炭烤架",
    hook: "斗厨台卫冕冠军的炭烤架常年不凉，他说跑马会的夜空下，还没人能从他的火槽上夺走一串肉的彩头。" },
  { key: "lu_dawan", name: "鲁大碗", epithet: "黑风酸坛", district: "黑风寨", room: "伙房", kitchen: "伙房", cap: 3,
    flavor: "酸辣", techniques: "腌爆", cookware: "黑风寨腌菜坛",
    hook: "寨里伙房的大头领抱着腌菜坛放话：黑风寨的酸汤谁喝谁服，不服的，灶上见真章。" },
  { key: "jiang_bandu", name: "江半渡", epithet: "石板浪客", district: "玉泉寨", room: "狼曲篝火灶台", kitchen: "狼曲篝火灶台", cap: 3,
    flavor: "清淡", techniques: "烙焯", cookware: "玉泉寨石板",
    hook: "河滩摆渡的隐士把烧热的石板往篝火边一翻：烤烙这一手，他在这条河上没遇到过对手。" },
  { key: "meng_sanniang", name: "孟三娘", epithet: "铁火", district: "天都镇", room: "孟记铁铺", kitchen: "孟记铁铺·炉火间", cap: 4,
    flavor: "麻辣", techniques: "炒爆", cookware: "孟记熟铁炒锅",
    hook: "女铁匠抡完锤开锅灶，说打锅如练刀、火候不到锅不成——想在她的炉火间动勺，先问过她手里的铁铲。" },
  { key: "bai_yanzhou", name: "白砚舟", epithet: "煎铛书生", district: "天都镇", room: "天都行脚楼", kitchen: "行脚楼·灶房", cap: 3,
    flavor: "家常", techniques: "煎贴", cookware: "天都镇平底煎铛",
    hook: "落魄书生在行脚楼卖锅贴度日，铁铲使得比判官笔还准，他说煎铛上的功夫，也是功夫。" },
  { key: "xie_zhuxi", name: "谢竹溪", epithet: "青竹蒸客", district: "雅江", room: "青衣楼", kitchen: "青衣楼·灶房", cap: 4,
    flavor: "鲜香", techniques: "蒸片", cookware: "竹编蒸笼（三层）",
    hook: "百味大比常胜亚军在青衣楼临窗独酌，三层竹蒸笼在灶上叠得齐肩——他说蒸菜最见功底，火候差一息，鲜味全散。" },
  { key: "zhaxi_tiejian", name: "扎西铁肩", epithet: "马帮锅头", district: "打箭炉", room: "大锅庄总号", kitchen: "大锅庄总号·灶房", cap: 4,
    flavor: "鲜香", techniques: "炖炝", cookware: "铜吊壶",
    hook: "茶马古道首席锅头的铁壶墩在锅庄灶口，他走南闯北押了半辈子调料车队，灶上的眼界比山还高。" },
  { key: "gesang_wangmu", name: "格桑旺姆", epithet: "紫铜炉主", district: "打箭炉", room: "长青春茶馆", kitchen: "长青春茶馆·灶房", cap: 4,
    flavor: "麻辣", techniques: "烩灼", cookware: "打箭炉酥油铜火锅",
    hook: "茶马行馆女东家以至阳内功催沸铜锅，打箭炉茶马宴上她点的头菜，没人敢说不字。" },
  { key: "gongbusang", name: "贡布桑", epithet: "冰湖渔隐", district: "贡措海", room: "湖畔", kitchen: "湖畔渔火灶棚", cap: 3,
    flavor: "清淡", techniques: "蒸灼", cookware: "贡措海鱼釜",
    hook: "冰湖渔隐听得见冰下的鱼群，他的鱼釜只煮最鲜的一网——湖上风大，灶棚里的火却稳得纹丝不动。" },
    // 西厢书房在「雪山派令牌钥匙」锁的弟子别院内——拜入雪山派（flag 雪山派弟子，入门即授钥）才进得去，门槛锁随任务闸（Review 0002）
  { key: "leng_shuanghua", name: "冷霜华", epithet: "雪灶寒姬", district: "雪山派", room: "内堂", kitchen: "西厢书房", cap: 4, requiresFlags: ["雪山派弟子"],
    flavor: "甜", techniques: "蒸冰镇", cookware: "雪山派石灶釜",
    hook: "雪山派司膳长老的冰镇甜品是一绝，她说雪线以上的灶火最考心性，火急一分，菜就死了。" },
  { key: "liu_hanyan", name: "柳含烟", epithet: "官窑厨娘", district: "锦官城", room: "绛纱留香阁", kitchen: "醉仙楼·后厨", cap: 2,
    flavor: "鱼香", techniques: "炖熘", cookware: "锦官城珐琅砂锅",
    hook: "百味大比守擂王、醉仙楼总掌勺的珐琅砂锅从不离手——擂主之位是打出来的，不是让出来的。" },
  { key: "a_bu_du", name: "阿卜杜", epithet: "赤沙胡厨", district: "焚风渡", room: "烈火铜锅肆", kitchen: "烈火铜锅肆·灶房", cap: 3,
    flavor: "糊辣", techniques: "烘贴", cookware: "焚风渡馕坑",
    hook: "丝路商队的馕王带着一身异域奇香，馕坑里的火光映着他的金耳环——他说西域的火，中原人未必降得住。" },
  // 试毒暗阁上锁（unlockCondition quest_tang2_s1）——踢馆须先走通唐门线 wuxianhuohuan（quest_tang4_s1 开锁），门槛锁随任务闸自开（可达性守卫口径）
  { key: "tang_wuwei", name: "唐无味", epithet: "机括毒厨", district: "蜀南唐堡", room: "试毒暗阁", kitchen: "试毒灶房", cap: 4, requiresQuestCompleted: "tangmen_4_wuxianhuohuan",
    flavor: "怪味", techniques: "蒸颠", cookware: "蜀南唐堡机关笼",
    hook: "唐门试毒执事专爱黑暗料理，机关笼屉层层叠叠——他评菜只看敢不敢吃第二口，分数倒在其次。" },
  { key: "zui_bancheng", name: "醉半城", epithet: "天锅酒仙", district: "锦官城", room: "锦官大车店", kitchen: "大车店·灶房", cap: 5,
    flavor: "糟香", techniques: "酿煸", cookware: "锦官城蒸馏器",
    hook: "丐帮宿老醉卧大车店，灶上一锅糟香飘半城——他说酒糟入菜的境界，这辈子只遇到过三个知音。" },
];

// 守擂线：档位 → requiresCook.minScore（击败线，含本数）
const CAP_MIN_SCORE = Object.freeze({ 1: 45, 2: 55, 3: 65, 4: 75, 5: 88 });

const quest = {};
for (const d of DUELS) {
  const minScore = CAP_MIN_SCORE[d.cap];
  quest[`duel_${d.key}`] = {
    id: `duel_${d.key}`,
    type: "QT_TALK",
    title: `踢馆·${d.epithet}`,
    ...(d.requiresQuestCompleted ? { requiresQuestCompleted: d.requiresQuestCompleted } : {}),
    ...(d.requiresFlags ? { requiresFlags: d.requiresFlags } : {}),
    giver: d.name,
    description: `${d.hook}踢馆规矩：你亲自掌灶、当场出菜，菜色压过他的守擂线（灶上评分 ${minScore}），他认你为座上常客；压不过，就当给他添个下酒的话柄。`,
    stages: [
      {
        id: "s1_accept",
        description: `去${d.district}${d.room}见${d.name}，当面接下这场踢馆。${d.name}善${d.flavor}一路，${d.techniques}两手上见真章，本命灶具是${d.cookware}。`,
        playerHint: `去${d.district}·${d.room}找${d.name}接战——话说出口，灶上就没了退路。`,
        completionFlag: `duel_${d.key}_met`,
        requireLocation: { district: d.district, inner: d.room },
        onReach: { exp: 1, favorability: { [d.name]: 2 } },
      },
      {
        id: "s2_duel",
        description: `进${d.kitchen}亲自掌灶，当场做出灶上评分 ${minScore} 以上的菜——这是${d.name}的守擂线。做完回${d.room}让他亲口尝评：压线即败他，他认你为常客。`,
        playerHint: `在${d.district}·${d.kitchen}做一道灶上评分 ≥${minScore} 的菜，再回${d.room}复命。`,
        completionFlag: `duel_${d.key}_won`,
        requireLocation: { district: d.district, inner: d.room },
        requiresCook: { district: d.district, inner: d.kitchen, minScore },
        onReach: { exp: 4, reputation: 8, favorability: { [d.name]: 30 }, flags: [`duel_won_${d.key}`] },
      },
    ],
  };
}

export default { quest };
