<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/title_tianducuo_v3.webp" />
  <source media="(prefers-color-scheme: light)" srcset="public/title_tianducuo_v2.webp" />
  <img src="public/title_tianducuo_v2.webp" alt="天都·曲措" width="480" />
</picture>

<h1>天都 · 曲措</h1>

<p>
  <strong>AI 说书人 × 确定性江湖引擎的开放世界沙盒武侠 RPG</strong><br />
  集《侠客风云传》的江湖烟火、《十字军之王》的人物关系网、《Kenshi》的活世界与《辐射：新维加斯》的网状叙事于一身；<br />
  大模型专心写戏，小模型专心记账，规则底座算清每一两银子与每一招胜负。
</p>

<p>
  <strong><a href="https://argonmeow.online/qucuo/">▶ 在线直玩（ArgonMeow）</a></strong> &nbsp;·&nbsp;
  <a href="#三步踏入曲措乡的游玩指南">快速上手</a> &nbsp;·&nbsp;
  <a href="#彼此咬合的开放世界玩法体系">玩法体系</a> &nbsp;·&nbsp;
  <a href="#让江湖自己运转的四层动态世界架构">动态世界架构</a> &nbsp;·&nbsp;
  <a href="#大模型专心写戏与小模型专心记账的双层架构">双层模型架构</a> &nbsp;·&nbsp;
  <a href="#严格分层的源码架构与仓库目录">目录结构</a>
</p>

<p>
  <a href="docs/世界导览_据点与房间.md">世界导览</a> &nbsp;·&nbsp;
  <a href="docs/任务攻略手册.md">任务攻略</a> &nbsp;·&nbsp;
  <a href="src/utils/version-history.json">更新日志</a>
</p>

<br />

<img src="public/start-rig-yuwei/yuwei-fallback.png" alt="余味酒楼夜窗动态舞台" width="760" />

</div>

---

## 动态世界、自由冒险与沉浸剧情并重的开放世界沙盒武侠

走进**曲措乡**，你会先撞见余味酒楼的夜窗灯火，再踩进鱼定村的青石板与灶台烟火。

《天都·曲措》是一款**开放世界沙盒武侠游戏**。我们希望做出**《侠客风云传》+《十字军之王》+《Kenshi》+《辐射：新维加斯》**交融的质感——既有市井烟火与门派养成，也有错综复杂的人物关系与恩怨博弈；既有一座不围着主角转、自己日夜流转的**动态世界**，也有随心闯荡地宫、行商起灶的**自由冒险**，以及每一句台词都照人设临场演绎的**沉浸剧情**。

它脱胎于传统文字 MUD，但早已不止于黑底白字的指令行：它把 **LLM 的临场叙事** 嵌进了一套**严格可验证的 RPG 规则引擎**。你可以用自然语言与江湖里的任何人周旋、起灶、探地宫、结伴同行、飞鸽立约；而地图拓扑、装备词条、四门回合战斗、银两物价、任务门禁与人物的「知情边界」，全部由引擎确定性裁决——聊上几百回合，也不会数值崩坏、人设失忆或地图飘移。

> **当前版本状态（Demo 持续迭代中）**
>
> 世界底座、四门战斗、全量动态世界、随从编制、十二座地宫与大小模型分流均已跑通；**任务模式**与**厨艺模式**核心框架已落地，目前仍在结合实测高频打磨推进手感、多线衔接、菜谱经营节奏与零预制文本清查。

---

## 彼此咬合的开放世界玩法体系

### 不围着主角转的川西动态江湖

- **有脉搏的川西双层版图**：从鱼定村、天都镇、喇嘛庙、雪山派到大草甸、贡措海、丹霞城、锦官城，外层大地图与内层箱庭房间均走固定拓扑，并配随地界流转的日夜色阶；人物、兵器、甲衣、丹药、食材与菜品各配一套**六档四字古典雅名**（人物从「檐下灰雀」到「九天鹏举」，兵器从「铅刀一割」到「龙渊泰阿」，第六档带流光特效）。
- **自己运转的人与事**：五十四侠客、各路门派与游走江湖客各有性情、目标与恩怨网络（`factionWeb`），会在据点间真实流动、交锋与结怨。客栈、医馆、钱庄、当铺、十八据点铁匠铺、拍卖场、赌石铺乃至马车行、镖局与戏园都会随局势波动；狼曲与熊山口等走廊局势枢纽，允许玩家亲自下场斡旋或做局。
- **拒绝全知广播与市井众生冲突**：盛事、战果与远处风波不再弹出系统通告，只能亲眼目睹、听在场人提起或等熟人来信告知。撞见街头恶行不止硬打一条路——见义勇为、晓之以理、破财消灾、袖手旁观，或按性情说动旁人「借刀」出手；大世界还会爆发夺宝、摆擂、火并、劫镖四类势力冲突与车轮战，站队直接牵动各方声誉。

<div align="center">
<table>
  <tr>
    <td align="center" width="50%">
      <img src="public/art/map/qucuo.webp" alt="曲措乡川西舆图底卷" width="380" /><br />
      <b>曲措乡川西舆图底卷</b><br />
      <sub>外层固定拓扑大地图 × 据点内层箱庭</sub>
    </td>
    <td align="center" width="50%">
      <img src="public/intro-1.webp" alt="高原三溪与风马旗开场画面" width="380" /><br />
      <b>高原三溪与风马旗</b><br />
      <sub>踏入曲措乡的开场旅途</sub>
    </td>
  </tr>
</table>
</div>

### 全员独立立绘与随节气心情变换的动态换装

