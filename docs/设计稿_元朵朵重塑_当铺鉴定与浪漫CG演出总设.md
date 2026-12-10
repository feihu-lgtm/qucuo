# 元朵朵人设重塑、当铺鉴定系统、私密浪漫胜景与专属 CG 演出总设（细化版）

> **基准版本**：`v0.27.0`  
> **覆盖模块**：元朵朵人设反转与三段个人支线、当铺/赌石/未知物七维正态鉴定、全据点私密浪漫胜景小地图、专属浪漫 CG 演出（双轨文本 + 剧本语法规范）与「心心相印」解锁体系

---

> **C9 拍板状态（2026-12-09 已拍板）**：第五节浪漫 CG 演出文本模式已拍板采纳 **方案 A（橘海棠式典藏预制剧本）**，豁免为固定 CG 演出，并保留「典藏剧本 ⇄ 现写演绎」双轨切换（默认方案 A）。代码对照勘误见文末「七、C9 代码对照勘误清单」，C10–C12 与 X7 可直接按本稿与勘误清单推进。

## 一、元朵朵人设深度重塑：不是傻帽，是「不在乎交换价值」的真少主

### 1. 现仓基线与修正方向

现仓（`adventurersIP.js`、`coreCompanions.js`、`perks.js`）中，**元朵朵**（`adv_yuanduoduo`）是锦官首富元家千金，带机关老仆铁伯在鱼定村推叮叮车开杂货铺。旧设定偏「单纯傻白甜大冤种」（`智谋 3`、迷之自信商业妄想家），人物厚度不足。

本次重构在不推翻原有标志物（元朵朵原名、叮叮车、铁伯、伪造地契样本、与余味闺蜜线、金鸟金蛋）的前提下，完成核心人物弧光升级：

- **表面**：爱收破烂、爱听江湖骗子吹牛、被夸聪明就多掏钱的「散财娇蕊」。
- **里子**：锦官首富元家从小在珍宝堆里长大的**真少主**。她根本不傻，真迹、赝品、做旧、市价，她扫一眼就门儿清。
- **核心评价维度反转**：她之所以愿意收那些别人眼里的“垃圾”，是因为她根本不在乎世俗的**「交换价值」**（这东西转手能卖几两银子），她在乎的是物件承载的**「文化意义、人情故事与精神寄托」**——哪怕对方是在忽悠她，只要故事讲得动人、或者里头真裹着一点念想，在她眼里就值千金。
- **心理防线与成长**：在元府长大，身边人人拿算盘衡量她，所以她干脆装糊涂、当外人眼里的“傻小姐”，图个自在。只有当你陪她拆穿假地契、解开心结之后，她才会偶尔收起嘻嘻哈哈，对你露出真少主的毒辣眼力，正儿八经说几句真话。

### 2. 字段与特质（Perk）升级方案

| 字段 / 特质 | 原仓状态 | 重构后口径 |
| :--- | :--- | :--- |
| **七维** | `根4/悟5/体4/魅9/智3/身5/运10` | 初始保持 `智3`（装糊涂）；完成第一段《假地契与少主心》后解锁「真少主态」，`智谋` 觉醒至 `7`（附注：平时懒得动脑，较真时眼光毒辣） |
| **基础 Perk** | `cp_duoduo_base`《冤大头的阔气》 | 原样保留（买货/利诱 `+10%` 花销换高奇珍刷新率与额外好感） |
| **支线 A/B** | `cp_duoduo_a`《歪打正着旺铺》 / `cp_duoduo_b`《紫檀机括改》 | 原样保留 |
| **新增核心被动** | 无 | **`cp_duoduo_true_eye`《少主真眼》**：完成第一段支线即解锁（A/B 线共享），接入当铺/古物/赌石鉴定系统 |

---

## 二、当铺扩建与全游戏「七维正态鉴定系统（Appraisal）」

### 1. 现有代码基础与扩建点

