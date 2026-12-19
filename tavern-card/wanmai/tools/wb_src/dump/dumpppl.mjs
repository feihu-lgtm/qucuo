import fs from 'fs'; import path from 'path';
const out = { residents: {}, sig: {}, core: [], profiles: {}, adv: [] };
const dir = '/home/claude/qucuo/src/content/residentGroup';
for (const f of fs.readdirSync(dir)) { try { const m = await import(path.join(dir, f)); out.residents[f.replace('.js','')] = Object.values(m).find(v => Array.isArray(v)) || Object.values(m); } catch (e) { out.residents[f] = 'ERR ' + e.message; } }
const sig = await import('/home/claude/qucuo/src/domain/data/npc/npcSignatureMoves.js'); out.sig = sig.NPC_SIGNATURE_MOVES;
try { const c = await import('/home/claude/qucuo/src/domain/data/companion/coreCompanions.js'); out.core = Object.values(c).find(v => Array.isArray(v)) || []; } catch (e) { out.core = 'ERR ' + e.message; }
try { const p = await import('/home/claude/qucuo/src/domain/data/npc/companionProfiles.js'); out.profiles = p.COMPANION_PROFILES || p; } catch (e) { out.profiles = 'ERR ' + e.message; }
for (const f of ['adventurersIP.js','adventurers.js','adventurersSnowland.js']) { try { const a = await import('/home/claude/qucuo/src/domain/data/adventurers/' + f); const arr = Object.values(a).find(v => Array.isArray(v)); if (arr) out.adv.push(...arr); } catch (e) { out.adv.push('ERR ' + f + ' ' + e.message); } }
fs.writeFileSync('/tmp/ppl.json', JSON.stringify(out, null, 1));
let n = 0, withMoves = 0; const fields = new Set();
for (const [k, v] of Object.entries(out.residents)) if (Array.isArray(v)) for (const r of v) { n++; if (r && r.moves) withMoves++; Object.keys(r || {}).forEach(x => fields.add(x)); }
console.log('residents', n, 'withMoves', withMoves); console.log('fields', [...fields].join(' '));
console.log('sig', Object.keys(out.sig).length, 'core', Array.isArray(out.core) ? out.core.length : out.core, 'adv', out.adv.length);
console.log('adv fields', Object.keys(out.adv.find(a => typeof a === 'object') || {}).join(' '));