- **江湖所有人都有独立立绘**：拒绝文字游戏“千人一面”或默认剪影——不仅主角（多套预制形象）与说书人旁白，全江湖**常驻 NPC、五十四游走侠客、四十游方名厨、化形与兽形同伴**，乃至 **60 余类细分职业与性别的街头路人**（`public/art/passer/`）、**54 位十二路暗流恶徒**（`public/art/outlaw/`）、**十二座地宫的守关头目与行商**全部配有独立 WebP 立绘，连村口大公鸡、雪豹与偃甲傀儡都有专属形象（图鉴立绘 584/584 全覆盖）。
- **核心随从多维动态换装**（`npcArtVariant`）：元朵朵、苏唐、呼延雪、白栖雪、梅朵、余味、燕绾烟、龙汐月、夏明珠等核心随从拥有**二十四节气服、川西与民族节日服、十大心情神态与专属私密变体**（单角色数十张精修立绘）。系统在每日跨日开盘时按心境与节气落章选衣（`dawnOutfit`），**日内恒定、相邻两日永不重样**。
- **三档尺度切换与严格私密门控**：支持**常规 / 轻装（`lite`）/ `v3`** 三档立绘循环切换；所有私密变体严格绑定「当前回合真实亲密心账」，绝不在日常对话或公开场合误触串图。

