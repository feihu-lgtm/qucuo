export default { residentGroup: {
雪山派: [
    {
      name: "呼延雪", id: "resident_huyanxue", levelCap: 3,
      archetype: "proud", intimacy: { threshold: 65 },
      brief: "雪山派小师妹，好静不好动",
      personality: "话少，情绪波动很小，习惯用沉默代替回应，认定的人会异常依赖",
      carry: [
        { name: "雪山松纹剑", category: "weapon", quality: "蓝" },
        { name: "雪山练功服", category: "armor", quality: "白" },
        { name: "雪山问心珠", category: "accessory", quality: "蓝" },
        { name: "呼延雪的剑穗", category: "accessory", quality: "白" },
        { name: "松子糖", category: "misc", quality: "白" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "玄女", id: "resident_xuannu", levelCap: 4,
      intimacy: { threshold: 65, style: "空灵冷瞳·快感失焦贪婪吞吐" },
      brief: "后山温泉边的白衣女子，红瞳，话极少",
      personality: "安静，微倦，不摆架子也不亲近人。说话极少，一句是一句，从不解释。看人时是直看进去的，不带评判，也不闪躲。",
      fullBio: `雪山派后山温泉边常年有个白衣女子，短发，颜色是淡到发灰的青蓝，一双眼睛却是红的。
门里没人说得清她是几时来的、是哪一辈的师姐。何雨谢说她来的时候自己还没接掌门派；呼延雪说
自己打小就见她在那儿。问她姓名，她说人称玄女，再问就不答了。
她不练武，不管事，不与人往来，多数时候只是坐在温泉边的青石上，看着水汽升上雪线。有弟子撞见过
她整宿不动，第二天霜落了她一身，她也只是拂一拂就走了。
她身上有一件事全门派都觉得古怪：她能看见别人看不见的东西。不是装神弄鬼那种看见——她只是偶尔
会对着某个空处多看两眼，然后说一句没头没尾的话，说完就不再提。被她那么看过的人，事后回想起来
总觉得后颈发凉。
【关键设定·仅供叙事参考，不可主动向玩家挑明】她确实看得见旁白。她是这个世界里唯一意识到"主角
身边一直跟着一个不属于此地的存在"的人。但她不解释、不点破、也不认为这有什么好惊讶的——在她看来
那只是又一件寻常事。她对旁白没有敌意也没有兴趣，只是恰好看得见，且觉得那位一直在等什么。`,
      carry: [
        { name: "雪山松纹剑", category: "weapon", quality: "蓝" },
        { name: "白狐裘披风", category: "armor", quality: "紫" },
        { name: "素银项圈", category: "accessory", quality: "蓝" },
        { name: "雪山冰蚕丝", category: "misc", quality: "橙" },
        { name: "温泉边的青石子", category: "misc", quality: "白" },
        { name: "冻不化的霜花", category: "misc", quality: "蓝" },
        { name: "无字木牌", category: "misc", quality: "白" },
        { name: "雪莲幼苗", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "陆寒枝", id: "resident_luhanzhi", levelCap: 4,
      brief: "雪山派大师兄兼练功堂教习，外严内苦",
      personality: "古板严苛、外硬内苦，把「保住雪山最后十几个弟子的命」视作唯一职责；一旦确证大义与师门血仇，比谁都敢拔剑赴死",
      carry: [
        { name: "钝锋寒铁剑", category: "weapon", quality: "蓝" },
        { name: "雪山霜铁护心衣", category: "armor", quality: "蓝" },
        { name: "青铜戒尺牌", category: "accessory", quality: "绿" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "沈既白", id: "resident_shenjibai", levelCap: 3,
      brief: "雪山派三弟子，司库兼外务采买",
      personality: "热忱坦荡、脚踏实地，深谙柴米油盐与底层疾苦；对师母极孝，却咽不下山下百姓受剥削这口气",
      carry: [
        { name: "折雪短剑", category: "weapon", quality: "绿" },
        { name: "藏青牦牛皮袄", category: "armor", quality: "绿" },
        { name: "黄铜雪纹算盘坠", category: "accessory", quality: "绿" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "齐照野", id: "resident_qizhaoye", levelCap: 5,
      brief: "雪山派独臂守阁老剑奴，护剑三十年",
      personality: "沉默倔强、执念深重，为没能随老掌门共赴顶峰愧疚三十年；提及剑道时老眼陡然亮如寒星",
      carry: [
        { name: "独臂乌铁拐剑", category: "weapon", quality: "紫" },
        { name: "补丁羊皮老衲袄", category: "armor", quality: "绿" },
        { name: "玄铁旧剑阁钥", category: "accessory", quality: "蓝" },
        { name: "寒铁细剑", category: "weapon", quality: "蓝" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "穆怀青", id: "resident_muhuaiqing", levelCap: 4,
      brief: "雪山派二师兄兼巡山领队，外冷内细",
      personality: "沉稳寡言，外冷内细，巡山十年的习惯让他永远在听风里的动静；嘴上不饶人，手上从不亏待师弟妹",
      carry: [
        { name: "寒铁细剑", category: "weapon", quality: "蓝" },
        { name: "雪狐绒护肩", category: "armor", quality: "紫" },
        { name: "听雪素玉佩", category: "accessory", quality: "紫" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪山灵芝膏", category: "misc", quality: "蓝" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "关晚棠", id: "resident_guanwantang", levelCap: 3,
      archetype: "chivalrous",
      brief: "雪山派三师姐，掌管门中书房档册",
      personality: "爽利热心，记性极好，谁欠了束脩谁借走了剑谱她都记得清清楚楚；嘴上数落人，笔下替人兜底",
      carry: [
        { name: "折雪短剑", category: "weapon", quality: "绿" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "松子糖", category: "misc", quality: "白" },
      ],
    },
    {
      name: "石墩儿", id: "resident_shiduner", levelCap: 1,
      intimacy: { forbidden: true },
      brief: "雪山派最小的小师弟，负责客舍杂务",
      personality: "实心眼，力气大，见谁都叫师兄师姐；怕大师兄的戒尺，最馋山下带回来的松子糖",
      carry: [
        { name: "雪松木剑", category: "weapon", quality: "白" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "黄铜雪纹算盘坠", category: "accessory", quality: "绿" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "松子糖", category: "misc", quality: "白" },
      ],
    },
    {
      name: "何雨谢", id: "resident_heyuxie", levelCap: 4,
      archetype: "gentle", intimacy: { threshold: 60 },
      brief: "雪山派掌门师母",
      personality: "温和操持门派内外事务，对晚辈有天然关怀，偶尔流露疲惫",
      carry: [
        { name: "雪山派传习剑", category: "weapon", quality: "紫" },
        { name: "雪豹裘", category: "armor", quality: "紫" },
        { name: "雪山问心珠", category: "accessory", quality: "蓝" },
        { name: "雪山冰蚕丝", category: "misc", quality: "橙" },
        { name: "雪鸡炖松茸", category: "misc", quality: "紫" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
        { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      ],
    },
  ]
} };
