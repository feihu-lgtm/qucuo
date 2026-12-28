export function createSchema(z) {
  const 文本 = z.string();
  const 百分 = z.number().min(0).max(100);
  const 品阶 = z.enum(['白', '绿', '蓝', '紫', '橙', '红']);
  const 人物品阶 = z.enum(['檐下灰雀', '林间鸣鸠', '溪上白鹭', '草原苍鹰', '雪峰金雕', '九天鹏举']);
  const 武学阶段 = z.enum(['依样比划', '招熟势顺', '劲透梢节', '意到力随', '随手成招', '无招可寻']);
  const 资源 = z.object({ 当前: z.number().min(0), 上限: z.number().min(0) }).refine(r => r.当前 <= r.上限, { message: '当前值超过上限' });
  const 七维 = z.object({ 根骨: z.number().min(0).max(20), 悟性: z.number().min(0).max(20), 体魄: z.number().min(0).max(20), 魅力: z.number().min(0).max(20), 智谋: z.number().min(0).max(20), 身法: z.number().min(0).max(20), 气运: z.number().min(0).max(20) });
  const 十七功 = z.object({ 内功: 百分, 眼功: 百分, 耳功: 百分, 硬功: 百分, 软功: 百分, 轻功: 百分, 拳掌: 百分, 指爪: 百分, 腿法: 百分, 剑法: 百分, 刀法: 百分, 长柄: 百分, 短柄: 百分, 暗器: 百分, 琴功: 百分, 毒术: 百分, 医书: 百分 });
  const 境界 = z.object({ 品阶: 人物品阶, 等级: z.number().int().min(1).max(30), 经验: z.object({ 当前: z.number().min(0), 升级所需: z.number().min(1) }) });
  const 物件 = z.object({ 类别: z.enum(['兵刃', '护甲', '饰品', '坐骑', '药品', '食品', '食材', '任务道具', '杂物']), 品阶: 品阶, 数量: z.number().int().min(0), 效用: 文本, 说明: 文本, 新鲜度: 百分.nullable().optional() });
  const 装备件 = z.object({ 物件名: 文本, 品阶: 品阶, 攻: z.number().min(0).nullable(), 防: z.number().min(0).nullable(), 效用: 文本, 耐久: 百分, 铭文: 文本, 钟爱: z.boolean() });
  const 槽 = z.union([z.object({}).strict(), 装备件]);
  const 装备栏 = z.object({ 兵刃: 槽, 副手: 槽, 护体: 槽, 饰品一: 槽, 饰品二: 槽, 坐骑: 槽 });
  const 功法 = z.record(z.string(), z.object({ 门类: 文本, 阶段: 武学阶段, 得自: 文本 }));
  const 招式 = z.record(z.string(), z.object({ 路数: z.enum(['攻击', '防御', '状态', '回气', '疗伤']), 出自: 文本, 消耗内力: z.number().min(0), 效果: 文本, 上阵: z.boolean() }));
  const 特质 = z.record(z.string(), z.object({ 分支: z.enum(['交涉舌辩', '武道杀伐', '灶艺食道', '商贸人情', '暗流诡道', '江湖历练', '随从专属', '双人羁绊']), 效用: 文本 }));
  const 绝学 = z.record(z.string(), z.object({ 描述: 文本, 消耗内力: z.number().min(0), 消耗体力: z.number().min(0) }));
  const 意境 = z.record(z.string(), z.object({ 描述: 文本 }));
  const 身上 = z.object({ 伤势: 文本, 状态: (z.partialRecord ? z.partialRecord(z.enum(['气乱', '麻穴', '淬毒', '昏厥']), 文本) : z.record(z.enum(['气乱', '麻穴', '淬毒', '昏厥']), 文本)) });
  const 心账 = z.record(z.string(), z.object({ 类: z.enum(['恩', '怨', '欠', '诺', '见']), 内容: 文本, 时地: 文本, 已了: z.boolean() }));
  const 攻略 = z.enum(['陌生', '相识', '熟络', '心动', '告白', '相许']);
  // 不写进结构的字段会在每次校验时被剥掉，后台日结就再也读不到
  const 本事 = z.number().min(0).max(10);
  const 经营 = z.object({ 门面: z.number().int().min(0).max(2), 厨子: 本事, 跑堂: 本事, 账房: 本事, 掌柜: 本事, 护院: 本事, 库存: z.object({ 酒水: z.number().min(0), 食材: z.number().min(0), 干粮: z.number().min(0) }).partial(), 定价: z.number().min(0.5).max(2), 歇业: z.boolean() }).partial();   // 缺哪项后台就按没雇、没货、原价算
  const 武人 = { 境界, 气血: 资源, 内力: 资源, 体力: 资源, 七维, 修为点: z.number().int().min(0), 十七功, 功法, 临阵招式: 招式, 绝学, 意境, 身上, 装备栏 };

  return z.object({
    世界: z.object({
      纪年: 文本, 日: z.number().int().min(1).max(30), 天数: z.number().int().min(1), 时辰: 文本, 节气: 文本, 天气: 文本, 当前位置: 文本, 当前地点: 文本,
      见闻: z.object({
        概况: 文本,
        动态新闻: z.record(z.string(), z.object({ 内容: 文本, 日期: 文本, 重要性: z.enum(['极高', '高', '普通', '低']), 来源: 文本, 已过期: z.boolean(), 相关地点: 文本, 相关势力: 文本 })),
      }),
      天烹录: z.record(z.string(), z.string()),
      足迹: z.record(z.string(), z.string()),
      暗流: z.record(z.string(), z.object({ 谁: 文本, 想要: 文本, 格: z.number().int().min(0), 满格: z.number().int().min(1), 每格天数: z.number().int().min(1), 上次走: z.number().int().min(0), 状态: z.enum(['走着', '停了', '砸了', '成了']) })),
      流水账: z.record(z.string(), z.object({ 时间: 文本, 类型: z.enum(['银两入账', '银两支出', '购入物件', '卖出物件', '物件得失', '经验获取', '其他']), 金额: z.number(), 物件: 文本, 数量: z.number(), 余额: z.number(), 说明: 文本 })),
    }),
    主角: z.object({
      基础信息: z.object({ 姓名: 文本, 性别: 文本, 年龄: z.number().int().min(0).max(150).nullable(), 出身: 文本, 资质: z.enum(['低劣', '平庸', '普通', '优秀', '卓越', '天才']) }),
      名号: z.object({ 侠名: z.object({ 称号: 文本, 声望: z.number().int().min(0).max(1000) }), 厨名: z.object({ 称号: 文本, 声望: z.number().int().min(0).max(1000) }), 商名: z.object({ 称号: 文本, 声望: z.number().int().min(0).max(1000) }) }),
      ...武人,
      特质, 特质上限: z.number().int().min(0).max(8),
      潜能: z.object({ 累计: z.number().int().min(0), 今日: z.number().int().min(0).max(15) }),
      资产: z.object({ 银两: z.number().min(0), 信鸽: z.number().int().min(0), 行囊: z.record(z.string(), 物件) }),
      书信: z.record(z.string(), z.object({ 来人: 文本, 日期: 文本, 内容: 文本, 已读: z.boolean() })),
      任务: z.record(z.string(), z.object({ 委托人: 文本, 地点: 文本, 内容: 文本, 报酬: 文本, 状态: z.enum(['进行中', '已放下', '已了', '已错过']) })),
      厨艺: z.object({
        厨阶: z.enum(['学徒', '帮厨', '掌勺', '主厨', '宗师']),
        锅具: z.record(z.string(), z.object({ 来历: 文本, 借来: z.boolean() })),
        菜库: z.record(z.string(), z.object({ 份数: z.number().int().min(0), 菜品: z.enum(['劣品', '下品', '中品', '上品', '绝品', '仙品']), 评价: 文本 })),
        驻灶: z.object({ 地点: 文本, 开灶: 文本, 在座: z.record(z.string(), z.object({ 身份: 文本, 心愿: 文本 })) }),
      }),
      历练: z.object({ 交涉成功: z.number().int().min(0), 偷窃得手: z.number().int().min(0), 做菜道数: z.number().int().min(0), 药膳道数: z.number().int().min(0), 尝过食材: z.number().int().min(0), 宴席压轴: z.number().int().min(0), 踏足据点: z.number().int().min(0), 采猎次数: z.number().int().min(0), 黑市打听: z.number().int().min(0), 压制暗流: z.number().int().min(0), 设局次数: z.number().int().min(0), 商铺成交: z.number().int().min(0), 商道契约: z.number().int().min(0), 结交人情: z.number().int().min(0), 习得武艺: z.number().int().min(0) }),
    }),
    主要NPC: z.record(z.string(), z.object({
      好感: z.number().min(-100).max(100), 信任: 百分, 心里话: 文本, 身份: 文本, 当前位置: 文本,
      关系分类: z.enum(['家人', '挚友', '同门', '熟识', '初识', '陌生', '仇敌']), 关系描述: 文本, 关键事件: 文本,
      关系时间线: z.array(z.object({ 时间: 文本, 事件: 文本 })), 攻略, 心账,
    })),
    同伴: z.record(z.string(), z.object({
      好感: z.number().min(0).max(100), 信任: 百分, 心里话: 文本, 身份: 文本, 当前位置: 文本, 随行: z.boolean(),
      支线: z.record(z.string(), z.object({ 进度: 文本, 结局: z.enum(['未定', '甲', '乙']) })),
      外貌: 文本, 性格: 文本, 背景: 文本, 所属势力: 文本, 攻略, 心账,
      ...武人, 特质, 行囊: z.record(z.string(), 物件),
    })),
    灵兽: z.record(z.string(), z.object({
      种类: 文本, 主人: 文本, 羁绊: 百分, 品阶: 人物品阶, 体型: z.enum(['小型', '中型', '大型']), 气血: 资源,
      能力: z.array(z.object({ 名称: 文本, 描述: 文本 })), 能化形: z.boolean(), 状态: 文本,
    })),
    产业: z.object({
      铺面: z.record(z.string(), z.object({ 所在: 文本, 行当: 文本, 掌柜: 文本, 伙计: 文本, 声望: 百分, 日利: z.number(), 状态: 文本, 经营: 经营.optional() })),
      总账: z.object({ 结算日: 文本, 进账: z.number().min(0), 开支: z.record(z.string(), z.number().min(0)), 风声: z.record(z.string(), 文本) }),
    }),
    商队: z.object({
      队伍: z.record(z.string(), z.object({ 位置: 文本, 路线: 文本, 下一站: 文本, 余程: z.number().min(0), 牲口: z.object({ 数: z.number().int().min(0), 上限: z.number().int().min(0) }), 脚力: 百分, 护卫: z.number().int().min(0), 货舱: z.record(z.string(), z.object({ 数量: z.number().min(0), 单位: 文本, 进价: z.number().min(0) })) })),
      行情: z.record(z.string(), z.record(z.string(), z.object({ 价: z.number().min(0), 时: 文本 }))),
    }),
    节庆: z.object({
      跑马大会: z.object({
        本期: z.number().int().min(1),
        阶段: z.enum(['未到', '筹备', '会期', '已过']),
        报名: z.record(z.string(), z.boolean()),
        赛马: z.record(z.string(), z.object({ 品种: 文本, 脾性: z.enum(['烈', '稳', '躁', '懒']), 速度: z.number().min(0).max(20), 耐力: z.number().min(0).max(20), 心情: 百分, 伤病: z.number().min(0).max(10), 来历: 文本 })),
        积分: z.record(z.string(), z.number().min(0)),
        押注: z.record(z.string(), z.object({ 赛项: 文本, 押谁: 文本, 银两: z.number().min(0), 赔率: z.number().min(1), 结果: z.enum(['未开', '赢', '输']) })),
        名次: z.record(z.string(), 文本),
        总魁: 文本,
      }),
    }),
    江湖: z.object({
      声誉: z.record(z.string(), z.number().min(-100).max(100)),
      人情: z.record(z.string(), z.object({ 方向: z.enum(['他欠我', '我欠他']), 对象: 文本, 缘由: 文本, 时间: 文本, 已还: z.boolean() })),
      约定: z.record(z.string(), z.object({ 对象: 文本, 内容: 文本, 时地: 文本 })),
      事件: z.record(z.string(), z.object({ 经过: 文本, 知情者: 文本 })),
      宿敌: z.record(z.string(), z.object({ 绰号: 文本, 仇由: 文本, 伤疤弱点: 文本, 档: z.number().int().min(1).max(4), 所属: 文本, 追杀令: z.boolean(), 假死: z.boolean() })),
    }),
  }).passthrough();
}