<p align="center">
<img src="public/art/npc/苏唐.webp" width="58" height="58" alt="苏唐" /><img src="public/art/npc/优昙华.webp" width="58" height="58" alt="优昙华" /><img src="public/art/npc/关烧腊.webp" width="58" height="58" alt="关烧腊" /><img src="public/art/npc/冬至·琉璃灯.webp" width="58" height="58" alt="冬至·琉璃灯" /><img src="public/art/npc/呼延雪.webp" width="58" height="58" alt="呼延雪" /><img src="public/art/npc/姚香雪.webp" width="58" height="58" alt="姚香雪" /><img src="public/art/npc/处暑·苍山铃.webp" width="58" height="58" alt="处暑·苍山铃" /><img src="public/art/npc/余味.webp" width="58" height="58" alt="余味" /><img src="public/art/npc/孔膳堂.webp" width="58" height="58" alt="孔膳堂" /><img src="public/art/npc/夏至·胡旋刃.webp" width="58" height="58" alt="夏至·胡旋刃" /><img src="public/art/npc/白栖雪·大雪.webp" width="58" height="58" alt="白栖雪·大雪" /><img src="public/art/npc/尹铜锣.webp" width="58" height="58" alt="尹铜锣" /><img src="public/art/npc/大寒·北海鲸.webp" width="58" height="58" alt="大寒·北海鲸" /><img src="public/art/npc/夏明珠·清明.webp" width="58" height="58" alt="夏明珠·清明" /><br /><img src="public/art/npc/大暑·流火鞭.webp" width="58" height="58" alt="大暑·流火鞭" /><img src="public/art/npc/屈宗鲁.webp" width="58" height="58" alt="屈宗鲁" /><img src="public/art/npc/梅朵·心情_爽朗大笑.webp" width="58" height="58" alt="梅朵" /><img src="public/art/npc/大雪·天狼刃.webp" width="58" height="58" alt="大雪·天狼刃" /><img src="public/art/npc/崔大葱.webp" width="58" height="58" alt="崔大葱" /><img src="public/art/npc/寒星铳.webp" width="58" height="58" alt="寒星铳" /><img src="public/art/npc/燕绾烟·心情_狡黠.webp" width="58" height="58" alt="燕绾烟" /><img src="public/art/npc/左湘莲.webp" width="58" height="58" alt="左湘莲" /><img src="public/art/npc/寒露·惊鸿箭.webp" width="58" height="58" alt="寒露·惊鸿箭" /><img src="public/art/npc/龙汐月·心情_娇俏得意.webp" width="58" height="58" alt="龙汐月" /><img src="public/art/npc/庄雅筵.webp" width="58" height="58" alt="庄雅筵" /><img src="public/art/npc/小寒·疏影枝.webp" width="58" height="58" alt="小寒·疏影枝" /><img src="public/art/npc/苏唐·节日_冬至羊肉汤.webp" width="58" height="58" alt="苏唐·冬至" /><img src="public/art/npc/杭小荷.webp" width="58" height="58" alt="杭小荷" /><br /><img src="public/art/npc/林御膳.webp" width="58" height="58" alt="林御膳" /><img src="public/art/npc/小暑·湘妃扇.webp" width="58" height="58" alt="小暑·湘妃扇" /><img src="public/art/npc/呼延雪·心情_擦剑.webp" width="58" height="58" alt="呼延雪·擦剑" /><img src="public/art/npc/小满·浮金算.webp" width="58" height="58" alt="小满·浮金算" /><img src="public/art/npc/梁虾饺.webp" width="58" height="58" alt="梁虾饺" /><img src="public/art/npc/小雪·迦楼罗.webp" width="58" height="58" alt="小雪·迦楼罗" /><img src="public/art/npc/余味·节日_元宵·锦官灯会.webp" width="58" height="58" alt="余味·元宵" /><img src="public/art/npc/梅雪菜.webp" width="58" height="58" alt="梅雪菜" /><img src="public/art/npc/山鬼谣.webp" width="58" height="58" alt="山鬼谣" /><img src="public/art/npc/白栖雪·立春.webp" width="58" height="58" alt="白栖雪·立春" /><img src="public/art/npc/楼西湖.webp" width="58" height="58" alt="楼西湖" /><img src="public/art/npc/怒海铳.webp" width="58" height="58" alt="怒海铳" /><img src="public/art/npc/夏明珠·立夏.webp" width="58" height="58" alt="夏明珠·立夏" /><img src="public/art/npc/段拂云.webp" width="58" height="58" alt="段拂云" /><br /><img src="public/art/npc/惊蛰·丰隆环.webp" width="58" height="58" alt="惊蛰·丰隆环" /><img src="public/art/npc/汪一挑.webp" width="58" height="58" alt="汪一挑" /><img src="public/art/npc/梅朵·节日_赛马会.webp" width="58" height="58" alt="梅朵·赛马会" /><img src="public/art/npc/折多雪.webp" width="58" height="58" alt="折多雪" /><img src="public/art/npc/沈知味.webp" width="58" height="58" alt="沈知味" /><img src="public/art/npc/摩尼珠.webp" width="58" height="58" alt="摩尼珠" /><img src="public/art/npc/燕绾烟·节日_七夕·乞巧.webp" width="58" height="58" alt="燕绾烟·七夕" /><img src="public/art/npc/沙长青.webp" width="58" height="58" alt="沙长青" /><img src="public/art/npc/春分·玄鸟戟.webp" width="58" height="58" alt="春分·玄鸟戟" /><img src="public/art/npc/龙汐月·节日_火把节.webp" width="58" height="58" alt="龙汐月·火把节" /><img src="public/art/npc/滕九鼎.webp" width="58" height="58" alt="滕九鼎" /><img src="public/art/npc/曼陀罗.webp" width="58" height="58" alt="曼陀罗" /><img src="public/art/npc/苏唐·节日_花朝节.webp" width="58" height="58" alt="苏唐·花朝节" /><img src="public/art/npc/甄滋味.webp" width="58" height="58" alt="甄滋味" /><br /><img src="public/art/npc/朱明火.webp" width="58" height="58" alt="朱明火" /><img src="public/art/npc/白水晶.webp" width="58" height="58" alt="白水晶" /><img src="public/art/npc/楼兰沙.webp" width="58" height="58" alt="楼兰沙" /><img src="public/art/npc/呼延雪·节日_元宵冰灯.webp" width="58" height="58" alt="呼延雪·元宵" /><img src="public/art/npc/石守默.webp" width="58" height="58" alt="石守默" /><img src="public/art/npc/沧浪客.webp" width="58" height="58" alt="沧浪客" /><img src="public/art/npc/村口霸道大公鸡.webp" width="58" height="58" alt="村口霸道大公鸡" /><img src="public/art/npc/苏酥.webp" width="58" height="58" alt="苏酥" /><img src="public/art/npc/碧罗札.webp" width="58" height="58" alt="碧罗札" /><img src="public/art/npc/浣花针.webp" width="58" height="58" alt="浣花针" /><img src="public/art/npc/余味·心情_雀跃.webp" width="58" height="58" alt="余味·雀跃" /><img src="public/art/npc/穆云芩.webp" width="58" height="58" alt="穆云芩" /><img src="public/art/npc/浪淘沙.webp" width="58" height="58" alt="浪淘沙" /><img src="public/art/npc/白栖雪·冬至.webp" width="58" height="58" alt="白栖雪·冬至" /><br /><img src="public/art/npc/聂剁椒.webp" width="58" height="58" alt="聂剁椒" /><img src="public/art/npc/浮屠影.webp" width="58" height="58" alt="浮屠影" /><img src="public/art/npc/夏明珠·秋分.webp" width="58" height="58" alt="夏明珠·秋分" /><img src="public/art/npc/艾香柳.webp" width="58" height="58" alt="艾香柳" /><img src="public/art/npc/清明·杏雨伞.webp" width="58" height="58" alt="清明·杏雨伞" /><img src="public/art/npc/梅朵·节日_洛萨新年.webp" width="58" height="58" alt="梅朵·洛萨新年" /><img src="public/art/npc/芮阿椒.webp" width="58" height="58" alt="芮阿椒" /><img src="public/art/npc/照雪刃.webp" width="58" height="58" alt="照雪刃" /><img src="public/art/npc/燕绾烟·节日_上巳·曲水截觞.webp" width="58" height="58" alt="燕绾烟·上巳" /><img src="public/art/npc/范糖鲤.webp" width="58" height="58" alt="范糖鲤" /><img src="public/art/npc/玄冥斧.webp" width="58" height="58" alt="玄冥斧" /><img src="public/art/npc/龙汐月·节日_跳花节.webp" width="58" height="58" alt="龙汐月·跳花节" /><img src="public/art/npc/袁爆炒.webp" width="58" height="58" alt="袁爆炒" /><img src="public/art/npc/玄水盾.webp" width="58" height="58" alt="玄水盾" /><br /><img src="public/art/npc/苏唐·心情_得意讨夸.webp" width="58" height="58" alt="苏唐·得意" /><img src="public/art/npc/谭蒸鲜.webp" width="58" height="58" alt="谭蒸鲜" /><img src="public/art/npc/玄翎甲.webp" width="58" height="58" alt="玄翎甲" /><img src="public/art/npc/连佛跳.webp" width="58" height="58" alt="连佛跳" /><img src="public/art/npc/玉门霜.webp" width="58" height="58" alt="玉门霜" /><img src="public/art/npc/呼延雪·节日_初雪.webp" width="58" height="58" alt="呼延雪·初雪" /><img src="public/art/npc/邓铁勺.webp" width="58" height="58" alt="邓铁勺" /><img src="public/art/npc/琉璃瞳.webp" width="58" height="58" alt="琉璃瞳" /><img src="public/art/npc/余味·节日_冬至·羊肉汤.webp" width="58" height="58" alt="余味·冬至" /><img src="public/art/npc/郑海蛎.webp" width="58" height="58" alt="郑海蛎" /><img src="public/art/npc/瑶池玉.webp" width="58" height="58" alt="瑶池玉" /><img src="public/art/npc/白栖雪·春分.webp" width="58" height="58" alt="白栖雪·春分" /><img src="public/art/npc/郝酱肘.webp" width="58" height="58" alt="郝酱肘" /><img src="public/art/npc/白露·蒹葭露.webp" width="58" height="58" alt="白露·蒹葭露" /><br /><img src="public/art/npc/夏明珠·小雪.webp" width="58" height="58" alt="夏明珠·小雪" /><img src="public/art/npc/鄢红袖.webp" width="58" height="58" alt="鄢红袖" /><img src="public/art/npc/秋分·锦瑟摇.webp" width="58" height="58" alt="秋分·锦瑟摇" /><img src="public/art/npc/钱小菱.webp" width="58" height="58" alt="钱小菱" /><img src="public/art/npc/立冬·玄熊裘.webp" width="58" height="58" alt="立冬·玄熊裘" /><img src="public/art/npc/陈煲仔.webp" width="58" height="58" alt="陈煲仔" /><img src="public/art/npc/立夏·沧海蛟.webp" width="58" height="58" alt="立夏·沧海蛟" /><img src="public/art/npc/雷火腿.webp" width="58" height="58" alt="雷火腿" /><img src="public/art/npc/立春·折柳剑.webp" width="58" height="58" alt="立春·折柳剑" /><img src="public/art/npc/顾江南.webp" width="58" height="58" alt="顾江南" /><img src="public/art/npc/立秋·霜雁刀.webp" width="58" height="58" alt="立秋·霜雁刀" /><img src="public/art/npc/高尚汤.webp" width="58" height="58" alt="高尚汤" /><img src="public/art/npc/紧那罗.webp" width="58" height="58" alt="紧那罗" /><img src="public/art/npc/鲍红糟.webp" width="58" height="58" alt="鲍红糟" /><br /><img src="public/art/npc/苏唐·心情_馋嘴偷尝.webp" width="58" height="58" alt="苏唐·馋嘴" /><img src="public/art/npc/翠微刃.webp" width="58" height="58" alt="翠微刃" /><img src="public/art/npc/芒种·麦秋刀.webp" width="58" height="58" alt="芒种·麦秋刀" /><img src="public/art/npc/薜荔客.webp" width="58" height="58" alt="薜荔客" /><img src="public/art/npc/谷雨·雀舌刃.webp" width="58" height="58" alt="谷雨·雀舌刃" /><img src="public/art/npc/贺兰霜.webp" width="58" height="58" alt="贺兰霜" /><img src="public/art/npc/采绿谣.webp" width="58" height="58" alt="采绿谣" /><img src="public/art/npc/银羽剑.webp" width="58" height="58" alt="银羽剑" /><img src="public/art/npc/雨水·青箬笠.webp" width="58" height="58" alt="雨水·青箬笠" /><img src="public/art/npc/雪满弓.webp" width="58" height="58" alt="雪满弓" /><img src="public/art/npc/霜蹄铃.webp" width="58" height="58" alt="霜蹄铃" /><img src="public/art/npc/霜降·朔风刀.webp" width="58" height="58" alt="霜降·朔风刀" /><img src="public/art/npc/须弥客.webp" width="58" height="58" alt="须弥客" /><img src="public/art/npc/鹤鸣皋.webp" width="58" height="58" alt="鹤鸣皋" /><br />
<sub>曲措百相墙（126 幅实机纯黑底立绘拼阵：核心随从多维换装 × 五十四游走侠客 × 四十游方名厨 × 江湖众生相，悬停可看名号）</sub>
</p>