- 现仓 `PawnScreen.jsx` + `buildingRules/finance.js` 仅有「质押物品」与「赎回」两页签，受局势卡（`TIGHT_SITUATIONS`）影响收当/赎当价。
- 现仓 `dailyBond.js` 已有「当铺暗货留件单（`pawn_hold`）」入口，`gambleStone.js` 已有天都镇赌石系统。
- **本次扩建**：在当铺新增第三页签 **「鉴宝 / 淘绝当」**，并新建统一确定性引擎 `src/domain/rules/economy/appraisal.js`，收口三类未鉴定来源：
  1. **背包未鉴定古物**（`unidentified: true`）：地宫宝箱、路遇奇遇、反差支线、死路暗格捡到的蒙尘旧物。
  2. **当铺绝当盲盒 / 暗柜留件**：各城当铺每日按 `seededRand(dayKey, district)` 刷 2~4 件死当无主货，仅给出朝奉的一句含糊外观描述与一口盲价（受 `finance.js` 银根紧缩倍率与玩家智谋议价影响）。
  3. **赌石原石（衔接 `gambleStone.js`）**：解石前可调用同一 `computeAppraisalProfile(char, companionState)` 给出眼力预判区间，且元朵朵在队时缩小种水误差并抬高开窗档位。

### 2. 未鉴定物品的数据结构

```js
// 背包 inv 中的未鉴定物品形状（兼容现有序列化与旧档）
{
  id: "unid_d12_03",
  name: "蒙尘青铜匣",            // 模糊外观名
  category: "misc",
  quality: "白",                 // 未鉴定时占位显示灰/白
  unidentified: true,            // 硬标记：未鉴定时不可装备、不可一键卖出
  appraisalSpec: {
    hiddenTier: 2.2,             // 真实隐藏底档均值 μ0（0~5）
    poolKind: "antique_gear",    // 出货池：antique_gear | jade_accessory | curio_misc | skill_fragment
    region: "锦官城",            // 决定出货风物与文化词条
    storyTags: ["西域奇珍"],     // 若命中朵朵心头好标签，可触发“顺走”彩蛋
    origin: "聚宝当铺·绝当盲盒",
    lockedByPlayer: false        // 玩家主动勾选“绝不转手”时豁免顺走
  },
  sellPrice: 12                  // 未鉴定直接贱卖的保底价
}
```

### 3. 七维正态分布数学模型（纯函数确定性）

全程走 `seededRand(seed)`，零裸调 `Math.random`：

- **六档品阶坐标**：`白 = 0`、`绿 = 1`、`蓝 = 2`、`紫 = 3`、`橙 = 4`、`红 = 5`。
- **综合七维鉴定力** $S$（范围 `0~10`，基准 `5`）：
  $$S = 0.45 \times \text{气运} + 0.30 \times \text{悟性} + 0.25 \times \text{智谋}$$
- **分布参数**：
  - 均值偏移：$\Delta\mu = (S - 5) \times 0.18 + (\text{朵朵《少主真眼》生效} ?\ 0.85 : 0)$
  - 标准差：$\sigma = \text{clamp}\big(1.15 - ((\text{悟性} + \text{智谋}) / 2 - 5) \times 0.06 - (\text{真眼} ?\ 0.15 : 0),\ 0.65,\ 1.35\big)$
  - 离散正态采样：使用 seeded Box-Muller 从 $\mathcal{N}(\mu_0 + \Delta\mu, \sigma^2)$ 采样，四舍五入并钳位至 `[0, 5]`。

#### 典型场景概率速查表（以当铺暗柜盲盒 $\mu_0 = 2.0$ 为例）

| 玩家状态 | 最终均值 $\mu$ | 标准差 $\sigma$ | 白/绿（看走眼） | 蓝（回本） | 紫（小赚） | 橙/红（大漏极品） |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **普通新手**（运5/悟5/智5） | `2.00` | `1.15` | ~33% | ~34% | ~24% | ~9% |
| **高七维行家**（运9/悟8/智7） | `2.58` | `1.00` | ~14% | ~33% | ~35% | ~18% |
| **行家 + 元朵朵《少主真眼》** | `3.43` | `0.85` | ~1% | ~13% | ~40% | **~46%** |

### 4. 元朵朵《少主真眼》与「顺走」反差机制细化

**触发条件**：完成第一段支线（`comp_quest_yuanduoduo`）+ 元朵朵在随行队伍中。

