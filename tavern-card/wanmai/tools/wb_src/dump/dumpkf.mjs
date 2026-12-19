import { SKILL_CATALOG } from '/home/claude/qucuo/src/domain/data/kungfu/catalog/index.js';
import fs from 'fs';
fs.writeFileSync('/tmp/kf.json', JSON.stringify(SKILL_CATALOG, null, 1));
const keys = Object.keys(SKILL_CATALOG); console.log(keys.length, keys.join(' '));
const fields = new Set(); for (const k of keys) for (const s of SKILL_CATALOG[k]) Object.keys(s).forEach(f => fields.add(f));
console.log([...fields].join(' '));
let n=0; for (const k of keys) n+=SKILL_CATALOG[k].length; console.log('arts', n);