### 十二座主题地宫与多路撤离的搜打撤探险

- **十二宫一地一风貌**（`src/plugins/dungeon/`）：实装**白塔地宫、土司内库、大草甸断鞍驿、锦官鬼市、锦官蜀王秘陵、三星青铜归墟、唐门天机阁、天都迦罗玉矿、天龙蛇窟、五仙赤蜈窟、雅江沉沙坞**以及**鱼定村大集**等十二座主题副本，每座地宫配独立建筑、房型美术、敌方立绘、壁画与 **3 张专属地宫奇观 CG 卡**。
- **统一三栏外壳与真实人物隔离**：踏入格阵地宫或大型开放会场（红白喜事、跑马会期、三城厨艺大赛）时，界面无缝切入三栏副本模式——左栏显示同处人物与**单字迷雾图 / 3×3 分区图**（配十字方向键步步揭示），中栏沉浸叙事，右栏常驻战备段与带后果确认的退出开关。游走侠客进场即就地签入，绝不留分身；身处副本时外层恶行与伏击自动静默。
- **搜打撤多撤离点、机关解谜与限量调息**：每座地宫藏有 **6 条不同风貌的撤离通道**（暗渠、通风井、水闸、粮道、密道等）、**3 类主题机关解谜**（白塔经轮铜铃、三星铸炉水车、唐门弩阵水闸、鬼市账柜暗灯、五仙解瘴等）与带后果判定的**陷阱宝箱**；你可以清剿首领夺宝，也可摸到盲盒奇珍后见好就收、找撤离口带货脱身。副本内采用独立气血与**单次限两回打坐调息**。
- **本地零延迟畅玩与跨系统掉落**：十二宫分房型内置进房描写池，走格、拆机关、包扎、存档全走确定性本地逻辑，**免排队零 AI 消耗**；击败首领不仅掉落传世神兵与残图，还稳定产出**锅具谱稀有炊具**，与厨艺线形成闭环。

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <img src="public/art/white-pagoda-crypt/card-cg_baita_changelu.webp" alt="白塔地宫奇观" width="250" /><br />
      <b>白塔地宫</b><br />
      <sub>古塔经轮 · 奇观 CG</sub>
    </td>
    <td align="center" width="33%">
      <img src="public/art/grid-dungeons/jingguan_ghost_market-card-cg_guishi_andeng.webp" alt="锦官鬼市奇观" width="250" /><br />
      <b>锦官鬼市</b><br />
      <sub>暗灯死当 · 奇观 CG</sub>
    </td>
    <td align="center" width="33%">
      <img src="public/art/grid-dungeons/sanxing_bronze_abyss-card-cg_guixu_shenshu.webp" alt="三星青铜归墟奇观" width="250" /><br />
      <b>三星青铜归墟</b><br />
      <sub>青铜神树 · 奇观 CG</sub>
    </td>
  </tr>