1. **行家真话点评**：鉴定完成时，面板弹出一条朵朵的真话短评（由轻量 AI 提示词块根据真品名、工艺、市价生成，离线走事实模板兜底），反差感拉满——平时装傻的她突然像老掌柜一样一针见血。
2. **「本小姐看上了，顺走！」判定表**：
   - **触发门槛**：鉴出 `蓝` 及以上 + 物品带朵朵心头好标签（`西域奇珍`、`文化孤品`、`巧工机括`、`故事旧物`）+ 非任务关键物 + 未被玩家勾选锁定。
   - **触发概率**：`蓝 20%` / `紫 30%` / `橙 40%` / `红 45%`（同物品由 `itemId` 种子锁定，防止 SL 刷掉）。
   - **双向互动选择（绝不强抢惹怒玩家）**：
     - **选项 A「笑着让给她」**（推荐）：物品写入 `varTree.世界.朵朵私藏[]`，铁伯立刻从肚膛掏出 **真实市价 1.4~1.6 倍银票** 或 **一件同档偏实战替代装备**，元朵朵好感 `+8`、信任 `+5`；日后闲聊与浪漫线中她会提起你让给她的宝贝。
     - **选项 B「护住不给，哄她下次再找」**：玩家稳稳留住该件极品，朵朵鼓着腮帮子哼一声（仅微调娇嗔互动，不掉信任、好感最多 `-1` 或不变）。

---

## 三、元朵朵三段个人支线逐幕细化（继承家业 → 抢婚 → 瑶池定情）

### 1. 第一段：《假地契与少主心》（升级整合原 `comp_quest_yuanduoduo`）

- **解锁条件**：好感 `≥ 55`、信任 `≥ 50`、持有「伪造地契样本」或已触发 `seen_fake_deed_sample`。
- **逐幕流程**：
  1. **第一幕·暗查假契（鱼定村·叮叮车）**：玩家帮她比对假地契，发现并非外人行骗，而是锦官元家二房私印的逼宫文书。
  2. **第二幕·查访暗账（锦官城·元家商号/聚宝当铺）**：通过查账（智谋）或打听（魅力/银两）拿到二房勾结外商压低商号估值的实据。
  3. **第三幕·堂前对质（锦官城·元府偏厅）**：二房拿家法与“要么回府继承家业当招牌、要么交权”逼宫。高光反转：朵朵当场收起笑脸，三句话拆穿假契纸纹、印泥年份与暗账手脚，吐露心结——「我不是算不清账，是不想活成只认银子不认人的木偶」。
  4. **第四幕·收官抉择**：保留 A（`盘活烂铺成旺肆`）/ B（`重修紫檀机括改铁伯`）双觉醒，并**共同解锁《少主真眼》与真实智谋觉醒**。

### 2. 第二段：《十里红妆·抢婚》（新增 `comp_quest_yuanduoduo_2_heist`）

- **解锁条件**：第一段完成 + 好感 `≥ 70` + 信任 `≥ 65`。
- **逐幕流程**：
  1. **第一幕·金鸟急信（任意据点触发）**：二房一计不成，假借长辈之命定下门当户对的联姻将朵朵软禁回锦官元府。铁伯趁夜放出金鸟飞鸽送信求救（接入 `inbound.js`）。
  2. **第二幕·夜探筹谋（锦官城）**：限时 3 日内赶到锦官城，可提前踩点选择抢婚路线（也可大婚当日直接硬闯）。
  3. **第三幕·礼堂抢婚（锦官城·元府大堂）**：大婚鼓乐正酣，玩家推门而入当众宣示 **「她是我的，这亲不许结！」**，三条硬闸解法：
     - **武力硬闯（`heistMethod = "force"`）**：连战 3 波元府护院（复用 `gauntlet` 引擎）；第 2 波危急时**铁伯当场反水**，展开精钢盾甲护住玩家与朵朵杀出重围。
     - **交涉掀桌（`heistMethod = "persuade"`）**：`智谋 + 魅力` 检定（复用 `persuasion` / `negotiation`），当着满堂宾客抖出联姻方与二房瓜分商号的密约，让新郎家颜面扫地当场退婚。
     - **轻功劫人（`heistMethod = "stealth"`）**：`身法` 检定潜入喜房，借改装叮叮车放出彩烟与机关障眼法，众目睽睽下把盛装新娘劫走。
  4. **第四幕·城外喘息**：写入 `varTree.世界.事件录`（精确记录 `heistMethod` 供第三段 CG 剧本回调），元家彻底放弃逼婚。

