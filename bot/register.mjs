/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Registers the slash commands. Run by .github/workflows/bot.yml with DISCORD_TOKEN and DISCORD_APP_ID.
import {readFileSync} from 'node:fs';
import {globalCommands} from './commands.mjs';
// the market data lives on the 'data' branch, published with the site
let servers;
try { servers = JSON.parse(readFileSync(new URL('../data/servers.json', import.meta.url))); }
catch { servers = await (await fetch('https://benzodaeskisumi.github.io/aion-market/data/servers.json')).json(); }
// Global commands are in ENGLISH for everyone. The Worker maps the English names back to its internal Italian ones (toItalianNames in bot/src/index.js).
// 1 Nov 2026: English only for everyone (the user asked); the Italian localizations are switched off but kept in the code.
const it = () => ({});
const commands = globalCommands(servers, it);
// Legione-only commands (Italian): registered on the Legione guild only, so they no longer show up on MarchutanEU or the art server
const legionCommands = [
  {name: 'avvisi-canale', description: 'Admin: gli avvisi di prezzo arriveranno in questo canale', default_member_permissions: '32', dm_permission: false},
  {name: 'statistiche', description: 'Admin: visite al sito negli ultimi 7 giorni (anonime)', default_member_permissions: '32', dm_permission: false},
  {name: 'chisiamo', description: 'Mauro, chi siamo?'},
  {name: 'collega', description: 'Collega il tuo personaggio al tuo account Discord (soprannome e ruolo di classe automatici)', dm_permission: false, options: [
    {type: 3, name: 'personaggio', description: 'Il tuo personaggio: sceglilo dai suggerimenti (mostrano server e classe)', required: true, autocomplete: true},
    {type: 3, name: 'server', description: 'Server EU, per restringere la ricerca (scegli prima questo)', required: false, autocomplete: true},
    {type: 6, name: 'utente', description: 'Solo admin: collega il personaggio di questo utente', required: false}]},
  {name: 'scollega', description: 'Scollega il tuo personaggio dal tuo account Discord', dm_permission: false, options: [
    {type: 6, name: 'utente', description: 'Solo admin: scollega il personaggio di questo utente', required: false}]},
  {name: 'legione', description: 'I membri della Legione (in gioco) collegati con /collega, in ordine di Combat Power', dm_permission: false},
  {name: 'raid', description: 'Organizza un raid: iscrizioni Tank / Healer / DPS e promemoria 15 minuti prima', dm_permission: false, options: [
    {type: 3, name: 'titolo', description: 'Cosa si fa (es. Nahma, Dungeon X, Assedio)', required: true, max_length: 80},
    {type: 3, name: 'quando', description: 'Ora italiana: 21:00 · domani 21 · sabato 21:30 · 25/10 21:00', required: true},
    {type: 4, name: 'posti', description: 'Quanti posti (predefinito 8)', required: false, min_value: 1, max_value: 40},
    {type: 8, name: 'ruolo', description: 'Ruolo da taggare quando pubblico il raid (es. Dungeon e Raid)', required: false},
    {type: 3, name: 'note', description: 'Requisiti o dettagli (CP minimo, punto di ritrovo…)', required: false, max_length: 300}]},
];
const {DISCORD_TOKEN, DISCORD_APP_ID} = process.env;
// 18 Nov (the user asked): the screenshot verification is a MarchutanEU guild command only, so it no longer shows in the Italian community (Alberto verifies there)
const VERIFY = commands.filter((c) => c.name.startsWith('verify'));
const r = await fetch(`https://discord.com/api/v10/applications/${DISCORD_APP_ID}/commands`, {
  method: 'PUT', headers: {Authorization: `Bot ${DISCORD_TOKEN}`, 'Content-Type': 'application/json'}, body: JSON.stringify(commands.filter((c) => !c.name.startsWith('verify')))});
console.log('register commands:', r.status, r.ok ? 'ok' : await r.text());
if (!r.ok) process.exit(1);
const LEGIONE_GUILD = '1553398446524731435';
const r2 = await fetch(`https://discord.com/api/v10/applications/${DISCORD_APP_ID}/guilds/${LEGIONE_GUILD}/commands`, {
  method: 'PUT', headers: {Authorization: `Bot ${DISCORD_TOKEN}`, 'Content-Type': 'application/json'}, body: JSON.stringify([{name: 'statistiche', description: 'Admin: visite al sito del Market (nostro contatore + Cloudflare)', default_member_permissions: '8', dm_permission: false}])});     // 22 Nov: only /statistiche back (admins). 11 Nov: Legione server rebuilt as the Italian community, its commands now belong to Alberto/Fabrizio/Marcello
console.log('register Legione commands:', r2.status, r2.ok ? 'ok' : await r2.text());
if (!r2.ok) process.exit(1);
// MarchutanEU-only commands (1 Nov)
const meuCommands = [{name: 'refresh', description: 'Update your Gear Score role from the official Aion 2 armory', dm_permission: false},
  {name: 'top', description: 'Verified members ranked by Gear Score or Combat Power', dm_permission: false, options: [
    {type: 3, name: 'by', description: 'Ranking (default: Gear Score)', required: false, choices: [{name: 'Gear Score', value: 'gs'}, {name: 'Combat Power', value: 'cp'}]}]},
  {name: 'whois', description: "A member's verified character", dm_permission: false, options: [{type: 6, name: 'user', description: 'The member', required: true}]}, ...VERIFY];
const r3 = await fetch(`https://discord.com/api/v10/applications/${DISCORD_APP_ID}/guilds/1564968231410864160/commands`, {
  method: 'PUT', headers: {Authorization: `Bot ${DISCORD_TOKEN}`, 'Content-Type': 'application/json'}, body: JSON.stringify(meuCommands)});
console.log('register MarchutanEU commands:', r3.status, r3.ok ? 'ok' : await r3.text());
if (!r3.ok) process.exit(1);
// copyright in the bot's profile ('About me'), added once after whatever description it already has
{
  const H = {Authorization: `Bot ${DISCORD_TOKEN}`, 'Content-Type': 'application/json'}, NOTE = '© 2026 BenzoDaeskiSumi · All rights reserved. Original bot: do not copy.';
  const app = await (await fetch('https://discord.com/api/v10/applications/@me', {headers: H})).json().catch(() => ({}));
  if (app.id && !(app.description || '').includes('©')) {
    const r4 = await fetch('https://discord.com/api/v10/applications/@me', {method: 'PATCH', headers: H, body: JSON.stringify({description: ((app.description ? app.description + '\n\n' : '') + NOTE).slice(0, 400)})});
    console.log('profile copyright:', r4.status);
  }
}