</table>
</div>

### 并肩赴险也能同桌共食的十二位核心随从

- **十二核心随从与玩法深度联动**：实装十二位核心随从与特色同伴，自带专属特质（Perk）、四态编制、留守机制与个人支线。随从本事直接长在各系统里——带**元朵朵**逛当铺淘绝当可触发《少主真眼》，看上心头好还会当场跟你拉扯「让给她 / 护住不给」；带**苏唐**进灶房，她能当副厨打理小吃、酿酒甚至全包后厨。
- **鲜活同行与四门双打协同**：同行者会一起钻地宫、在你自家起灶时落座蹭饭，队内闲话严格区分人兽（「」只装人话，兽形与机括落成旁白）。切磋支持单挑与 **2v2 四门回合制**（出招 · 锦囊 · 易位 · 抽身/拱手），支持喂食回血、气脉相通、心火破境与倒地替补。
- **私密胜景与浪漫 CG 演出**：散落十四据点的三十二处私密胜景只对心意相通之人敞开，闲人不进，并配专属浪漫 CG 演出（支持典藏剧本与现写演绎切换，画廊回看不污染存档）。

### 当面送礼、飞鸽传书与按时赴约的人情往来

- **当面送礼与飞鸽寄礼并入人情账**（`presentPeople`、`favorLedger`）：同一间屋里的人（本房本地人、随行同伴、留守队友）一律**当面开口、当面送礼**，绝不隔空放鸽子；人不在当地时才走「寄礼 · 随信寄去」。支持四档关系赠礼与按性情回礼（出自真实家当），恩惠统一落入五类**人情账**（赠礼 / 相助 / 护持 / 救命 / 借贷，带 30 日宽限期与施恩压权，只收不还会按日回落好感）。
- **鸿雁千里的双向真实书信**（`letters/*`、`features/pigeon/`）：熟人会按笔风档案（`penProfile`）主动来信——近三日卷入事件录或手头窘迫者更易提笔，近况、借钱与盛事风声全锚定真实事件，不编造人事；正随你同行的队友自动停信停约。玩家可随时写信、附寄行囊物品或成菜，并按游戏时辰收取回音。
- **落到具体内层房的真实约定**（`rendezvousAgenda`、`letterPromises`）：信中或当面立下的**托付、赠物、同游、切磋、看货**均会落成行程约会单，写明具体**「据点 · 公共内层房」与时辰**。应约方会**提前一个时辰到场钉住**等待（带跨子夜防脱钉与驻足锁）；若爽约放鸽子，心账记怨、扣威望，刚烈或高阶人物还会寄来斥责信，往后交谈里真吃闭门羹。

### 从自家灶台到酒楼斗厨的烹饪经营与菜谱版权

> *持续打磨中：起灶全线与各类场合已贯通，当前持续细化各档菜谱数值手感、经营收益平衡与灶前叙事衔接。*

- **统一灶房外壳与六类起灶场合**：站在灶前，三栏自动重排为「灶房 × 正文 × 灶务」，顶部下拉切换**主厨、备餐、副厨、工坊、黄历**五大面板，提供做一道、吃一道、看一道三式评分。无论是**自家灶房**（同行者入座、炊烟引来熟识街坊蹭饭）、**酒楼店灶、野外便携锅野炊**，还是**盛事上席、斗厨与三城大赛、请厨差事与破庙粥棚**，全走同一套起灶逻辑。
- **食盒流通与五阶营生晋升**（`livelihood`、`renown`）：菜库并入背包成为「食盒」，成菜可战斗回气、赠人或上席，评定涵盖六档雅名（从「农家腊酒」到「只应天上」）；配合**侠 / 厨 / 商三条名号五档**与厨行**学徒 → 帮厨 → 掌勺 → 主厨 → 宗师**五阶真实晋升链（折叠出菜流水、拜师灶帮厨席次、名厨认可与斗厨胜场），并配有小屋五坊 50 门工艺与两条手把手教学线。
- **五十门厨艺功法、四十名厨与版权契约**（`cookArt`、`recipeCopyright`）：实装 50 门厨艺功法（同时作用于灶台与战斗先手/闪避/气血等属性），八大菜系 40 位游方名厨散落真实酒楼客栈等待踢馆；若遇酒楼山寨你的私房菜，可现场打假并签下**版权契约**，按菜谱分拿日结银两分红（同时存在磨合期后赖账倒闭的确定性风险）。

### 全由说书人临场演绎的支线剧情与民间委托

> *持续打磨中：任务规范与门禁骨架已成型，目前持续推进旧支线去预制台词清查与多章衔接实测调优（详见 [`docs/任务设计原则.md`](docs/任务设计原则.md)）。*

- **零预制台词与悬停抉择**：代码里绝不写死人物对白或出戏的机制术语，只保留写给说书人的**情节要点与客观门禁**；人物的每一句原话、神态与情绪转折均由说书人照人设临场现写。凡遇抉择处，局势悬停静候玩家表态，绝不替玩家拍板。
- **真做到才推得动与真实民间委托**：要找的货真在包里、要交的物真递到跟前、要做的菜真在指定灶台起锅、要请的客真端上桌或经黄历点将邀来，才算过关；需要远方人物露面时直接从名册请人到场、段完归位。告示栏每三日轮换三张**民间委托**（惩戒、取物、捎信、做饭、收账、带打、造器七类），人选与货品全从真实驻场与铺子抽取，报酬为委托人随身原物接单即押下。