### 3. 第三段：《雪山瑶池·心心相印》（新增 `comp_quest_yuanduoduo_3_romance`）

- **解锁条件**：第一、二段全部完成 + 好感 `≥ 85` + 信任 `≥ 80`。
- **触发前置与自然暗示链（让玩家明确知道“现在可以带她去触发 CG 了”）**：
  1. **暗示阶段**：达标后下一个时辰，朵朵发来私信或在随行队内低语——「听说雪山上有处冬雪落不进去的天然暖泉，开满不谢的花……等不忙了，你带我去泡一泡好不好？别叫外人，也别叫铁伯跟着。」
  2. **心愿指引**：任务栏生成柔和心愿条目：`✦ 心愿·共赴暖泉（携元朵朵前往雪山瑶池暖泉、瀑布或私密风月雅间）`。
  3. **现场亮灯**：携带元朵朵步入任意含 `温泉` / `瀑布` / `雅间` 标签的 `secludedRomantic` 私密房间时，中栏底部亮起专属按钮 **`✦ 与元朵朵共赴花池（开启专属 CG）`**。
- **核心情感转折与终极解锁**：
  - 在 CG 互动中，她卸下所有贵气行头与装傻面具，直面最深的不安；玩家通过选择与告白让她确信：**「不管你是精明透顶的元家少主，还是爱收破烂的傻丫头，我都喜欢你。」**
  - 结算写入：`varTree.世界.定情["adv_yuanduoduo"] = { tier: "soulmate", label: "心心相印", cgId: "duoduo_yaochi", heistMethod, sceneAt, time }`。
  - **机制解放**：`bondTier === "soulmate"` 在 `resolveIntent` 亲密判门中拥有最高通行权——不再受原 `intimacy.threshold` 与「女眷一次卡」限制，在所有私密胜景、安全屋与风月雅间均可自由发展亲密与浪漫互动。

---

## 四、全据点「私密浪漫胜景」小地图体系（每据点 2~3 处，绝无闲人）

### 1. 底层防闯入规范（精确到代码字段）

1. **房间数据结构样例**（写入 `src/content/district/<据点>.js`）：
```js
"瑶池暖泉": {
  desc: "雪峰背风处一泓天然地热暖泉，水汽氤氲，池畔奇花迎雪而开，四下寂静无人。",
  x: 2, y: -1,
  exits: { s: "后山雪径" },
  secludedRomantic: true,                 // 核心隔离标记：绝无闲人闯入
  scenicTags: ["温泉", "花林", "雪檐"],   // 匹配各角色浪漫 CG 与约会偏好
  ambientSeed: "热雾缭绕、花瓣浮水、远处雪风被山壁挡住，只剩泉水轻响"
}
```
2. **一行核心隔离**（`src/domain/rules/map/innerMap.js`）：
   - `getPublicInnerRoomNames(districtName)` 过滤条件改为：
     `!rooms[n].unlockCondition && !rooms[n].privateHome && !rooms[n].secludedRomantic`
   - 自动达成：`npc.roam` 不进、`ocWander` 不落、`room.crowd` 不刷、`streetCrime` 不触发。只有**玩家 + 随行同伴 + 主动飞鸽邀约至此的 `rendezvous` 对象**会出现在这里。
3. **私密胜景专属交互栏**（进入 `secludedRomantic` 房间且有随行同伴时亮出）：
   - `并肩赏景`（耗 1 时辰，恢复体力/精力 + 小幅涨好感与信任）
   - `倾心私语`（私密对话加权，更易触发角色交心与回忆）
   - `✦ 开启专属 CG`（同伴满足浪漫 CG 前置时自动亮起）
   - `相依亲密`（同伴已达 `soulmate` 心心相印或满足亲密门槛时自由开启）

### 2. 全地图 14 个核心据点私密胜景清单

