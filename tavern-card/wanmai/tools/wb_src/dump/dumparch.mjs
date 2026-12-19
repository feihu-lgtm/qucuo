import { MOVE_ARCHETYPES, resolveArchetype } from '/home/claude/qucuo/src/domain/rules/combat/moveArchetypes.js';
import fs from 'fs';
const out = {}; for (const k of Object.keys(MOVE_ARCHETYPES)) { out[k] = { type: MOVE_ARCHETYPES[k].type, tiers: [0,1,2,3,4,5].map(c => resolveArchetype(k, c)) }; }
fs.writeFileSync('/tmp/arch.json', JSON.stringify(out, null, 1)); console.log(Object.keys(out).join(' '));
const keys = new Set(); for (const a of Object.values(out)) for (const t of a.tiers) Object.keys(t).forEach(x => keys.add(x)); console.log([...keys].join(' '));