### 记仇复仇的江湖宿敌与身怀重宝引来的动态截杀

- **恩怨升格、生死战与假死重逢**（`nemesis/*`）：与江湖中人结下深仇后会登入宿敌谱，开启显式「生死战」入口；部分败退宿敌会触发**假死脱身**，数日后带着伤疤弱点与更高仇恨卷土重来，并伴随确定性江湖传闻。
- **动态组队的怀璧截杀**（`nemesisAssassins`）：身怀重宝行走江湖时，截杀编队不再写死，而是综合**结怨账、宿敌谱、十二路暗流活跃度与势力涟漪**动态加权组队，开张一次落账快照、续打不重抽；若你曾对某人施下厚恩（人情账净施恩），其截杀意愿会被确定性压低直至剔出。

### 跑马联赛、当铺鉴宝与赌石锻造的市井百态

- **年度跑马会期与欢喜场**（`festival/paoma*`、`horseStable`）：按年历周期开张十二届赛季联赛，串联马厩养马、赛程排班、客栈房价波动与盘口下注；赛季满 12 届结算年度总魁，本人可亲赴鱼定土司府领取称号旗、侠名加成与首次专属的**传世金鞍**。
- **当铺绝当、3D 翻牌赌石与十八据点名匠**：逛当铺可借《少主真眼》淘绝当；赌石坊看皮壳吃**悟性**、开料吃**气运**，配 3D 翻牌与多名竞标者卡牌博弈；十八据点铁匠各有特色货架与锻造路数，拍卖场随活世界局势触发加拍与稀缺流拍品。

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <img src="public/art/building/kitchen.webp" alt="灶房起灶" width="250" /><br />
      <b>灶房起灶</b><br />
      <sub>六大场合一灶贯通</sub>
    </td>
    <td align="center" width="33%">
      <img src="public/art/building/pawn.webp" alt="当铺鉴宝" width="250" /><br />
      <b>当铺鉴宝</b><br />
      <sub>少主真眼淘绝当</sub>
    </td>
    <td align="center" width="33%">
      <img src="public/art/building/gamblestone.webp" alt="赌石坊竞标" width="250" /><br />
      <b>赌石坊竞标</b><br />
      <sub>翻牌切料博弈</sub>
    </td>
  </tr>
</table>
</div>

### 打破第四面墙的旁白攻略与角色卡自由导入

- **可攻略的全知说书人**（`narrator/*`）：点底部 `◆ 私聊旁白` 即可直接与讲故事的「她」对话（不消耗回合）。她的好感度分五档，从公式化腔调一路软化到流露心声——**好感只改变她「怎么讲」，不改变她「知道什么」**，推进至高阶将触发告白、宕机重启与「心灵之海」专属弧光。
- **角色卡自由导入与酒馆预设兼容**（`cards/*`、`prompt/*`）：支持导入外部角色卡直接作为主角开局，或经多阶段扫描清洗（锚定七维、品阶与随身物）落脚为真实江湖人物；完整兼容 SillyTavern 预设导入，采用「蓝灯常驻 / 绿灯按需触发 / 未命中灭灯」的四档挂载策略压缩上下文，并内置**全流程日志（Trace）**实时透视每回合 prompt 与系统裁决。

### 影响战斗、交易与奇遇判定的七维属性

七维属性（0–10）全部直连底层规则引擎，且**日常叙事无法随意篡改天赋**（仅重大奇遇/悟道单次至多变动 1 点，蓝档以上装备与临时餐食丹药提供可叠加加成）：

| 属性 | 核心作用（引擎真实读取处） |
| :--- | :--- |
| **根骨** | 承伤减免系数（`0.8 + 根骨×0.04`） |
| **体魄** | 与内功共同决定气血上限 |
| **身法** | 决定 2v2 团战出手先后顺序与偷窃成功率 |
| **智谋** | 商铺/当铺/金玉行购价折扣、游说与委托说服判定 |
| **魅力** | 放大好感度正增益、游说判定与自然对话投机加成 |
| **悟性** | 赌石看皮壳线索准度与学识类任务门禁 |
| **气运** | 切磋掉落率、赌石出料、赌坊/金玉行成色与 NPC 随身物品质 |

---

## 让江湖自己运转的四层动态世界架构

《天都·曲措》的动态世界并非“让大模型自由编造世界新闻”，而是一套**确定性单账驱动、按地理与认知边界投影给玩家与说书人**的多层模拟引擎：

```text
  [1. 固定地图与唯一位置]  外层大地图与内层箱庭 · 54 侠客与势力网 · 唯一在场真源与副本锁
             │
             ▼
  [2. 后台事件与人物日常]  回合/换日种子推演 · 商队劫道 · NPC 自动交锋 · 四元生活切片
             │
             ▼
  [3. 局势枢纽与建筑联动]  狼曲/熊山口走廊枢纽 · 野路子斡旋 · 全据点物价/货架/悬赏联动
             │
             ▼
  [4. 风声传播与恩怨账本]  传闻按据点扩散 · 盛事节拍与门前入席 · 心账/人情账/书信约会闭环
```

