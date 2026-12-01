export default { district: {
鱼定村: {
    anchor: "村口",
    rooms: {
      村口: {
        x: 0, y: 0,
        desc: "村口立着一块褪色的界石，写着'曲措乡'三个字。熊曲、鹰曲、狼曲三条溪流在此交汇，水声潺潺。",
        // 村口本该连6个房间，东南西北四个方向装不下，把村长府/猎户小屋
        // 分流到新增的过渡房间"村口·广场"（见下方），村口只保留文档
        // 原文明确写的4条锚点直连。
        exits: { e: "歇马居", s: "鱼定商号", n: "老孙饭馆", w: "杂货铺摊位" },
        buildingId: "pigeon_coop_yiding", // 鸽子笼就挂在村口本身，进村口就能看到、不用另走
      },
      "村口·广场": {
        x: -1, y: 1,
        desc: "鱼定商号旁一小片开阔地，村里闲人爱在此坐坐，也是通往村长府和猎户小屋的必经之地。",
        exits: { s: "猎户小屋", w: "村长府", e: "鱼定商号", n: "溪边小屋" },
      },
      溪边小屋: {
        x: -1, y: -1,
        desc: `　　熊曲溪从屋后绕过去，日夜不停。石砌的单层小屋蹲在溪边，青灰瓦，瓦缝里长着狗尾草，风一过就整片地摇。
　　门前一块巴掌大的菜畦，篱笆上爬满野蔷薇，春夏能开满一面墙。篱笆当中钉着块木牌，字歪歪扭扭：「乞丐与老7滚勿入」。牌子是你自己钉的，钉完第二天就发现少了两棵葱。
　　屋檐下挂一只竹编鸽笼，两只灰鸽咕咕地叫，脚环上刻着编号。推门往里，是起居室；穿过去是灶房；绕到屋侧，便是菜园子。`,
        exits: { s: "村口·广场", n: "起居室", w: "菜园子" },
        buildingId: "pigeon_coop_xibian",
        unlockCondition: { type: "item", itemName: "溪边小屋钥匙" },
      },
      起居室: {
        x: -1, y: -2,
        desc: `　　靠墙一张木板床，铺着藏青粗布被褥，叠得还算齐整。床底塞着一只铁皮包角的旧木箱，拖出来时木头在地上刮出一道声音。
　　枕头下压着一只干花荷包，不知是谁留下的。床头钉着一枚铁钉，可以挂东西。墙角一只水缸，缸沿搁着木瓢，水面浮着一层细尘。`,
        exits: { s: "溪边小屋", w: "灶房" },
        buildingId: "chest_xibian",
        unlockCondition: { type: "item", itemName: "溪边小屋钥匙" },
      },
      灶房: {
        x: -2, y: -2,
        desc: `　　灶台占了半间屋，铁锅铜壶擦得发亮，灶膛里还埋着昨夜的余烬，扒开能见一点红。旁边一只小碗柜，碗筷两人份——买屋时就是两人份。
　　窗台上晒着一把干辣椒，红得发黑。灶台后头一个半地下的石窖入口，阴凉潮湿，坛沿长着青苔，那是酒窖。`,
        exits: { e: "起居室" },
        buildingId: "kitchen_xibian",
        unlockCondition: { type: "item", itemName: "溪边小屋钥匙" },
      },
      菜园子: {
        x: -2, y: -1,
        desc: `　　屋侧一小块空地，葱蒜种得歪歪斜斜，几株蜀葵倒是长得比人高。土是溪边的沙土，松，好挖。
　　篱笆边那丛野蔷薇没人管，自己爬了一墙。蹲下来能听见溪水声，比屋里更清楚。`,
        exits: { e: "溪边小屋" },
        unlockCondition: { type: "item", itemName: "溪边小屋钥匙" },
      },
      歇马居: {
        x: 1, y: 0,
        desc: "村里的客栈，往来行商、走镖的、赶考的都在此落脚。",
        exits: { w: "村口", e: "马车行", n: "护镖站", s: "大娘家" },
        buildingId: "inn_yiding",
      },
      鱼定商号: {
        x: 0, y: 1,
        desc: "村里唯一的正经商号，日常货品都能在此置办。",
        exits: { n: "村口", s: "赌坊", w: "村口·广场" },
        buildingId: "shop_yiding",
        residentNpcName: "周铭章",
      },
      老孙饭馆: {
        x: 0, y: -1,
        desc: "村里的饭馆，几张油亮的木桌，灶上永远飘着糌粑和酥油茶的味道。",
        exits: { s: "村口", n: "才旦家" },
        buildingId: "restaurant_yiding",
      },
      杂货铺摊位: {
        x: -1, y: 0,
        desc: "杂货商人常年在此摆摊，日用杂物、草药糌粑都有，是村里最热闹的角落。",
        exits: { e: "村口", w: "西头药铺" },
        buildingId: "grocery_yiding",
        // residentNpcName：这个房间常驻的固定NPC名字（对应 presets/qucuo.js
        // 里 room.npcs 数组中那个初始具名NPC）。有了这个字段，渲染层才能
        // 真正按"当前站在哪个内层房间"过滤 room.npcs 展示哪些人，而不是
        // 不管站在鱼定村哪个角落，都把整个据点的NPC列表铺一遍——这是这次
        // 补的关键缺口，之前只在文档/desc文字里写了"某某常驻此处"，没有
        // 变成代码能读的结构化数据。
        residentNpcName: "杂货商人",
      },
      才旦家: {
        privateHome: true,
        x: 0, y: -2,
        desc: "才旦家的小院，屋里堆着几本泛黄的旧账册，是这家人平日不太愿意提起的地方。",
        exits: { s: "老孙饭馆" },
      },
      村长府: {
        privateHome: true,
        x: -2, y: 1,
        desc: "老村长泽仁的宅院，堂屋冷清，墙角一口常年空置的大青稞缸，墙上还挂着老土司当年赏的旧物没舍得挪动。",
        residentNpcName: "泽仁",
        exits: { e: "村口·广场", w: "界石旧窖", s: "晒谷演武场" },
      },
      护镖站: {
        x: 1, y: -1,
        desc: "接押送任务的地方，墙上挂着几副磨得发亮的镖旗。",
        exits: { s: "歇马居" },
        buildingId: "escort_yiding",
      },
      马车行: {
        x: 2, y: 0,
        desc: "备着脚力和驾车人，花银两可直接抵达已探索的其他据点。",
        exits: { w: "歇马居", n: "铁匠铺", s: "大集彩旗牌坊" },
        buildingId: "transport_yiding",
      },
      赌坊: {
        x: 0, y: 2,
        desc: "村里的赌坊，进出的人大多面色复杂。",
        exits: { n: "鱼定商号" },
        buildingId: "gambling_yiding",
      },
      西头药铺: {
        x: -2, y: 0,
        desc: "管家小舅子开的药材铺子，药柜锁得比别家都严实。",
        exits: { e: "杂货铺摊位" },
        buildingId: "med_xitou",
      },
      猎户小屋: {
        privateHome: true,
        x: -1, y: 2,
        desc: "靠近熊山方向的一间木屋，屋外挂着风干的兽皮和陷阱工具，老猎户常年住在此处。",
        exits: { n: "村口·广场", w: "晒谷演武场" },
        residentNpcName: "老猎户",
      },
      大娘家: {
        privateHome: true,
        x: 1, y: 1,
        desc: "鱼定大娘的家，屋前常年支着一口熬糌粑的大锅，是全村消息最灵通的地方之一。",
        exits: { n: "歇马居" },
        residentNpcName: "鱼定大娘",
      },
      晒谷演武场: {
        x: -2, y: 2,
        desc: "村长院后侧一片压得死实的夯土晒谷场，秋收晒青稞，平日里老猎户和护镖老卒就在这儿指点村中后生练些护身实招。",
        exits: { n: "村长府", e: "猎户小屋" },
        buildingId: "wuguan_shaiguchang",
      },
      界石旧窖: {
        x: -3, y: 1,
        desc: "挪开村长府西墙角那口常年空置的大青稞缸，底下是一道潮冷的石阶，暗窖油灯下并排封存着三十年前的鱼鳞真账、老界石原拓，以及全村偷偷攒下的救急粮药。",
        exits: { e: "村长府" },
        unlockCondition: { type: "anyFlag", flags: ["flag_yuding_deed_clue", "quest_village2_s3_a", "quest_village2_s3_b"] },
      },
      铁匠铺: {
        x: 2, y: -1,
        desc: "村东头一间冒着黑烟的铁匠铺，炉火昼夜不熄，叮当的打铁声隔着半条街都听得见。老铁匠祖上三代打铁，也接客人拿料定制的活计。",
        exits: { s: "马车行" },
        buildingId: "forge_yiding",
      },
      大集彩旗牌坊: {
        x: 2, y: 1,
        desc: "村口大道旁新扎的彩旗牌坊，红绸绣球迎风招展——逢集的日子，十里八乡的担子都往这儿汇。牌坊后就是熙熙攘攘的大集。",
        exits: { n: "马车行" },
        buildingId: "yuding_market_fair",
      },
    },
  }
} };
