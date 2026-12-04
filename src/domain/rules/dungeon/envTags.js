// 十宫环境机制（docs/_archive/设计_地宫内层地图.md §B「专属机制」的引擎化）
// 每个 handler 统一签名，全部由地宫 run 层按房间 envTag 驱动：
//   onEnter(room, runState)  —— 进入带该 envTag 的房间时
//   onAction(action, runState) —— 玩家在该宫内执行指令/战斗事件时
//   tick(runState)           —— 每回合/每步时钟
// 返回值统一 { log, effects }：log 为给叙事层的旁白（null=无事发生），
// effects 是结构化效果（statMod/check/damagePct/defeat/encounterRateBonus/
// trapDcBonus/teleport），由 run 层裁决落账，本文件纯函数无 IO、不改外部对象。
// 状态位都挂在 runState.envTags[tag] 上，由本文件自建自读。

const env = (rs, tag) => (rs.envTags ||= {})[tag] ||= {};

const ok = (log = null, effects = {}) => ({ log, effects });

export const ENV_TAG_HANDLERS = {
  // 白塔图书回廊·转经筒警报：战斗/检定失败敲响铜铃，下一房遇敌率抬高
  baitaPrayerWheel: {
    onEnter: (room, rs) => {
      const s = env(rs, "baita");
      if (!s.alarm) return ok();
      s.alarm = 0;
      return ok("暗线铜铃余音未绝，暗处护经武僧的脚步声近了。", { encounterRateBonus: 0.3 });
    },
    onAction: (action, rs) => {
      const s = env(rs, "baita");
      if (action.result !== "fail" && action.type !== "battleLost") return ok();
      s.alarm = (s.alarm || 0) + 1;
      return ok("你碰响了悬在暗线的铜铃，细微的铃音顺着廊柱传向深处。");
    },
    tick: () => ok(),
  },

  // 断鞍古驿·孢子浓度：每深入一房叠一层，感知随之下降；检查点清零
  huanjingSpore: {
    onEnter: (room, rs) => {
      const s = env(rs, "spore");
      if (room.isCheckpoint) { s.level = 0; return ok("冷风吹散了鼻腔里的甜腥，视野清明了些。"); }
      if (room.isAnchor) return ok();
      s.level = Math.min(5, (s.level || 0) + 1);
      return ok("空气中的孢子又浓了一分，眼前的草浪开始轻轻扭曲。", { statMod: { 感知: -s.level * 3 } });
    },
    onAction: () => ok(),
    tick: (rs) => {
      const s = env(rs, "spore");
      return s.level ? ok(null, { statMod: { 感知: -s.level * 3 } }) : ok();
    },
  },

  // 归墟青铜宫·滑翔翼巡逻：每走三步触发一次潜行检定，失败吃火器打击
  sanxingduiPatrol: {
    onEnter: () => ok(),
    onAction: () => ok(),
    tick: (rs) => {
      const s = env(rs, "patrol");
      s.steps = (s.steps || 0) + 1;
      if (s.steps % 3 !== 0) return ok();
      return ok("头顶通风井传来羽翼破风之声——滑翔翼掠过悬廊！", {
        check: { stat: "隐蔽", dc: 50, onFail: { damagePct: 0.15, note: "甩手铳弹丸擦着石壁炸开" } },
      });
    },
  },

  // 蜀王府地宫·磷火死士：每次受击，尸油磷粉扑面，命中续降
  shuwangPhosphor: {
    onEnter: () => ok(),
    onAction: (action, rs) => {
      const s = env(rs, "phosphor");
      if (action.type !== "hitTaken") return ok();
      s.stacks = Math.min(4, (s.stacks || 0) + 1);
      return ok("死士身上的磷粉被震得四散，呛得你睁不开眼。", { statMod: { 命中: -s.stacks * 5 } });
    },
    tick: (rs) => {
      const s = env(rs, "phosphor");
      return s.stacks ? ok(null, { statMod: { 命中: -s.stacks * 5 } }) : ok();
    },
  },


  // 雾隐五仙秘洞·毒素渗透：战斗中每回合体质检定，失败持续扣血
  wuxianVenom: {
    onEnter: (room, rs) => {
      if (room.inCombatZone || room.isBoss) env(rs, "venom").active = true;
      return ok();
    },
    onAction: () => ok(),
    tick: (rs) => {
      const s = env(rs, "venom");
      if (!s.active) return ok();
      s.turns = (s.turns || 0) + 1;
      return ok("五彩瘴气顺着伤口往血脉里渗，指尖泛起青紫。", {
        check: { stat: "体质", dc: 40, onFail: { damagePct: 0.05, note: "毒瘴渗入经脉" } },
      });
    },
  },

  // 沉沙古坞·立体索降：走 u/d 出口需身法或力量检定，失败跌半血落到底层
  yajiangRope: {
    onEnter: () => ok(),
    onAction: (action, rs) => {
      if (action.type !== "move" || !["u", "d"].includes(action.dir)) return ok();
      const s = env(rs, "rope");
      s.pending = true;
      return ok(null, {
        check: {
          stat: ["身法", "力量"], dc: 45,
          onFail: { damagePct: 0.5, teleport: "bottom", note: "藤蔓脱手，你顺着崖壁滚落谷底" },
        },
      });
    },
    tick: () => ok(),
  },

  // 天龙营摩呼罗迦蛇窟·试炼戒律：每宫按 seed 封一类指令，违者机括反震扣当前 50% 血
  tianlongSeal: {
    onEnter: (room, rs) => {
      const s = env(rs, "seal");
      if (s.cmd) return ok();
      const pool = ["攻击", "偷窃", "施药", "切磋", "探查", "潜行"];
      let h = 0;
      for (const ch of `${rs.seed || ""}|${room.envTag}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      s.cmd = pool[h % pool.length];
      return ok(`石壁戒律铁牌翻出——此窟禁行「${s.cmd}」。`);
    },
    onAction: (action, rs) => {
      const s = env(rs, "seal");
      if (!s.cmd || action.cmd !== s.cmd) return ok();
      return ok("违背窟中铁律，暗壁机括反震伤身！", { damagePct: 0.5 });
    },
    tick: () => ok(),
  },

  // 鱼定土司内府禁库·更锣警戒：失败或战败惊动巡更铜锣，下一房遇敌率抬高；检查点清零
  tusiWatch: {
    onEnter: (room, rs) => {
      const s = env(rs, "tusiWatch");
      if (room.isCheckpoint) {
        s.alert = 0;
        return ok("暗廊铜锣暂歇，此间角落一时无人巡过。");
      }
      if (!s.alert) return ok();
      s.alert = Math.max(0, s.alert - 1);
      return ok("内院更锣余声未歇，巡捕营护院的脚步逼近了。", { encounterRateBonus: 0.3 });
    },
    onAction: (action, rs) => {
      const s = env(rs, "tusiWatch");
      if (action.result !== "fail" && action.type !== "battleLost") return ok();
      s.alert = Math.min(3, (s.alert || 0) + 1);
      return ok("惊动了廊下巡更铜锣，暗处火把晃动起来。");
    },
    tick: () => ok(),
  },

  // ── 四新宫环境槽（#752 U1）：只写 onEnter——main 只有 onEnter 有调用点（mapRun.js），
  // 档位递增一律由路由显式调 actionRouter.js 的 adjustEnvMeter(+1)，
  // 清零靠补给存点歇脚（checkpoint 歇脚路由）或 resetAlarm 货品，handler 不自增。 ──

  // 蜀王府新宫·宫灯警戒（lantern.level 0–4）：≥3 遇敌先手率上升
  shuwangLantern: {
    onEnter: (room, rs) => {
      const level = rs.envTags?.lantern?.level || 0;
      if (level < 3) return ok();
      return ok(`〔宫灯警戒 ${level}/4〕廊下灯影晃动，暗处的眼睛已盯上你。`, { firstStrikeBonus: 0.3 });
    },
  },

  // 唐门千机楼·机括蓄压（pressure.level 0–5）：≥4 陷阱 DC +1
  tangPressure: {
    onEnter: (room, rs) => {
      const level = rs.envTags?.pressure?.level || 0;
      if (level < 4) return ok();
      return ok(`〔机括蓄压 ${level}/5〕墙内齿轮咬合声越来越急，机关愈发灵敏。`, { trapDcBonus: 1 });
    },
  },

  // 伽罗香玉矿宫·伽罗迷香（incense.level 0–5）：≥4 检定受扰
  jialuoIncense: {
    onEnter: (room, rs) => {
      const level = rs.envTags?.incense?.level || 0;
      if (level < 4) return ok();
      return ok(`〔伽罗迷香 ${level}/5〕甜腻香气熏得你指尖发麻，心神难以凝聚。`, { checkDcBonus: 1 });
    },
  },

  // 村口大集·集市热闹度（buzz.level 0–5）：进首领房时 ≥3 回一行系统状态，不写正文
  marketBuzz: {
    onEnter: (room, rs) => {
      if (!room.isBoss) return ok();
      const level = rs.envTags?.buzz?.level || 0;
      if (level < 3) return ok();
      return ok(`〔集市热闹度 ${level}/5〕`);
    },
  },


};