#### 第一层 · 固定地图拓扑与唯一在场位置
固定外层大地图与内层箱庭房间拓扑，登记 54 侠客、驻场群像、势力恩怨网（`factionWeb`）与 33 类建筑的生活维度（食 / 戏 / 劳 / 闲 / 养）；`ocWander` 维护唯一在场位置真源，进入副本或远地召唤均走占用锁（`dungeonOccupancy`），绝不造分身。
- *核心模块*：`worldRegistry.js` · `qucuoMap` / `innerMap` · `buildingAffordances.js` · `ocWander.js`

#### 第二层 · 随时间推进的后台事件与人物日常
随回合与换日做确定性种子推演（可重放，AI 无权直改世界态）。`evalWorld` 收敛为单一事实账本，统一驱动商队巡行、劫道断路、势力张力升级、NPC 离线自动交锋，以及人物**四元生活切片**（职业包 / 癖好 / 银囊 / 心境钩子，4 格时辰窗内恒同并严格锚定真实所在建筑）。
- *核心模块*：`worldPulse.js` · `evalWorld.js` · `conflict/tension.js` · `npcAutoBattle.js` · `npcGoals.js` · `npcPairInteraction.js`

#### 第三层 · 走廊局势枢纽与全据点建筑联动
将世界脉动实时映射为可玩的据点变化：狼曲与熊山口等**走廊局势枢纽**追踪阶段、张力、阻滞与余日，大地图亮五档严重度徽章，玩家可走第四野路子（`o_player_broker`）下场斡旋或做局；客栈、医馆、钱庄、当铺、铁匠、拍卖、赌石及马车行、镖局、赏金榜、寺院、武馆、戏园全量接入活世界，随局势动态调整物价、利率、货架、通缉榜与戏目。
- *核心模块*：`projectWorld.js` · `corridorHub.js` · `hubIntervention.js` · `buildingLens.js` · `buildingRules/*`

#### 第四层 · 传闻地理传播与恩怨人情账本
严格贯彻**玩家不全知、NPC 不穿帮**：事件录与关系册经 `dramaLedger` 译成「人名对人名」的江湖风声，只流向 `knownDistricts` 已传到的据点（目睹直陈 / 远方传闻分标）；世事盛事按节拍开张（开局前四日不开、约三日一场、白日开席），必须亲临会场门前选身份入席；配合**心账**（记具体内容与好感增减，误会说开或赔罪可划账回补）与**人情账**，形成闭环的活人际网。
- *核心模块*：`dramaLedger.js` · `npcAwareness.js` · `letters/*` · `festival/ceremonyKnowledge.js` · `memory/*` · `life/favorLedger.js`

> **统一在场与舞台节制**：左栏「此地」、人物送礼与书信页共用唯一在场口径 `presentPeople`（本房本地人 + 随行队友 + 留守队友）；在场人物的动态切片与舞台余光全部收束进共享字数预算，既喂给说书人写出细节，又不挤占正文主叙事。

---

## 大模型专心写戏与小模型专心记账的双层架构

传统 AI 文字游戏常陷入两难：全靠旗舰大模型跑，每回合又慢又贵；全换廉价模型跑，文笔干瘪、一聊天就串台。本项目采用**「大模型写正文、小模型做判断」的双层调用架构**：

- **主叙事大模型（说书人）**：专责场景描写、人物临场对白、战报润色、随机奇遇与私聊旁白。支持 **Anthropic / OpenAI 兼容 / Gemini / Vertex AI（ADC）**，默认流式输出、按**目标汉字数**精准控长，完整兼容 **SillyTavern（酒馆）预设**导入。
- **轻量小模型渠道（听意与记账）**：专责意图识别、后台心账与事实摘要（`ledger.detail`）、怨的解开判定、盛事风声判定，以及可选判官/结构化提取双调用。支持 **智谱 GLM / OpenRouter / 英伟达 NIM / 自定义 OpenAI 兼容接口**，内置免费模型一键选用与「检测可用模型」逐行实测，缺项自动安全旁路。

配合中栏**「记忆」页**（合心账、知晓、低语三类，支持「未解的怨」筛选与个人总账），系统严格维护每条事实的知情归属——谁亲眼见过、谁道听途说、谁毫不知情（例如顺手牵羊得手时不向失主泄露，禽兽不听传闻），从底层挡住“全知剧透”与“隔两回合失忆”。

---

## 三步踏入曲措乡的游玩指南

### 免安装的线上直玩与本地开发服启动

