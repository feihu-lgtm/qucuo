# 万麦二十四年 · 酒馆角色卡工程

基于天都·曲措的世界与人物数据，按 TavernWeave 3.3.0 制作的 SillyTavern 变量卡（MVU + Zod），架构参照参考卡《伊瑟利亚大陆 3.4》的前后端设计。万麦二十四年小雪，从川西曲措乡出发，谈情、习武、掌勺、开铺、走商。

## 当前状态（中间版本，暂不能正常游玩）
- 已完成：变量结构改版（境界与经验、气血内力体力、六槽装备栏、绝学与意境、历练计数、主要NPC与同伴、灵兽、见闻与流水账）；成长托管脚本；特质、绝学、意境三个觉醒检测与环境卡；四百一十二张人物卡（招式、外貌等字段全部取自游戏数据，入队后自动隐藏）；五条开场。
- 待做：状态栏与展卷前端改版（旧前端读旧变量路径，已失效）；功法谱与交手规则；做饭整套数据与规则；物品商铺；地点大区与按省注入；任务导入；开局页；真实酒馆实测。

## 目录
- `card.json`、`greetings/`、`regex/`、`scripts/`、`worldbook/`：卡工程本体，`worldbook/manifest.json` 是世界书清单。
- `scripts/schema.js`、`state-cases.json`：变量校验规则与正反用例。
- `ui/`：旧版脂批条与展卷前端（待替换）。
- `tools/fengyue_import.mjs`、`tools/小宝指令_风月导入.md`：风月条目本机导入程序与步骤。
- `tools/wb_src/`：世界书生成源文件与游戏数据导出脚本（脚本内路径为制作环境的绝对路径，复用时需改）。
- `NEXT.md`：续接记录。

## 导出
```
python3 <TavernWeave>/skills/sillytavern-card-pipeline/scripts/tw_card.py export tavern-card/wanmai
```
成品在 `tavern-card/wanmai/dist/`。需要酒馆助手与提示词模板扩展。