| 据点 | 私密浪漫胜景（2~3 处） | 景致标签 | 衔接主据点既有房间建议 |
| :--- | :--- | :--- | :--- |
| **雪山派** | 瑶池暖泉、寒梅雪亭、飞瀑冰帘 | `温泉`、`花林`、`瀑布`、`雪檐` | 后山雪径 / 剑坪侧道 |
| **鱼定村** | 溪畔萤石滩、后山格桑花坡、老柳月亮湾 | `湖畔`、`花林`、`观星` | 溪边小屋外 / 村口小径 |
| **天都镇** | 沉香暖阁雅间、三江望月台、百花暗香亭 | `雅间`、`月台`、`花林` | 百花楼顶层 / 江畔长堤 |
| **锦官城** | 芙蓉私院水榭、锦江画舫暗舱、青竹听雨轩 | `雅间`、`湖畔`、`竹亭` | 锦江码头 / 东市深巷 |
| **雅江** | 峡谷赤壁温泉、渡口悬空观星台 | `温泉`、`观星` | 雅江渡口北崖 |
| **大草甸** | 牧野星空坡、野花溪谷 | `观星`、`花林` | 草甸高坡 |
| **广汉** | 古榕幽潭、竹林隐茶亭 | `湖畔`、`竹亭` | 城郊竹径 |
| **打箭炉** | 折多河暖汤岩洞、雪山情歌石台 | `温泉`、`月台` | 折多河畔 / 山腰石阶 |
| **贡措海** | 蓝冰映月湾、湖心孤石滩 | `湖畔`、`观星` | 贡措湖岸 |
| **丹霞城** | 赤霞观日亭、暗香暖榻雅室 | `月台`、`雅间` | 丹霞高台 / 客栈顶院 |
| **蜀南唐堡** | 翠竹飞瀑深涧、暗香机巧凉亭 | `竹亭`、`瀑布` | 外姓竹坞深处 |
| **雾隐寨** | 灵泉花雾谷、藤萝月影桥 | `温泉`、`花林` | 雾隐溪谷 |
| **玉泉寨** | 狼曲白桦林、玉泉水帘洞 | `花林`、`瀑布` | 狼曲河岸 |
| **鱼定土司** | 后园听雪阁、暖炉梅花轩 | `雪檐`、`雅间` | 土司府后园 |

---

## 五、专属浪漫 CG 演出系统（组件架构 + 双轨文本剧本规范）

> **【C9 拍板结论】采纳方案 A（橘海棠式典藏预制剧本）**：专属浪漫 CG 的典藏剧本明确豁免为固定演出，统一存放在 `src/copy/cg/<cgId>.txt` 并以 `?raw` 原样加载；界面保留 `典藏剧本 ⇄ 现写演绎` 双轨切换（默认方案 A）。方案 B（AI 现写演绎）继续严格遵守「只预制提示词、AI 写不成时退回事实行」约束。

### 1. 通用组件 `RomanticCgPlayer`（复用 `YuanDuoduoLiveStage`）

新建 `src/ui/screens/cg/RomanticCgPlayer.jsx`（样式独立写进 `screens.css`，零内联 style）：

- **视觉层 Props 契约**：
  - `stageMode: "liveStage" | "staticCg"`
  - 当 `stageMode === "liveStage"` 且 `cgId === "duoduo_yaochi"` 时，直接挂载已有的 `YuanDuoduoLiveStage`（软胸呼吸、左臂 FK、右臂石栏 IK、水波流场、84 朵浮花、点击涟漪）；系统开启 `prefersReducedMotion` 或无 WebGL 时自动降级为静态高清原画。
  - 点击热区：点击原画空白处同时触发「水面涟漪反馈」+「推进下一段文字」；右上角悬浮极简工具条（`典藏剧本 ⇄ 现写演绎`、`纯赏画`、`回顾`、`收尾`），工具条区域通过 `STAGE_IGNORE_SELECTOR` 隔离，不误触翻页。
- **CG 鉴赏阁（Gallery）**：在主菜单/侠客栏新增「画廊·回忆」入口，展示已解锁 CG 缩略图，点开即可重温动态舞台与典藏剧本（回看模式不重复改写存档状态）。

### 2. 方案 A（橘海棠式典藏预制剧本）文件与语法规范

为 100% 遵守 `scripts/checkPromptCopy.mjs`（`copy-gate`），所有长剧本严禁写进 `.js`，统一存放在 **`src/copy/cg/<cgId>.txt`**，由轻量纯函数 `parseCgScript(rawTxt, context)` 按 `?raw` 解析：

