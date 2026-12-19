// 从天都·曲措仓库生成：功法谱、厨艺（厨侠名册、十一艺、拜师灶、厨艺秘籍、锅具、食材、菜谱、天烹录）、物品谱、商铺。
// 用法：node gen_data.mjs <qucuo仓库路径> <输出目录>
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const imp = p => import(pathToFileURL(path.join(Q, p)).href);
const pct = v => Math.round(v * 100) + '%';
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
function eff(o) { if (!o || typeof o !== 'object') return ''; const p = [];
  for (const [k, v] of Object.entries(o)) {
    if (v === false || v == null) continue;
    switch (k) {
      case 'atkMul': p.push(`力道是寻常兵器的${v}倍`); break;
      case 'defMul': p.push(`护体是寻常衣甲的${v}倍`); break;
      case 'sixDim': case 'sixDimTemp': p.push((k === 'sixDimTemp' ? '一时间' : '') + Object.entries(v).map(([a, b]) => `${a}${b > 0 ? '+' : ''}${b}`).join('、')); break;
      case 'buffDuration': break;
      case 'hpRestore': p.push(`回${pct(v)}气血`); break;
      case 'energyRestore': p.push(`回${v * 3}点内力`); break;
      case 'dispel': case 'dispelSelf': p.push('逼出毒伤、解开穴道'); break;
      case 'applyStatus': { const nm = typeof v === 'string' ? v : v.name; const ch = typeof v === 'string' ? (o.statusChance || 0) : (v.chance || 0); p.push(`${Math.round(ch * 10)}成令对手${nm}`); break; }
      case 'statusChance': break;
      case 'applyMark': p.push(`打中积${v.stacks || 1}道${v.name || '内伤'}`); break;
      case 'applyMarkChance': p.push(`积伤的把握${Math.round(v * 10)}成`); break;
      case 'forceFirst': p.push('必定先手'); break;
      case 'forceCrit': p.push('必出重手'); break;
      case 'ignoreDefense': p.push('无视护体'); break;
      case 'ignoreDefenseRatio': case 'ignoreDefensePartialImmune': p.push(`破去对手${typeof v === 'number' ? pct(v) : '部分'}护体`); break;
      case 'freezeEnergyRecovery': p.push('令对手一时回不了气'); break;
      case 'immuneControl': p.push('不受点穴擒拿'); break;
      case 'onCounterSuccessEnergyGain': p.push(`格挡得手回${v * 3}点内力`); break;
      case 'onCounterSuccessDamageRatio': p.push(`格挡得手还以${pct(v)}来力`); break;
      case 'afterCounterBonus': p.push(`格挡后紧跟一招再重${pct(v)}`); break;
      case 'nextAttackBonus': p.push(`下一招重${pct(v)}`); break;
      case 'lowHpBonus': p.push('气血越低打得越重'); break;
      case 'highHpBonus': p.push('气血充盈时打得更重'); break;
      case 'enemyCostPenalty': p.push(`对手${v.turns || ''}回合内每招多耗${(v.value || 0) * 3}点内力`); break;
      case 'doubleReflectDamage': p.push('反震加倍'); break;
      case 'nullifyStatusOnHit': p.push('打中即破对手正在运的招'); break;
      case 'confuseChance': p.push(`${Math.round(v * 10)}成乱其心神`); break;
      case 'insight': p.push('看破对手下一招'); break;
      case 'discount': if (typeof v === 'number') p.push(`买东西便宜${pct(v)}`); break;
      case 'passiveBonus': { const PB = { maxHp: '气血上限', maxEnergy: '内力上限', atk: '攻', def: '防', hpRegen: '回血', energyRegen: '回气', crit: '重手几率', dodge: '闪避', counter: '格挡反击' }; p.push('常驻加成：' + (typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${PB[a] || a}${typeof b === 'number' && b < 1 ? '+' + pct(b) : '+' + b}`).join('、') : v)); break; }
      case 'effect': case 'consumable': { const s = eff(v); if (s) p.push(s); break; }
      default: break;
    }
  }
  return p.join('，');
}
const effItem = x => eff({ atkMul: x.atkMul, defMul: x.defMul, sixDim: x.sixDim, effect: x.effect, consumable: x.consumable });
const CAT = { weapon: '兵刃', armor: '护甲', accessory: '饰品', misc: '杂物', food: '菜肴' };
const out = (name, arr) => { fs.writeFileSync(path.join(OUT, name), JSON.stringify(arr, null, 0)); console.log(name, arr.length); };
const chunk = (arr, n) => { const r = []; for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n)); return r; };

// 一、功法谱
const { SKILL_CATALOG } = await imp('src/domain/data/kungfu/catalog/index.js');
const kfEntries = [];
for (const [sect, arts] of Object.entries(SKILL_CATALOG)) {
  const lines = arts.map(a => { const fx = eff(Object.fromEntries(Object.entries(a).filter(([k]) => !['id', 'name', 'type', 'quality', 'price', 'moveType', 'unlock', 'desc'].includes(k))));
    return `- ${a.name}｜${a.quality}｜${a.type}${a.moveType ? '·' + a.moveType : ''}｜学费${a.price}两｜门槛：${clean(a.unlock && a.unlock.note) || '无'}${fx ? '｜效果：' + fx : ''}\n  ${clean(a.desc)}`; });
  kfEntries.push({ group: '17_功法谱', title: `${sect}功法谱`, keys: [sect + '功法', sect + '武学', sect + '练武', sect + '武馆', sect + '学艺', '拜师' + sect, sect + '派功法'],
    body: `<${sect}功法谱>\n在${sect}能学到的武学共${arts.length}门。交够学费、达到门槛，在练武场或向师父求学，练过才算习得，习得后照「武学习得」的规矩写进功法或临阵招式。\n${lines.join('\n')}\n</${sect}功法谱>` });
}
kfEntries.push({ group: '17_功法谱', title: '练武场一览', constant: true, body: `这些地方设有练武场或能求学武艺：${Object.keys(SKILL_CATALOG).join('、')}。玩家问起某处能学什么武学时，对应的功法谱会自动送出。` });
kfEntries.push({ group: '17_功法谱', title: '武学习得', constant: true, body: `武学有五条来路。拜师求学：在各家练武场或向门中师父交学费求学，门槛写在各家功法谱里（多是该势力的声誉到某一档，或已拜入门下），求学后要在正文里实打实练过才算习得，习得的门类是招式时记进临阵招式，是内功、轻功、心法时记进功法、阶段从依样比划起。秘籍研读：得到秘籍后按功法记入，悟性越高进境越快。观摩偷学：交手中见过的招，眼功高、悟性高的人可以照着比划，只学到七八分，阶段从依样比划起，不经授受被原主发现会结怨。修为点：升级得到的修为点可以加在七维或十七功上，一点加一，在状态栏里直接加，也可以在正文里说明用在何处。自悟：绝学与意境按觉醒检测的规矩生成。\n\n功法的六个阶段是依样比划、招熟势顺、劲透梢节、意到力随、随手成招、无招可寻。每往上一档，都要正文里写出一次突破的契机：苦练、名师点拨、生死交手或心境顿悟，不按时间自动升。各家功法谱只在玩家提到该势力的练武场、学武或功法时送出，平时不占位置。` });
out('batch_17.json', kfEntries);

// 二、厨艺
const cat = await imp('src/domain/data/items/catalog.js');
const { CHEF_ROSTER, PIN_TIERS } = await imp('src/domain/rules/kitchen/chefRoster.js');
const { ALL_CULINARY_MANUALS } = await imp('src/domain/rules/kitchen/culinaryManuals.js');
const arts = await imp('src/domain/rules/kitchen/culinaryArts.js');
const cook = [];
cook.push({ group: '18_厨艺', title: '厨侠名册', keys: ['厨侠', '踢馆', '鱼尾银簪', '名厨'], body: '<厨侠名册>\n川西有名有姓的厨侠，各有拿手的锅、味型与技法；与之比厨艺叫踢馆，评的是菜品，赢了可得名声、菜谱或线索。品馔名家给菜打分，按分数赏鱼尾银簪：' + (PIN_TIERS || []).map(t => `${t.score}分以上${t.label}`).join('，') + '。\n' + CHEF_ROSTER.map(c => `- ${c.name}${c.epithet ? '（' + c.epithet + '）' : ''}｜${c.faction || ''}｜常在${(c.districts || []).join('、')}${c.roaming ? '，四处游走' : ''}｜锅具${c.cookware || '不挑'}｜味型${(c.flavors || []).join('、')}｜技法${(c.techniques || []).join('、')}｜功夫${[...(c.dims || []), ...(c.arts || [])].join('、')}｜${clean(c.role)}${c.hook ? '｜' + clean(c.hook) : ''}`).join('\n') + '\n</厨侠名册>' });
const MC = arts.MASTER_CHEFS || [], CK = arts.CHECK_KEYS || [], AK = arts.CULINARY_ART_KEYS || [], PR = arts.PROMOTION_REQS || {};
cook.push({ group: '18_厨艺', title: '厨中十一艺与拜师灶', constant: true, body: `厨艺分十一艺：${AK.join('、')}，各艺通着十七功，刀法好片得快，内功深守得住火。做菜与江湖往来另有五种检定：${CK.join('、')}，在正文里遇到需要见识、口才、眼力、赌运或胆量的关口时按七维与历练判定。\n\n能拜师学艺的灶有${MC.length}处：${MC.map(m => `${m.district}的${m.place}，${m.master ? '师父是' + m.master : '没有固定师父，靠在楼里出菜自己领悟'}，学成得${m.giftArt}一艺`).join('；')}。拜师要先替师父办事或在灶上帮厨，帮厨的席数够了才肯传艺。厨阶从学徒、帮厨、掌勺、主厨到宗师，晋升要帮厨满${PR.helpedSessions}席、刀工练到${PR.knifeArtMin}、独立出菜${PR.independentDishes}道且平均评分到${PR.dishAvgScore}，厨名声望到${PR.renownForGrandmaster}方能称宗师，在正文里写出当众证明手艺的那一场才升阶。` });
for (const [i, part] of chunk(ALL_CULINARY_MANUALS, 15).entries()) cook.push({ group: '18_厨艺', title: `厨艺秘籍·其${i + 1}`, keys: part.map(m => m.name), body: '<厨艺秘籍>\n' + part.map(m => `- ${m.name}｜${m.quality}｜${m.group}｜得自：${clean(m.source)}｜${clean(m.desc)}`).join('\n') + '\n</厨艺秘籍>' });
const cw = cat.COOKWARE_GOODS || [];
cook.push({ group: '18_厨艺', title: '锅具谱', keys: ['锅具', ...cw.map(x => x.name)], body: '<锅具谱>\n' + cw.map(x => `- ${x.name}｜${x.quality}｜${(x.tags || []).join('、')}｜${clean(x.desc)}`).join('\n') + '\n</锅具谱>' });
const ing = cat.INGREDIENT_GOODS || [];
for (const [i, part] of chunk(ing, 25).entries()) cook.push({ group: '18_厨艺', title: `食材谱·其${i + 1}`, keys: part.map(x => x.name), body: '<食材>\n' + part.map(x => `- ${x.name}｜${x.quality}｜${(x.tags || []).filter(t => !/^[A-Z_]+$/.test(t)).join('、')}${x.freshnessDays ? '｜放' + x.freshnessDays + '日就不新鲜' : ''}${x.basePrice ? '｜约' + x.basePrice + '两' : ''}｜${clean(x.desc)}`).join('\n') + '\n</食材>' });
const rec = cat.RECIPE_GOODS || []; const byReg = {};
for (const r of rec) { const reg = r.region || ((r.tags || []).find(t => /^[A-Z_]+$/.test(t))) || '川西'; (byReg[reg] = byReg[reg] || []).push(r); }
const REG = {}; for (const [reg, arr] of Object.entries(byReg)) { const m = (arr.find(x => /风土名肴/.test(x.desc || '')) || {}).desc?.match(/^(.+?)风土名肴/); REG[reg] = m ? m[1].replace(/区$/, '') : reg; }
for (const [reg, arr] of Object.entries(byReg)) for (const [i, part] of chunk(arr, 25).entries()) cook.push({ group: '18_厨艺', title: `菜谱·${REG[reg] || reg}·其${i + 1}`, keys: part.map(x => x.name), body: '<菜谱>\n' + part.map(x => `- ${x.name}｜${x.quality}｜${eff(x.consumable) || ''}｜${clean(x.desc)}`).join('\n') + '\n</菜谱>' });
const tome = (await imp('src/content/item/heavenlyTome.js')).default.item;
// 三江天烹录改由 batch_25 的九份残篇条目承担
// cook.push({ group: '18_厨艺', title: '三江天烹录', keys: ['三江天烹录', '天烹录', '蜀卷', '藏卷', '滇卷'], body: '<三江天烹录>\n镇世奇书，前朝厨道大宗师手迹，全天下只此三卷，不在任何铺子、掉落和礼物里出现，转手只经剧情里真实发生的事；借阅抄录不会多出一卷。\n' + Object.values(tome).map(t => `- ${t.name}｜${clean(t.desc)}`).join('\n') + '\n余味持《蜀卷》的线索。三卷各配一门武功，蜀卷配庖丁游刃诀，藏卷配雪鼎燃阳功，滇卷配百草拈花经，三卷合一可悟天烹归元诀。\n</三江天烹录>' });
out('batch_18.json', cook);

// 三、物品谱
const items = []; const skip = new Set(['CATALOG', 'RECIPE_GOODS', 'RECIPE_GOODS_1', 'RECIPE_GOODS_2', 'RECIPE_GOODS_ZHONGYUAN', 'INGREDIENT_GOODS', 'INGREDIENT_GOODS_1', 'INGREDIENT_GOODS_2', 'INGREDIENT_GOODS_ZHONGYUAN', 'COOKWARE_GOODS']);
const LAB = { WEAPONS: '兵刃', ARMORS: '护甲', ACCESSORIES: '饰品', LEGENDARY: '传说兵器', DIVINE_ARMS: '神兵', SUNDRIES: '杂物药材', JADE_WARES: '玉器', BAIHUA_GOODS: '百花门货', BROTHEL_BM_GOODS: '花池暗市货', CELLAR_WINE_GOODS: '酒窖酒', FEIHU_GOODS: '陈飞狐随身物', HERO54_GOODS: '江湖客随身物', LAMA_GOODS: '喇嘛庙货', PAOMA_GOODS: '跑马集市货', QINGCHENG_QUEST: '青城信物', RESIDENT_FILL_GOODS: '常驻随身物', SNOWLAND_SECTS_GOODS: '雪域门派货', STANDARD_ACCESSORIES: '制式饰品', STANDARD_ARMORS: '制式护甲', STANDARD_WEAPONS: '制式兵刃', SUPPLEMENT_WEAPONS: '乡间兵刃', TANGMEN_GOODS: '唐门货', TIANLONG_BABU: '天龙八部众兵刃', TUSI_GOODS: '土司府货', WUXIAN_GOODS: '五仙教货', XUESHAN_GOODS: '雪山派货', YUDING_GOODS: '鱼定村货', YUQUAN_GOODS: '玉泉寨货' };
const NSFW = /后庭|玉塞|春药|媚药|淫|房中/;
const seen = new Set();
for (const [k, arr] of Object.entries(cat)) { if (!Array.isArray(arr) || skip.has(k) || arr.length < 3) continue;
  const list = arr.filter(x => x && x.name && !seen.has(x.name) && !NSFW.test(x.name + (x.desc || ''))); list.forEach(x => seen.add(x.name)); if (!list.length) continue;
  for (const [i, part] of chunk(list, 25).entries()) items.push({ group: '19_物品', title: `${LAB[k] || '杂项物件'}·其${i + 1}`, keys: part.map(x => x.name), body: '<物品>\n' + part.map(x => `- ${x.name}｜${x.quality}｜${CAT[x.category] || x.category}${effItem(x) ? '｜' + effItem(x) : ''}｜${clean(x.desc)}`).join('\n') + '\n</物品>' }); }
items.push({ group: '19_物品', title: '物品品阶', constant: true, body: '物品分六档品阶，颜色从白、绿、蓝、紫、橙到红。兵刃另有雅名，依次是铅刀一割、金就砺利、其利断金、干将莫邪、湛卢纯钧、龙渊泰阿；杂物依次是他山之石、如琢如磨、追琢其章、金玉其相、报之琼琚、锡尔介圭。世界书物品谱里有的物件，名称、品阶、效果和来历都照谱上写，不要另编；谱上没有的才由正文现编，品阶要和来路相称。神兵与三江天烹录全图唯一，只经剧情转手。' });
out('batch_19.json', items);

// 四、商铺
const shopMods = ['shopCatalogSmithy', 'shopCatalogBlackMarket', 'shopCatalogSnowland', 'qucuoShops']; const shops = [];
for (const f of shopMods) { const m = await imp('src/domain/data/shops/' + f + '.js'); for (const [k, v] of Object.entries(m)) { if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
  for (const [name, s] of Object.entries(v)) { if (!s || !Array.isArray(s.items)) continue; if (shops.some(x => x.title === `商铺·${name}`)) continue; const its = s.items.filter(x => !NSFW.test(x.name || ''));
    shops.push({ group: '20_商铺', title: `商铺·${name}`, keys: [name], body: `<${name}>\n${s.district ? '在' + s.district + '。' : ''}${f.includes('Smithy') ? '铁匠铺，可打造与修补兵器。' : f.includes('Black') ? '黑市，卖价是寻常的' + (s.sellCoef || 1.5) + '倍，要信物才进得去。' : ''}货架上有：${its.map(x => `${x.name}（${x.quality}·${CAT[x.category] || x.category}）`).join('、')}。物件的效果和来历以物品谱为准。\n</${name}>` }); } } }
out('batch_20.json', shops);
