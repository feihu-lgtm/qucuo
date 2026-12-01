export default { district: {
雪山派: {
    anchor: "山门",
    rooms: {
      山门: {
        x: 0, y: 0,
        desc: "两株被雪压弯的古松夹着一座青石牌坊，风化的石碑上刻着「尘事止此」四字，三十六级冻石阶常年覆着扫不尽的薄霜。守阁老剑奴齐照野平日在此扫雪看炉。",
        exits: { n: "雪山练功堂", e: "雪山客舍" },
        residentNpcName: "齐照野",
      },
      雪山客舍: {
        x: 1, y: 0,
        desc: "贴着山门东侧砌出的四间避风石舍，炕底连着地龙火道，被褥带着松针晒过的干爽气。",
        exits: { w: "山门" },
        buildingId: "inn_xueshan",
        residentNpcName: "石墩儿",
      },
      雪山练功堂: {
        x: 0, y: -1,
        desc: "门派日常练功之地，兵器架、桩靶一应俱全。",
        exits: { s: "山门", w: "门派商坊", n: "内堂" },
        buildingId: "wuguan_xueshan",
        residentNpcName: "陆寒枝",
      },
      门派商坊: {
        x: -1, y: -1,
        desc: "倚着背风暖壁搭出的石木矮轩，木架上整整齐齐码着风干雪莲、寒铁长剑与素陶药瓶，炭盆里终年埋着未熄的松木灰。",
        exits: { e: "雪山练功堂" },
        buildingId: "sectshop_xueshan",
        residentNpcName: "沈既白",
      },
      内堂: {
        x: 0, y: -2,
        desc: "何雨谢病中场景、掌门相关叙事发生地，陈设温馨但透着一丝忧虑。",
        exits: { s: "雪山练功堂", w: "呼延雪居所", n: "弟子别院", e: "后山温泉" },
        residentNpcName: "何雨谢",
        buildingId: "sectentry_xueshan",
      },
      后山温泉: {
        x: 1, y: -2,
        desc: `内堂东侧一道石阶下去，是雪山派后山的一眼天然温泉。三面雪壁围着，一面朝东开着口，望得见云海。
水是热的，常年冒着白汽，汽一升到雪线就凝成霜，落回水面。岸边几块青石被踩得溜光，石缝里长着不怕冷的地衣。
门派弟子偶尔来泡一泡，但这地方太静了，静得人不太敢待久——水面上一点声都没有，连自己的呼吸都听得见。
近来常有个白衣女子在此，不知是哪一辈的师姐，也没人说得清她是几时来的。`,
        exits: { w: "内堂", e: "雪瑶寒榻室" },
        residentNpcName: "玄女",
        buildingId: "hospital_xueshan_wenquan",
      },
      雪瑶寒榻室: {
        x: 2, y: -2,
        desc: "穿过后山温泉东壁那道终年挂满冰棱的窄石隙，水声骤然远去，眼前豁然是一间半天然的幽蓝冰晶石室。石室正中横陈一张整块昆仑雪瑶玉雕就的宽榻，玉质澄澈如凝脂冻雪，三尺之内白霜自结，榻底石缝却隐隐透出一缕地脉微温。四壁垂挂素白冰蚕纱帐，檐隙漏下一线雪峰天光，照得整张玉床纤尘不染。",
        innerDesc: "穿过后山温泉东壁挂满冰棱的窄石隙，水声尽敛，幽蓝冰晶石室静得连唇舌啾啧与花液滴落玉面的微响都无处遁形。正中宽五尺的昆仑雪瑶床泛着沁凉润泽的乳白幽光，素白冰蚕软绡自穹顶垂落。此玉外寒澈骨而内蕴微温，一旦与倾心之人在榻上褪尽寸缕赤裸交缠，彻骨冰玉烫得蜜穴愈发滚烫绞紧，再清冷骄傲的女侠也会在这冰火夹击的蚀骨快感里彻底崩坏沉沦。",
        exits: { w: "后山温泉" },
        buildingId: "xueyao_bed_xueshan",
        unlockCondition: { type: "any", of: [
          { type: "flag", flag: "雪山派弟子" },
          { type: "questCompleted", questId: "xueshan_xueyao_jiuhan" },
          { type: "rep", faction: "雪山派", min: 40 },
          { type: "item", itemName: "雪瑶温玉引" },
        ] },
      },
      寒玉旧剑阁: {
        x: 0, y: -4,
        desc: "凿在内堂后崖深处的暗石密阁，寒气砭骨，寒玉石案上封存着三十年前呼延大侠的断剑残锋、与老土司及青霞子论剑的旧谱，以及半封未寄出的绝笔书信。",
        exits: { s: "弟子别院" },
        buildingId: "library_xueshan",
        unlockCondition: { type: "flag", flag: "xueshan_sword_pavilion_unlocked" },
      },
      弟子别院: {
        x: 0, y: -3,
        desc: `　　内堂后一处独立小院，青砖围墙围出四方一块天，一道月洞门开在南边。门楣上挂着雪山派的令牌锁，正式弟子才开得。
　　院当中一株老梅，冬日开满白花，落在木桩上像积了层薄雪。墙根堆着几根练功木桩，桩身全是刀劈剑削的旧痕，深的地方能塞进两根手指。老梅树下一圈花坛，格桑花和雪莲幼苗混着种，长势各半。
　　正房三间，东厢是卧房，西厢是书房。`,
        exits: { s: "内堂", e: "东厢卧房", w: "西厢书房", n: "寒玉旧剑阁" },
        residentNpcName: "穆怀青",
        unlockCondition: { type: "item", itemName: "雪山派令牌钥匙" },
      },
      东厢卧房: {
        x: 1, y: -3,
        desc: `　　一张硬板床，棉被叠成方方正正一块豆腐——雪山派的规矩，起床不叠被要罚站桩。床头一只小木箱，放私物刚好。
　　墙上挂着一件备用弟子服，浆洗得发白。窗纸破了个小口，风从那儿钻进来，冬天格外精神。`,
        exits: { w: "弟子别院" },
        buildingId: "chest_bieyuan",
        unlockCondition: { type: "item", itemName: "雪山派令牌钥匙" },
      },
      西厢书房: {
        x: -1, y: -3,
        desc: `　　一张旧书案，笔墨齐备，砚台里的墨干成了一块。架上几本心法杂书，翻开全是前人批注，字迹一层压一层。
　　窗下另有一张琴桌，桌上一张七弦琴，弦断了三根，剩下四根还绷着。没人修，也没人说要修。屋角一方小灶，灶膛松柴常年不熄——何雨谢偶尔在此给弟子炖雪鸡汤。`,
        exits: { e: "弟子别院" },
        buildingId: "kitchen_bieyuan",
        residentNpcName: "关晚棠",
        unlockCondition: { type: "item", itemName: "雪山派令牌钥匙" },
      },
      呼延雪居所: {
        x: -1, y: -2,
        desc: "呼延雪的居所，简朴清净，一如她本人的性子。",
        exits: { e: "内堂" },
        residentNpcName: "呼延雪",
      },
    },
  }
} };
