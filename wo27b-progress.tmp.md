# WO-27B 进度（分支 devin/1796xxx-wo27b-brothel，基于 main 359230a3）
## 已完成（未提交）
- 天都镇.js：4 房（花池前廊·朗玛弦堂(-3,0)/白石花汤池(-3,1)/红毯藏香暖阁(-4,0)/花池水渠暗埠(-3,-1)）+玉器轩 w 出口；暗埠 unlockCondition any(item渡鸦黑羽/flag tiandu_blackmarket_known/questCompleted huachi_1_fuhuaanqu)
- 锦官城.js：5 房（迎客花厅(-3,1)/琵琶榭(-4,1)/留香阁(-3,2)/兰汤(-3,3)/芙蓉闺(-4,2)）；锦华戏楼+s、锦官赌坊+w；芙蓉闺 unlockCondition any(flag huanhua_vip_patron/favor苏清音60/questCompleted huanhua_1_jinshuiduanxian)
- residentGroup 两镇 7 人全档案（intimacy/voicePrompt/carry 七件六字段， verbatim 设计稿）
- buildings locations：tiandu +3（brothel_tiandu_huachi THEATER menuKey花池弦堂/bath_tiandu_huachi HOSPITAL menuKey花池药汤/inn_tiandu_huachi INN innPrice68）；jinguan +4（brothel_jinguan_huanhua THEATER menuKey浣花舫花厅/teahouse_jinguan_pipa TEAHOUSE/inn_jinguan_jiangsha INN innPrice80/bath_jinguan_lantang HOSPITAL menuKey兰汤净身）
## 待做（按清单单元二）
1. menuData.js 挂花池弦堂/花池药汤/浣花舫花厅/兰汤净身菜单（9档服务键：huachi_song15/huachi_bath35/huachi_night68/huachi_companion_dual48(未过线24)；huanhua_pipa20/huanhua_intel40/huanhua_night80/huanhua_comb200/huanhua_companion_dual60(已开芙蓉闺20，未过线半价)）
2. src/domain/rules/judge/rules/venueService.js 新建 handleVenueService 纯函数（面板打字同源）
3. src/features/buildings/brothel.js 新建 prepareBrothelService/settleBrothelService/pickHuanhuaIntelRumor
4. intakeSchema.js 加 venueServiceKey 白名单键
5. roundNotes.js（engine/prompt）注入在场 voicePrompt+venueServiceKey 白名单；engine/act/roundNotes.js 只有1行?查
6. playTurn.js 空正文带 venueService 效果中止 commitRound（照 forcedEvent 先例）
7. judgePhase.js runIntimacyGate 识别 venueServiceKey 交 handleVenueService+canInviteToDual 裁决
8. useScreenHandlers/buildingWorld 挂接 narrateBeat 四步
9. ServiceScreen.jsx 升级风月档+双态邀伴芯片（零 style{{}} 零新 position:fixed）
10. copy：brothelRules.txt 已有4条铁律；提示词按档表/里写进 copy 文件（花池4+浣花舫5档 settle/innerSettle，设计稿原文在 docs/设计稿_风月寒榻与三大黑市体系.md L216-230, L360-380）
11. brothel.test.js 5 行为组（清单列明）
12. docs/AI调用链架构说明.md 同步（docs-gate 硬门）
13. verify/ratchet/docs-gate/diff，version:bump（开 PR 前先 merge main 查顶版本），开 PR 不合并
## 硬要求回顾
- 一切服务走 src/app/hooks/narrativeBeat.js 先AI后落账；AI失败/空正文/切档零扣零发配测试
- 面板与打字同一道闸；亲密只走 intimacy/forbidden/intimacyGate+canInviteToDual（companionDualPrompt.js 已在 main）；NPC 必须在场
- 无年龄机制；提示词进 copy 无预制正文；不另起交易/AI 子系统
- 服务数值表在设计稿 §3.2/§5.2（已读入上下文，关键：vip 8折 huachi_vip；huanhua_intel 检定 max(魅力,智谋)>=6 退15赠帕好感+3败+1；comb 200两置 huanhua_vip_patron 苏清音+8燕十三娘+6 魅力+3/120回合）
