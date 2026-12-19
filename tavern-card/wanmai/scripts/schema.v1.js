export function createSchema(z) {
  const 品阶 = z.enum(['白', '绿', '蓝', '紫', '橙', '红']);
  const 名号条 = z.object({ 称号: z.string(), 声望: z.number().int().min(0).max(1000) });
  const 文本 = z.string();
  const 百分 = z.number().min(0).max(100);
  const 物件条 = z.object({ 数量: z.number().int().min(0), 品阶: 品阶, 备注: 文本 });
  const 食材条 = z.object({ 数量: z.number().int().min(0), 品阶: 品阶, 新鲜度: 百分 });

  return z.object({
    世界: z.object({
      纪年: 文本,
      时辰: 文本,
      节气: 文本,
      地点: 文本,
    }),
    主角: z.object({
      基础信息: z.object({ 姓名: 文本, 性别: 文本, 年龄: z.number().int().min(0).max(150).nullable(), 出身: 文本 }),
      名号: z.object({ 侠名: 名号条, 厨名: 名号条, 商名: 名号条 }),
      气血: z.object({ 当前: z.number().min(0), 上限: z.number().min(1) }),
      内功: 百分,
      外功: 百分,
      经验: z.number().int().min(0),
      潜能: z.object({ 累计: z.number().int().min(0), 今日: z.number().int().min(0).max(15) }),
      七维: z.object({
        根骨: z.number().min(0).max(20), 悟性: z.number().min(0).max(20), 体魄: z.number().min(0).max(20),
        魅力: z.number().min(0).max(20), 智谋: z.number().min(0).max(20), 身法: z.number().min(0).max(20),
        气运: z.number().min(0).max(20),
      }),
      身上: z.object({
        伤势: 文本,
        状态: z.record(z.enum(['气乱', '麻穴', '淬毒', '昏厥点']), 文本),
      }),
      银两: z.number().min(0),
      信鸽: z.number().int().min(0),
    }),
    装备: z.record(z.string(), z.object({
      部位: z.enum(['兵刃', '护甲', '饰品']),
      品阶: 品阶,
      攻: z.number().min(0).nullable(),
      防: z.number().min(0).nullable(),
      效用: 文本,
      耐久: 百分,
      铭文: 文本,
      钟爱: z.boolean(),
      来历: 文本,
    })),
    行囊: z.object({
      武器装备: z.record(z.string(), 物件条),
      药品: z.record(z.string(), 物件条),
      食品: z.record(z.string(), 物件条),
      食材: z.record(z.string(), 食材条),
      任务道具: z.record(z.string(), 物件条),
      杂物: z.record(z.string(), 物件条),
    }),
    特质: z.object({
      上限: z.number().int().min(0).max(8),
      已佩: z.record(z.string(), z.object({
        分支: z.enum(['交涉舌辩', '武道杀伐', '灶艺食道', '商贸人情', '暗流诡道', '江湖历练', '同伴']),
        效用: 文本,
      })),
    }).refine(v => Object.keys(v.已佩).length <= v.上限, { message: '已佩特质超过上限' }),
    武学: z.object({
      十七功: z.object({
        内功: 百分, 眼功: 百分, 耳功: 百分, 硬功: 百分, 软功: 百分, 轻功: 百分,
        拳掌: 百分, 指爪: 百分, 腿法: 百分, 剑法: 百分, 刀法: 百分, 长柄: 百分, 短柄: 百分,
        暗器: 百分, 琴功: 百分, 毒术: 百分, 医书: 百分,
      }),
      功法: z.record(z.string(), z.object({
        门类: 文本,
        阶段: z.enum(['入门', '小成', '大成', '圆满', '登峰造极']),
        得自: 文本,
      })),
      临阵招式: z.record(z.string(), z.object({
        路数: z.enum(['攻击', '防御', '状态', '回气', '疗伤']),
        出自: 文本,
        上阵: z.boolean(),
      })),
      师承: 文本,
      见过的招: z.record(z.string(), 文本),
      战况: z.object({ 交手中: z.boolean(), 对手: 文本, 性质: z.enum(['无', '切磋', '生死']) }),
    }),
    任务: z.record(z.string(), z.object({
      委托人: 文本, 地点: 文本, 内容: 文本, 报酬: 文本,
      状态: z.enum(['进行中', '已放下', '已了', '已错过']),
    })),
    人物: z.record(z.string(), z.object({
      在场: z.boolean(),
      所在地: 文本,
      好感: 百分,
      信任: 百分,
      亲密: 百分,
      关系: 文本,
      称呼: 文本,
      攻略: z.enum(['陌生', '相识', '熟络', '心动', '告白', '相许']),
      随行: z.boolean(),
      心账: z.record(z.string(), z.object({
        类: z.enum(['恩', '怨', '欠', '诺', '见']),
        内容: 文本,
        时地: 文本,
        已了: z.boolean(),
      })),
    })),
    厨艺: z.object({
      厨阶: z.enum(['学徒', '帮厨', '掌勺', '主厨', '宗师']),
      锅具: z.record(z.string(), z.object({ 来历: 文本, 借来: z.boolean() })),
      菜库: z.record(z.string(), z.object({ 份数: z.number().int().min(0), 评价: 文本 })),
      驻灶: z.object({
        地点: 文本,
        开灶: 文本,
        在座: z.record(z.string(), z.object({ 身份: 文本, 心愿: 文本 })),
      }),
    }),
    产业: z.object({
      铺面: z.record(z.string(), z.object({
        所在: 文本, 行当: 文本, 掌柜: 文本, 伙计: 文本,
        声望: 百分, 日利: z.number(), 状态: 文本,
      })),
      总账: z.object({
        结算日: 文本,
        进账: z.number().min(0),
        开支: z.record(z.string(), z.number().min(0)),
        风声: z.record(z.string(), 文本),
      }),
    }),
    商队: z.object({
      队伍: z.record(z.string(), z.object({
        位置: 文本, 路线: 文本, 下一站: 文本,
        余程: z.number().min(0),
        牲口: z.object({ 数: z.number().int().min(0), 上限: z.number().int().min(0) }),
        脚力: 百分,
        护卫: z.number().int().min(0),
        货舱: z.record(z.string(), z.object({ 数量: z.number().min(0), 单位: 文本, 进价: z.number().min(0) })),
      })),
      行情: z.record(z.string(), z.record(z.string(), z.object({ 价: z.number().min(0), 时: 文本 }))),
    }),
    江湖: z.object({
      声誉: z.record(z.string(), z.number().min(-100).max(100)),
      人情: z.record(z.string(), z.object({
        方向: z.enum(['他欠我', '我欠他']), 对象: 文本, 缘由: 文本, 已还: z.boolean(),
      })),
      约定: z.record(z.string(), z.object({ 对象: 文本, 内容: 文本, 时地: 文本 })),
      事件: z.record(z.string(), z.object({ 经过: 文本, 知情者: 文本 })),
      传闻: z.record(z.string(), z.object({ 内容: 文本, 来源: 文本, 真假: z.enum(['未明', '属实', '不实']) })),
    }),
  });
}