- **分段指令语法**：
  - `@@beat <id>`：一页点击推进的段落（支持 `speaker=<名字|旁白>`、`fx=<ripple|petals|blush>`）
  - `@@branch <key>=<value>`：按存档事实（如抢婚方式 `heistMethod=force|persuade|stealth`、或朵朵私藏是否非空）自动选播对应回忆段
  - `@@choice` / `@@opt <label> -> <nextBeatId>`：关键互动选项（不锁死好结局，不同选项给不同情绪回应，共同汇聚到定情高潮）

#### 示范剧本节选（`src/copy/cg/duoduo_yaochi.txt` 骨架样例）

```text
@@beat opening speaker=旁白 fx=petals
热泉的水汽漫过石栏，把雪山外头的寒风全挡在了山壁之外。
水面浮着一层细碎的暖花。元朵朵难得没戴那顶招摇的元宝金冠，也没穿叮当作响的行头，只披着湿濡的乌发靠在池边白石上，指尖拨弄着一朵打转的花瓣。

@@beat recall_force branch=heistMethod=force speaker=元朵朵 fx=blush
“喂……你那天提着刀闯进元府喜堂的时候，铁伯差点把家里的朱漆大门都掀了。我坐在盖头底下听见动静，手心里全是汗，心里却偏偏觉得——这下天塌下来也有人顶着了。”

@@beat recall_persuade branch=heistMethod=persuade speaker=元朵朵 fx=ripple
“那天你在满堂宾客面前把二房的假账一张张抖出来时，我头一回觉得，原来不靠撒银子，也能把那些人的嘴堵得严严实实……其实我早就看穿了，只是以前没人站我这边。”

@@beat recall_stealth branch=heistMethod=stealth speaker=元朵朵 fx=ripple
“叮叮车冒烟那一刻，我差点笑出声——满锦官城都知道元家大小姐坐着自己的破摊子跟人私奔了，这回二房怕是十辈子都抬不起头来。”

@@beat confession_ask speaker=元朵朵
她忽然收了笑，把下巴轻轻搁在曲起的手臂上，眼底那点平日里装出来的娇憨褪得干干净净，只剩一点极轻的不安：
“问你一句真话。在元家，人人说我是个不顶用的散财丫头；真露了本事，他们又只想拿我当会喘气的算盘。你呢？你到底是喜欢那个糊里糊涂、爱收破烂的元朵朵，还是……现在这个看什么都一清二楚的我？”

@@choice
@@opt “不管你是精明少主，还是爱收破烂的傻丫头，我都喜欢。” -> answer_all
@@opt “我就喜欢你看得穿一切，却还肯为一点人情念想掏钱的样子。” -> answer_soul

@@beat answer_all speaker=元朵朵 fx=petals
水波轻轻晃了一圈。她怔了半晌，耳尖一点点染上比温泉还烫的红晕，忽然伸手勾住你的衣袖，把额头抵在你肩窝里小声哼道：
“这可是你亲口说的……以后不许嫌我精明，也不许笑我犯傻。本小姐这辈子，就只认你这一笔稳赚不赔的买卖了。”

@@beat answer_soul speaker=元朵朵 fx=petals
她眼眶微微发亮，唇角弯成一个极真切的弧度，指尖沾着温热泉水轻轻点在你眉心：
“全天下只顾着算银子，只有你懂我买的是什么。那从今往后，这世上的好东西、好光景，我都只分你一半。”

@@beat finale speaker=旁白 fx=ripple
花瓣随暖雾缓缓落下。无需契约，无需媒妁，池水映出两人相依的影子。
【心心相印 · 矢志不渝 已解锁】
```

### 3. 方案 B（AI 现写演绎）预制提示词块规范（`src/copy/cg/duoduo_yaochi.prompt.txt`）

当玩家在 CG 界面切换至「现写演绎」或 CG 落幕转入自由亲密互动时，系统拼装以下确定性上下文喂给说书人：

