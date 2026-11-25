/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// data/commands.json: every slash command of the four bots, in Italian and English, straight from their own definitions
// (bot/commands.mjs, ita/commands.mjs). Run by 'Publish site' (pages.yml) on every deploy, read by aion2italia.com/community.html,
// so the page lists exactly the commands the bots register — nothing to update by hand.   node scripts/commands.mjs [out]
import {writeFileSync, mkdirSync} from 'node:fs';
import {globalCommands} from '../bot/commands.mjs';
import {CMDS, BOT_OF} from '../ita/commands.mjs';
const out = process.argv[2] || 'data/commands.json';
// Mauro: global commands (English); their Italian text comes through it(). Not listed for the Italian community: the screenshot
// verification (Alberto verifies there) and /watch (its daily message is switched off).
const HIDE = /^(verify|watch$)/;
const capture = (name, desc) => ({_it: desc});
const pack = (c, it, en) => {
  const subs = (c.options || []).filter((x) => x.type === 1 || x.type === 2);
  const r = {name: c.name, it: it(c), en: en(c)};
  if (c.default_member_permissions) r.staff = true;
  if (subs.length) r.sub = subs.map((x) => pack(x, it, en));
  return r;
};
const bots = {
  mauro: globalCommands([], capture).filter((c) => !HIDE.test(c.name)).map((c) => pack(c, (x) => x._it || x.description, (x) => x.description)),
};
for (const [key, list] of Object.entries(CMDS))
  bots[BOT_OF[key]] = list.map((c) => pack(c, (x) => x.description, (x) => x.description_localizations?.['en-GB'] || x.description));
mkdirSync(out.replace(/\/[^/]+$/, ''), {recursive: true});
writeFileSync(out, JSON.stringify({updated: new Date().toISOString().slice(0, 16) + 'Z', bots}, null, 1));
console.log(out, Object.entries(bots).map(([b, L]) => `${b} ${L.length}`).join(', '));
