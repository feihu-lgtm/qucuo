// 墨团招募（docs/_archive/雅江_据点设计稿.md 熊猫谷任务线）：走失→喂笋→认可，认可后才能邀请入队。
// description/narration 只作提示词交 AI 演绎（narrativeBeat 叙事先行），不是成品正文。
// 墨团常驻熊猫谷；「走失」只是事实要点，不挪房间。每段真实条件：
// 地点（雅江·熊猫谷）+ 在场人物 + 真实物品（背包里的熊猫笋，喂笋分支落账扣一根）+ 真实选择。
export default { quest: {
  motuan_recruit: {
    id: "motuan_recruit",
    type: "QT_TALK",
    title: "墨团走失",
    giver: "护谷弟子",
    localOnly: true,
    description: "雅江熊猫谷的墨团前些日子溜出谷去，被护谷弟子领了回来，可它回来后不吃不认人。",
    stages: [
      {
        id: "heard",
        requireLocation: { district: "雅江", inner: "熊猫谷" },
        playerHint: "去雅江熊猫谷，护谷弟子像是在为谷里哪只熊猫发愁。",
        description: "事实要点：护谷弟子说起墨团前些日子溜出谷，一路晃到东城门码头吓散了一船商客，是他把它领回来的；回谷后墨团不吃东西、不认人，整日抱着一根竹子蹲在谷口。护谷弟子提了一句：后山竹林的嫩笋它最爱吃。墨团不说人话，只写叫声和动作。",
        completionFlag: "quest_motuan_heard",
      },
      {
        id: "fed",
        giver: null,
        requireLocation: { district: "雅江", inner: "熊猫谷" },
        deliver: { item: "熊猫笋", to: "墨团" },
        playerHint: "去后山竹林寻一根熊猫笋，带回熊猫谷亲手喂给墨团。",
        description: "事实要点：墨团抱着竹子蹲在谷口，回谷后一直不肯吃东西。本段只看玩家是否亲手把熊猫笋递给它。",
        completionFlag: "quest_motuan_fed",
        // 走分支按钮而不是送礼直通：giftNpc 对 choices 段不直通交付，喂笋只能经 narrateBeat 叙事先行，
        // AI 失败/空输出不推进、不扣笋。
        choices: [
          { flag: "quest_motuan_fed", label: "把熊猫笋递给它", resolve: "none",
            narration: "事实要点：玩家把一根熊猫笋递到墨团跟前。系统已裁定：墨团接过笋啃了起来，这是它回谷后第一次吃东西，但还没有认玩家。墨团不说人话，只写叫声和动作。" },
        ],
      },
      {
        id: "trusted",
        requireLocation: { district: "雅江", inner: "熊猫谷" },
        playerHint: "墨团肯吃你的笋了。留在熊猫谷，看它愿不愿意跟你走。",
        description: "事实要点：墨团啃完笋，抱着竹子望向玩家，谷里一头母熊猫在不远处看着。系统已裁定：本段只看玩家怎么待它。",
        completionFlag: "quest_motuan_trusted",
        choices: [
          { flag: "quest_motuan_trusted", label: "蹲下陪它啃笋", resolve: "none",
            narration: "事实要点：玩家蹲下陪墨团啃笋，不催不抱。系统已裁定：墨团蹭了蹭玩家衣角，母熊猫走过来闻了闻玩家，又转身回了竹林——它认了。护谷弟子说，墨团愿意的话可以跟你走。墨团不说人话，只写叫声和动作。" },
          { flag: "quest_motuan_forced", label: "强抱它走", resolve: "none",
            rejectHint: "  选「强抱它走」没过这一关：任务不推进，墨团仍不认你。" },
        ],
      },
    ],
  },
} };