- **角色深层档案**：元朵朵“真少主 / 重文化意义不重交换价值”内核、刚解开的心结。
- **本档独家记忆**：`heistMethod`（抢婚方式）、`varTree.世界.朵朵私藏`（她曾从你手里顺走过的宝贝名称）、当前胜景名与 `ambientSeed`。
- **4 拍情感节拍表**：① 暖泉卸甲与松弛氛围 → ② 回忆抢婚与过往点滴 → ③ 脆弱发问“喜欢聪明的我还是笨的我” → ④ 玩家回应后落定「心心相印」。
- **硬约束**：严禁出现年龄数字、严禁 OOC 退回无脑花痴、不擅自修改背包与数值。

---

## 六、代码落地架构、测试清单与四期排期

### 1. 涉及文件与边界清单

- **纯规则层（`src/domain/rules/`）**：
  - 新增 `economy/appraisal.js`（七维正态鉴定、当铺绝当刷新、元朵朵真眼加成与顺走判定）
  - 更新 `map/innerMap.js`（`getPublicInnerRoomNames` 排除 `secludedRomantic`）
  - 更新 `quests/coreCompanionQuests.js` & `data/quests/coreCompanionQuests.js`（补齐元朵朵第二、三段支线）
  - 更新 `npc/intimacy.js`（`bondTier === "soulmate"` 亲密通行权）
- **视图桥接层（`src/store/`）**：
  - 在 `store/*View.js` 暴露鉴定概率预览、当铺绝当列表、私密胜景可触发 CG 状态（UI 零直连 `domain/rules`）。
- **文案与剧本单源（`src/copy/cg/`）**：
  - 新增 `duoduo_yaochi.txt`（典藏剧本）与 `duoduo_yaochi.prompt.txt`（现写提示词块），100% 过 `npm run copy-gate`。
- **UI 层（`src/ui/`）**：
  - 扩建 `screens/buildings/PawnScreen.jsx`（第三页签「鉴宝 / 淘绝当」，全部样式迁入 CSS 类）
  - 新增 `screens/cg/RomanticCgPlayer.jsx`（复用 `YuanDuoduoLiveStage`）与画廊入口。

### 2. 四期落地与逐期验收测试

1. **第一期（当铺鉴宝 + 七维正态鉴定 +《少主真眼》）**：
   - 补 `appraisal.test.js`：验证同种子可重放、高气运/高悟性/真眼均值严格单调上升、任务物与锁定物绝不触发顺走、顺走补偿严格落地。
2. **第二期（14 据点私密浪漫胜景）**：
   - 补 `innerMap.test.js`：验证所有 `secludedRomantic: true` 房间不进 `getPublicInnerRoomNames`，`npc.roam` / `ocWander` / `streetCrime` 零闯入。
3. **第三期（元朵朵三段支线闭环）**：
   - 补 `duoduoQuestChain.test.js`：验证一→二→三段前置门禁、三种抢婚方式落账、第三段暗示触发与 `soulmate` 状态写入。
4. **第四期（`RomanticCgPlayer` + 双轨剧本 + 画廊）**：
   - 补 `RomanticCgPlayer.test.jsx`：验证点击推进、`heistMethod` 分支命中、典藏/现写切换、`prefersReducedMotion` 降级，全仓跑通 `npm run copy-gate`、`npm run docs-gate`、`npm run verify:fast`、`npm run build`。

---

## 七、C9 代码对照勘误清单

> 核对基准：分支 `docs/duoduo-appraisal-romantic-cg`（commit `6e3c458`）。C10、C11、C12 与 X7 落地时以本清单为准。

### 1. 文件路径与函数签名勘误

