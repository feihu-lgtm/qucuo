export default { residentGroup: {
顶峰: [
    {
      name: "白猿", id: "beast_white_ape", levelCap: 4,
      gender: "雄",
      title: "崖底守潭灵猿",
      archetype: "proud",
      archetypeLabel: "孤僻护主",
      faction: "雪山野兽",
      homeDistrict: "顶峰",
      homeResident: true,
      lifeHistory: "呼延大侠坠崖那夜，它就在暗河潭边看着，从此再没离开那片乱石滩。它把大侠散落的旧物一件件拖进石缝藏好，谁靠近石缝它就掷石示警。",
      likes: "雪猿灵桃、崖顶融雪后最先冒头的野果、被人轻声唤一句",
      hobby: "蹲在潭边一块块翻洗石子，把发亮的码成一排",
      tradeStyle: "不懂银钱，只认投喂；受了吃食会从石缝里叼一件小物回赠，硬抢则以石相击",
      kungfu: {
        school: "雪崖野性",
        moves: [
          { name: "猿臂攫石", desc: "白猿长臂一探，抓起崖石便砸，臂力惊人。" },
          { name: "腾挪闪跃", desc: "崖壁间腾挪闪跃，你的招式总扑个空，反被它一记回抓。" },
          { name: "崖巅掷石", desc: "从高处接连掷石，扰得你难以近身。" },
          { name: "崖巅晒月", desc: "蹲在崖巅望月理毛，气息自复。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "呼延雪的剑穗", quality: "白", desc: "它从石缝里拖出来时总挂在腕上的旧穗子", slot: "equipment" },
          { name: "冷水鱼骨坠", quality: "白", desc: "它在潭底捞鱼留下的骨头，自己串在藤上", slot: "equipment" },
        ],
        sundries: [
          { name: "冻不化的霜花", desc: "崖底潭边采的霜花，它捧在手里不化", slot: "bag" },
          { name: "温泉边的青石子", desc: "它最爱的一颗圆石，被摸得发亮", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      beast: true, unlearnable: true, cannotSpeak: true, affectionable: true,
      brief: "雪山崖底一头通体雪白的老猿",
      personality: "通人性却不能言语，据守呼延大侠殒命的崖底深潭，对来客戒备，投喂日久却会渐生亲近",
      fullBio: `白猿踞守雪山崖底（呼延大侠殒命的暗河潭畔），这是全乡地势最高、
最少人至的极境，唯有从绝顶跳崖（外功或内功≥85 方能生还）才能抵达。它通体
雪白、通灵性，却不能言语——你无法与它对话，只能以行动示意。它对闯入者极为
戒备，动辄以崖石掷人、长臂攫击；但若你不加害、屡屡投喂（赠食即可涨好感度），
日久它会渐渐亲近，甚至引你去看崖底那些无人知晓的旧物。它守着呼延大侠的死处
多年，仿佛也在替谁看着这片崖底——这一层留白，交给玩家自己去体味。`,
    },
  ]
} };
