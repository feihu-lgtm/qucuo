// 喇嘛庙六位常驻，档案照全势力合稿「喇嘛庙·三、人物档案」。住持与药堂师父沿用旧名（其他任务按名找人），法号写进 brief。
export default { residentGroup: {
喇嘛庙: [
    {
      name: "喇嘛庙住持", id: "resident_lama_abbot",
      brief: "喇嘛庙住持嘉措，三十年前旧事的见证僧人",
      personality: "慈悲软弱、背负重创、极度厌战；不是伪君子，而是被三十年前那场血战吓碎了胆气的普通僧人，背负的是恐惧和愧疚而非罪责。口吻：「施主，雪化了底下不是青草，是烂泥和白骨。」",
      levelCap: 4,
      gender: "男", title: "嘉措住持", archetype: "gentle", archetypeLabel: "慈悲",
      faction: "喇嘛庙", homeDistrict: "喇嘛庙", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "喇嘛庙住持嘉措，三十年前那场血战的见证僧人。慈悲软弱、极度厌战，不是伪君子，是被当年的事吓碎了胆气的普通人。背负的是恐惧与愧疚而非罪责，这些年只在经声里求一个心安。", fullBio: "喇嘛庙住持嘉措，三十年前那场血战的见证僧人。慈悲软弱、极度厌战，不是伪君子，是被当年的事吓碎了胆气的普通人。背负的是恐惧与愧疚而非罪责，这些年只在经声里求一个心安。",
      likes: "清净的佛堂、虔诚的磕长头、不再提起的旧事", hobby: "诵经、扫院子、照看庙里的酥油灯", tradeStyle: "庙里不收钱财，随心供养",
      kungfu: { school: "喇嘛庙佛法", moves: [ { "name": "如来神掌", "effect": "护法功夫，一掌拍出金刚怒目。" }, { "name": "混元一炁", "effect": "佛门内劲护体，任打不伤，来力反弹。" }, { "name": "佛门狮吼", "effect": "一声梵喝震人心魄，锁住对方气息。" }, { "name": "入定观心", "effect": "垂眉入定，真气自复。" } ] },
      stealables: { equipment: [{ "name": "紫檀降魔禅杖", "quality": "紫", "desc": "喇嘛庙住持随身的家当", "slot": "equipment" },{ "name": "百衲暗红旧袈裟", "quality": "紫", "desc": "喇嘛庙住持随身的家当", "slot": "equipment" }], sundries: [{ "name": "西厢禅房铜钥匙", "desc": "喇嘛庙住持随身带着的", "slot": "bag" }] },

      carry: [
        { name: "紫檀降魔禅杖", category: "weapon", quality: "紫" },
        { name: "百衲暗红旧袈裟", category: "armor", quality: "紫" },
        { name: "百八老蜜蜡念珠", category: "accessory", quality: "紫" },
        { name: "西厢禅房铜钥匙", category: "misc", quality: "白" },
        { name: "安魂香", category: "misc", quality: "蓝" },
        { name: "藏经阁线香", category: "misc", quality: "蓝" },
        { name: "七十味珍珠丸", category: "misc", quality: "紫" },
        { name: "酥油茶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "达摩药堂师父", id: "resident_yaotang_shifu",
      brief: "达摩药堂坐堂医师根敦，兼通藏医与针石",
      personality: "嘴硬心软、不问政事、极重医德；对土司管家的银子嗤之以鼻，对穷牧民与重伤浪客一视同仁，谁在药堂动武就拿药杵往外轰。口吻：「坐下伸手，少拿大道理耽误我熬药！」",
      levelCap: 4,
      gender: "男", title: "根敦医师", archetype: "chivalrous", archetypeLabel: "医德",
      faction: "喇嘛庙", homeDistrict: "喇嘛庙", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "达摩药堂坐堂医师根敦，兼通藏医与针石。嘴硬心软、不问政事、极重医德。对土司管家的银子嗤之以鼻，对穷牧民与重伤浪客一视同仁，谁在药堂动武就拿药杵往外轰。", fullBio: "达摩药堂坐堂医师根敦，兼通藏医与针石。嘴硬心软、不问政事、极重医德。对土司管家的银子嗤之以鼻，对穷牧民与重伤浪客一视同仁，谁在药堂动武就拿药杵往外轰。",
      likes: "珍本医书、听话的病人、清净的药堂", hobby: "研药、针灸练手、整理医案", tradeStyle: "药金看人家境，富人一个子儿不少收",
      kungfu: { school: "藏医药医", moves: [ { "name": "神门刺穴", "effect": "医家反用其术，专挑对手气门空虚时一指点在死穴。" }, { "name": "借力打力", "effect": "诊脉的巧劲，隔着来势便知虚实，卸力再反打。" }, { "name": "分筋错骨", "effect": "点住经脉错开筋骨，教对方续不上真气。" }, { "name": "导引归元", "effect": "以导引之法行气归元。" } ] },
      stealables: { equipment: [{ "name": "沉铁药杵", "quality": "蓝", "desc": "达摩药堂师父随身的家当", "slot": "equipment" },{ "name": "药渍麻布僧袍", "quality": "绿", "desc": "达摩药堂师父随身的家当", "slot": "equipment" }], sundries: [{ "name": "雪山当归丸", "desc": "达摩药堂师父随身带着的", "slot": "bag" }] },

      carry: [
        { name: "沉铁药杵", category: "weapon", quality: "蓝" },
        { name: "药渍麻布僧袍", category: "armor", quality: "绿" },
        { name: "藏银银针囊", category: "accessory", quality: "蓝" },
        { name: "雪莲清毒丸", category: "misc", quality: "蓝" },
        { name: "达摩驱寒膏", category: "misc", quality: "绿" },
        { name: "雪山当归丸", category: "misc", quality: "蓝" },
        { name: "天麻提气散", category: "misc", quality: "绿" },
        { name: "达摩清心丸", category: "misc", quality: "蓝" },
        { name: "虫草炖雪鸡汤", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "洛桑", id: "resident_luosang",
      brief: "喇嘛庙行脚僧，常背竹篓云游传话",
      personality: "机敏通透、耳目灵通、大智若愚；看似爱凑热闹的跑腿和尚，实则是喇嘛庙伸向乡外的眼睛。口吻：「施主脚程好快！你说这世上的巧事，怎么全凑一块儿了？」",
      levelCap: 3,
      gender: "男", title: "行脚耳目", archetype: "eccentric", archetypeLabel: "通透",
      faction: "喇嘛庙", homeDistrict: "喇嘛庙", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "喇嘛庙行脚僧，常背竹篓云游传话。机敏通透、耳目灵通、大智若愚。看似爱凑热闹的跑腿和尚，实则是喇嘛庙伸向乡外的眼睛，各处的动静经他的脚板子汇到庙里去。", fullBio: "喇嘛庙行脚僧，常背竹篓云游传话。机敏通透、耳目灵通、大智若愚。看似爱凑热闹的跑腿和尚，实则是喇嘛庙伸向乡外的眼睛，各处的动静经他的脚板子汇到庙里去。",
      likes: "路上的见闻、热乎的酥油茶、投缘的脚夫", hobby: "赶路、传话、跟路上的人攀谈", tradeStyle: "传话不收钱，管一顿热饭就行",
      kungfu: { school: "喇嘛庙佛法", moves: [{ "name": "行脚飞杖", "effect": "行脚多年，杖随身走，轻快灵活" }, { "name": "竹篓格挡", "effect": "背上竹篓一横，挡下突如其来的家伙" }] },
      stealables: { equipment: [{ "name": "九节青竹行脚杖", "quality": "绿", "desc": "洛桑随身的家当", "slot": "equipment" },{ "name": "补丁百纳行脚袍", "quality": "绿", "desc": "洛桑随身的家当", "slot": "equipment" }], sundries: [{ "name": "藏青稞健脾散", "desc": "洛桑随身带着的", "slot": "bag" }] },

      carry: [
        { name: "九节青竹行脚杖", category: "weapon", quality: "绿" },
        { name: "补丁百纳行脚袍", category: "armor", quality: "绿" },
        { name: "风铃铜转经筒", category: "accessory", quality: "绿" },
        { name: "藏青稞健脾散", category: "misc", quality: "白" },
        { name: "高原酥油膏", category: "misc", quality: "白" },
        { name: "酥油茶", category: "misc", quality: "白" },
        { name: "藏经阁线香", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "丹巴", id: "resident_danba",
      brief: "喇嘛庙典座僧，管素斋灶房却暗炖肉汤",
      personality: "贪嘴护食、市井油滑、实则古道热肠；嘴上天天哭穷算菜钱，暗地里拿地窖炖的肉汤救过十几个冬夜快饿死的穷孩子。口吻：「那是老僧拿豆皮和松菌熬的素高汤！」",
      levelCap: 3,
      gender: "男", title: "典座馋僧", archetype: "opportunist", archetypeLabel: "油滑",
      faction: "喇嘛庙", homeDistrict: "喇嘛庙", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "喇嘛庙典座僧，管素斋灶房却暗炖肉汤。贪嘴护食、市井油滑、实则古道热肠。嘴上天天哭穷算菜钱，暗地里拿地窖炖的肉汤救过十几个冬夜快饿死的孩子。", fullBio: "喇嘛庙典座僧，管素斋灶房却暗炖肉汤。贪嘴护食、市井油滑、实则古道热肠。嘴上天天哭穷算菜钱，暗地里拿地窖炖的肉汤救过十几个冬夜快饿死的孩子。",
      likes: "灶上的肉汤、嘴甜的娃娃、秋收的好粮", hobby: "炖肉、哭穷、给饿肚子的孩子塞糌粑", tradeStyle: "菜钱算得精细，面子上的账从不含糊",
      kungfu: { school: "喇嘛庙佛法", moves: [{ "name": "铁勺翻飞", "effect": "掌勺的手劲，铁勺翻飞如使短棍" }, { "name": "滚汤退敌", "effect": "一锅热汤在手，谁敢近前" }] },
      stealables: { equipment: [{ "name": "厚背切菜禅刀", "quality": "绿", "desc": "丹巴随身的家当", "slot": "equipment" },{ "name": "油腻粗布围裙僧衣", "quality": "白", "desc": "丹巴随身的家当", "slot": "equipment" }], sundries: [{ "name": "酥油茶", "desc": "丹巴随身带着的", "slot": "bag" }] },

      carry: [
        { name: "厚背切菜禅刀", category: "weapon", quality: "绿" },
        { name: "油腻粗布围裙僧衣", category: "armor", quality: "白" },
        { name: "黄铜灶王护身坠", category: "accessory", quality: "绿" },
        { name: "秘制雪山羊汤锅", category: "misc", quality: "蓝" },
        { name: "酥油茶", category: "misc", quality: "白" },
        { name: "藏青稞健脾散", category: "misc", quality: "白" },
        { name: "虫草炖雪鸡汤", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "次仁", id: "resident_ciren",
      brief: "藏经阁小沙弥，过目不忘，通藏汉双文",
      personality: "敏锐好学、胆小却执拗；不敢直面大人物，对字纸上的破绽近乎偏执地敏感，是第一个发现土司府田契印泥与前任经师手札对不上的人",
      levelCap: 2,
      gender: "男", title: "过目小沙弥", archetype: "gentle", archetypeLabel: "敏学",
      faction: "喇嘛庙", homeDistrict: "喇嘛庙", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "藏经阁小沙弥，过目不忘，通藏汉双文。敏锐好学、胆小却执拗，不敢直面大人物，对字纸上的破绽近乎偏执地敏感。他是第一个发现土司府田契印泥与前任经师手札对不上的人。", fullBio: "藏经阁小沙弥，过目不忘，通藏汉双文。敏锐好学、胆小却执拗，不敢直面大人物，对字纸上的破绽近乎偏执地敏感。他是第一个发现土司府田契印泥与前任经师手札对不上的人。",
      likes: "干净的经卷、新墨、安静的藏经阁", hobby: "抄经、比对字迹、晒经卷", tradeStyle: "替人抄写的润笔，按页收钱从不抬价",
      kungfu: { school: "喇嘛庙佛法", moves: [{ "name": "戒尺护头", "effect": "小沙弥只会护着头躲" }, { "name": "书架后闪避", "effect": "藏经阁的地形他闭着眼都熟" }] },
      stealables: { equipment: [{ "name": "紫竹镇纸戒尺", "quality": "白", "desc": "次仁随身的家当", "slot": "equipment" },{ "name": "墨渍青灰沙弥袍", "quality": "白", "desc": "次仁随身的家当", "slot": "equipment" }], sundries: [{ "name": "藏经阁线香", "desc": "次仁随身带着的", "slot": "bag" }] },

      carry: [
        { name: "紫竹镇纸戒尺", category: "weapon", quality: "白" },
        { name: "墨渍青灰沙弥袍", category: "armor", quality: "白" },
        { name: "裂纹水晶老花镜", category: "accessory", quality: "绿" },
        { name: "藏经阁线香", category: "misc", quality: "蓝" },
        { name: "酥油茶", category: "misc", quality: "白" },
        { name: "藏青稞健脾散", category: "misc", quality: "白" },
        { name: "高原酥油膏", category: "misc", quality: "白" },
      ],
    },
    // SMITHY-2 十八名匠：伏魔铜铁作
    {
      "name": "铜匠·强巴",
      "id": "resident_tongjiang_qiangba",
      "levelCap": 3,
      "gender": "男",
      "title": "伏魔铜铁作铜匠",
      "archetype": "gentle",
      "archetypeLabel": "温和缓言",
      "faction": "伏魔铜铁作",
      "homeDistrict": "喇嘛庙",
      "homeResident": true,
      "innerRoom": "伏魔铜铁作",
      "lifeHistory": "在喇嘛庙山门外打铜铁法器，降魔杵、铁念珠、转经筒护腕都出自他手。",
      "fullBio": "在喇嘛庙山门外打铜铁法器，降魔杵、铁念珠、转经筒护腕都出自他手。铺里的独门手艺是法器开光铭文、修补禅杖。",
      "likes": "酥油灯、清净的炉火",
      "hobby": "边打铜边念经",
      "tradeStyle": "布施随缘，法器按料",
      "kungfu": {
        "school": "伏魔杵法",
        "moves": [
          {
            "name": "降魔杵击",
            "slot": "攻击",
            "effect": "伏魔杵法一路的降魔杵击",
            "desc": "伏魔杵法一路的降魔杵击"
          },
          {
            "name": "念珠缠腕",
            "slot": "状态",
            "effect": "伏魔杵法一路的念珠缠腕",
            "desc": "伏魔杵法一路的念珠缠腕"
          },
          {
            "name": "铜镜避邪",
            "slot": "防御",
            "effect": "伏魔杵法一路的铜镜避邪",
            "desc": "伏魔杵法一路的铜镜避邪"
          },
          {
            "name": "酥油茶回气",
            "slot": "回气",
            "effect": "伏魔杵法一路的酥油茶回气",
            "desc": "伏魔杵法一路的酥油茶回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "转经筒护腕",
            "quality": "蓝",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "圣火熟铜",
            "desc": "随身带着的锻材",
            "slot": "bag"
          },
          {
            "name": "金疮药",
            "desc": "打铁烫伤时敷的药",
            "slot": "bag"
          }
        ]
      },
      "intimacy": {
        "threshold": 60
      },
      "brief": "伏魔铜铁作的铁匠，法器开光铭文、修补禅杖",
      "personality": "半僧半匠，性情温和，说话缓慢，信纸带着酥油与檀香，手艺沉稳",
      "carry": [
        {
          "name": "降魔铜杵",
          "category": "weapon",
          "quality": "蓝"
        },
        {
          "name": "转经筒护腕",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "避邪铜镜",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "圣火熟铜",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "伏魔刻纹片",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "金疮药",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "青稞饼",
          "category": "misc",
          "quality": "白"
        }
      ]
    },
],
} };