| 设计稿原写法 | 代码库实际位置 / 签名 | 影响包 | 处理方式 |
| :--- | :--- | :---: | :--- |
| `src/ui/styles/screens.css` | `src/ui/screens/screens.css` | C10、C12 | 样式统一写进 `src/ui/screens/screens.css` |
| `buildingRules/finance.js`（`TIGHT_SITUATIONS`） | `src/domain/rules/livingWorld/buildingRules/finance.js`（`TIGHT_SITUATIONS` 存在） | C10 | 按完整路径引入 |
| `dailyBond.js`（`pawn_hold`） | `src/domain/rules/letters/dailyBond.js`（`pawn_hold` 存在） | C10 | 按完整路径引入 |
| `seededRand(dayKey, district)` | `src/utils/seededRandom.js` 导出 `seededRand(dayIdx, locationName)` | C10 | 复用既有导出签名 |
| `noPrefabPools.test.js` | 基线分支实际为 `src/tests/noPrefabNarration.test.js`（只扫 `src/features` / `src/app` / `src/engine` / `src/ui` 中的 `text: ...narration/description`） | C12 | 方案 A 剧本放 `src/copy/cg/*.txt` 按 `?raw` 引入，不触发该门禁；若后续合入 `noPrefabPools.test.js`，将 `src/copy/cg/` 登记为固定 CG 演出豁免目录 |
| `npm run copy-gate`（`scripts/checkPromptCopy.mjs`） | 当前扫描 `src/domain/rules/prompt`、`src/engine/prompt`、`src/engine/turn/intakeTurn.js` 中的内联长文案 | C12 | `src/copy/cg/*.txt` 与 `*.prompt.txt` 天然合规，无需豁免债务表 |

### 2. 既有模块与符号核对（确认存在，可直接复用）

- **人物与特质**：`src/domain/data/companion/coreCompanions.js` 存在 `adv_yuanduoduo`（基线 `sevenDims` 为 `{ 根骨: 4, 悟性: 5, 体魄: 4, 魅力: 9, 智谋: 3, 身法: 5, 气运: 10 }`）；`src/domain/data/character/perks.js` 存在 `cp_duoduo_base`、`cp_duoduo_a`、`cp_duoduo_b`（`cp_duoduo_true_eye` 为新增特质）。
- **支线与亲密**：`src/domain/data/quests/coreCompanionQuests.js` 存在 `comp_quest_yuanduoduo` 与 `seen_fake_deed_sample`；`src/domain/rules/npc/intimacy.js` 与 `src/engine/turn/resolveIntent.js` 存在 `intimacyGate`、`intimacyPromptNote`、`intimateTicketNote`、`resolveIntimateTarget`。
- **内层地图隔离**：`src/domain/rules/map/innerMap.js` 存在 `getPublicInnerRoomNames`（当前过滤 `!rooms[n].unlockCondition && !rooms[n].privateHome`，C11 追加 `&& !rooms[n].secludedRomantic` 即可）；`src/domain/rules/npc/roam.js`、`src/domain/rules/npc/ocWander.js`、`src/domain/rules/livingWorld/streetCrime.js` 均存在。
- **当铺与舞台 UI**：`src/ui/screens/buildings/PawnScreen.jsx`（75 行，现有 `pledge` / `redeem` 两页签，含存量内联样式，C10 扩建第三页签时须将新增/改动样式迁入 `src/ui/screens/screens.css`）；`src/ui/screens/YuanDuoduoLiveStage.jsx` 存在 `YuanDuoduoLiveStage`、`STAGE_IGNORE_SELECTOR`、`prefersReducedMotion`，C12 可直接复用；`src/domain/rules/economy/gambleStone.js` 存在。

### 3. 第四节「14 据点衔接既有房间建议」勘误（C11 必看）

- 14 个据点文件（`src/content/district/<据点>.js`）全部存在，但第四节表格「衔接主据点既有房间建议」一栏所列的 27 个房间名（如雪山派的 `后山雪径` / `剑坪侧道`、鱼定村的 `溪边小屋外` / `村口小径`、锦官城的 `锦江码头` / `东市深巷` 等）均为概念草案名，在当前 `src/content/district/*.js` 中并不存在。
- C11 落地时须以各 `src/content/district/<据点>.js` 的真实房间键名作为出口衔接点（例如 `雪山派.js` 已有 `后山温泉`、`山门`、`雪山练功堂`、`内堂`、`寒玉旧剑阁` 等既有房间，新增「瑶池暖泉」时可直接评估从 `后山温泉` 延伸）。

### 4. 与 X7（PR `#997`）接口对齐状态

- 本稿中规划的 `sharedPerkId`、`bondTier` / `readBondTier`、`varTree.角色.<npc>.定情`、`varTree.世界.朵朵私藏`、`varTree.世界.事件录` 以及元朵朵人设字段与三段个人支线（含 `duoduoQuestChain.test.js`），已在堆叠 PR `#997`（`feat/x7-duoduo-persona-quests`）中先行落地；C10–C12 直接对齐该接口实现即可。