- **线上直玩（免安装，推荐）**：直接前往 **[argonmeow.online/qucuo](https://argonmeow.online/qucuo/)**，打开浏览器即可踏入曲措乡（自动跟随已评审的 `release` 稳定版本更新）。
- **本地开发服启动**：如需在本地游玩或调试代码，安装 [Node.js](https://nodejs.org/)（建议 18+）后运行：

```bash
git clone https://github.com/feihu-lgtm/qucuo.git
cd qucuo
npm install
npm run dev
```

打开终端提示的本地 `dev` 页面即可游玩。安装依赖后，Windows / macOS 用户也可以直接双击根目录的 `启动游戏.bat` 或 `启动游戏.command` 一键启动。

### 免改配置文件的网页端 API 快速接通

无需手写 `.env`。首次点击**「开始游戏」**时，开局卡片会直接引导你配置主叙事 API（服务商、密钥、模型），**点一下即测即走**——测不通会直接给出错误码、原因与修法；接通后顺着名号、形貌、七维与开局武学一路踏入曲措乡。进入游戏后，可在设置面板随时补充**小模型渠道**来降本提速。

> **隐私与存档**：纯前端模式下，你的 API Key 与存档（IndexedDB 自动存档 + 多槽位手动存档）均只保存在当前浏览器本地，不会上传第三方服务器。如需自行公网部署或解决跨域限制，可按需启用仓库自带的代理与记忆后端。

### 自然语言输入与三栏点选并行的游玩方式

- **自由输入**：直接在下方输入自然语言（如“往北走”“去灶房做道热菜”“打听山里的动静”），使用 `@人物` 可明确指定对话对象。
- **三栏点选**：左栏看同行者、在场人物与据点建筑，中栏读正文、卷宗、记忆与书信，右栏理行囊食盒、武学、行程与「此地可入」。不记指令也能全程点选畅玩。

---

## 严格分层的源码架构与仓库目录

源码按严格向下的五层架构组织（`ui → app/store → features/engine → domain/utils → infra/content`），由 ESLint 与 `scripts/ratchet.mjs` 自动守卫：

```text
qucuo/
├── src/                        # 前端主源码
│   ├── main.jsx / MudRPG.jsx   # React 入口与主界面根组件
│   ├── ui/                     # 视图层：三栏面板（panels/）、独立功能屏（screens/）、组件与样式令牌
│   │   ├── panels/dungeon/     # 地宫与开放会场三栏外壳
│   │   ├── panels/kitchen/     # 起灶统一三栏外壳（主厨/备餐/副厨/工坊/黄历面板）
│   │   └── screens/            # 首页动态舞台、创角、战斗、当铺/铁匠等建筑屏、画廊、设置与追踪器
│   ├── app/                    # 应用编排层（hooks/、calls/、runtime/、上下文构建与界面桥接）
│   ├── store/                  # 全局状态（gameStore / uiStore）与各界面只读派生视图（*View.js）
│   ├── features/               # 纯函数功能转移层（随从、建筑、活世界、书信、任务、路遇等，经 run.js 派发）
│   ├── engine/                 # 回合主循环（playTurn / runTurn）、单一 AI 网关（ports/withAI.js）与唯一落盘口（act/commitRound.js）
│   ├── plugins/                # 插件化子系统（dungeon/ 地宫与会场、kitchen/ 起灶烹饪）
│   ├── domain/                 # 确定性领域底座
│   │   ├── data/               # 世界静态数据（地图、据点、势力、随从、物品、武学、任务、活世界包）
│   │   ├── rules/              # 领域规则引擎（活世界、四门战斗、全域交涉、厨艺、随从、记忆、任务、判官）
│   │   └── invariants/         # 状态不变量与 fast-check 属性测试
│   ├── content/                # 内容注册表（据点、物品、任务、驻场群组、可授武学与小模型渠道预设）
│   ├── copy/                   # 提示词文案片段与文风规则文本
│   ├── infra/                  # 基础设施（多服务商 API/SSE、Vertex ADC、IndexedDB 存档、记忆存储、脱敏与观测）
│   ├── utils/                  # 通用工具、随机数、主题色与版本清单（version-current / version-history）
│   ├── debug/                  # 本地调试台入口（配合根目录 debug*.html）
│   └── tests/                  # 架构红线、依赖边界、零预制台词与跨模块回归守卫
├── server/                     # 可选后端服务
│   ├── llm-proxy/              # 同源 LLM CORS 反向代理（公网 BYOK 部署适配）
│   └── memory-hub/             # 独立本地记忆全文检索服务（FTS）
├── public/                     # 静态资源（全员 WebP 立绘、十二宫场景与器物、题头、动态舞台素材、音乐与字体）
├── docs/                       # 现行文档（架构指针图、任务设计原则、玩家导览与攻略；历史归档在 _archive/）
├── scripts/                    # 工程门禁与工具脚本（verifyFast / ratchet / 采样 / 发版 / 文档生成）
├── e2e/                        # 端到端测试与采样框架
├── AGENTS.md                   # 编码代理规则与架构红线
└── 启动游戏.bat / .command      # Windows / macOS 一键本地启动脚本
```

> 完整实时目录树可运行 `npm run tree` 查看；开发定位具体模块请直接查阅 [`docs/架构指针图.md`](docs/架构指针图.md)。

---

## 玩家手册、部署指南与开发者入口

### 玩家导览与攻略手册
- [据点与房间导览](docs/世界导览_据点与房间.md) — 曲措乡内外据点、建筑与风物一览
- [任务线导览](docs/世界导览_任务线.md) & [任务攻略手册](docs/任务攻略手册.md) — 支线脉络、触发与推进指引
- [路遇随机事件全集](docs/路遇随机事件全集.md) — 旅途奇遇与选项参考
- [版本更新日志](src/utils/version-history.json) — 历代版本实装与修复记录

### 公网代理与本地记忆部署指南
- [LLM 代理部署指南](docs/LLM代理部署.md) & [`server/llm-proxy`](server/llm-proxy/README.md) — 同源 CORS 代理与公网 BYOK 适配
- [本地记忆枢纽 `server/memory-hub`](server/memory-hub/README.md) — 独立全文检索记忆服务
- [ArgonMeow 部署须知](docs/argonmeow部署须知.md) — 生产发布与静态资源保留说明

### 源码红线与编码代理入口
现行口径以源码、测试与 CI 门禁为准。参与开发前请先阅读：
- [`AGENTS.md`](AGENTS.md) — 五层架构红线、单一网关/写入边界与提交流程
- [`docs/架构指针图.md`](docs/架构指针图.md) — 现行模块定位与文件指针
- [`docs/任务设计原则.md`](docs/任务设计原则.md) — 任务与叙事编写铁律
- [`docs/README.md`](docs/README.md) — 现行文档索引（历史设计稿已只读归档于 `docs/_archive/`）

```bash
npm run verify:fast   # PR 迭代快轨（schema / copy-gate / 变更 lint 与单测 / ratchet）
npm run verify        # 全量 ESLint + Vitest + Pages 生产构建（与 CI 一致）
npm run docs-gate     # 必读文档体积预算与路径指针校验
```
