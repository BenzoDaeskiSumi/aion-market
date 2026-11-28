/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Slash commands of the Italian community's bots: verifica = Alberto, eventi = Gettulio, mod = Ciro. Italian, with English descriptions
// (Discord shows them to members whose app is in English). Used by ita/register.mjs and by scripts/commands.mjs (data/commands.json ->
// the command lists on aion2italia.com/community.html): a command added here appears on the site by itself — give it an EN line too.
export const S = 3, I = 4, B = 5, U = 6, R = 8, A = 11;
const o = (type, name, description, extra = {}) => ({type, name, description, required: true, ...extra});
const MOD = String(1n << 40n), KICK = String(1n << 1n), BAN = String(1n << 2n), MSG = String(1n << 13n), ROLES = String(1n << 28n);
const RAW = {
  verifica: [
    {name: 'verifica', description: 'Verificati: scegli il tuo personaggio e allega uno screenshot del gioco',
      options: [o(S, 'personaggio', 'Il nome del tuo personaggio (scegli dai suggerimenti)', {autocomplete: true}), o(A, 'screenshot', 'Screenshot del gioco in cui si legge il nome')]},
    {name: 'verifica-utente', description: 'Staff: verifica un membro senza screenshot', default_member_permissions: ROLES,
      options: [o(U, 'utente', 'Il membro'), o(S, 'personaggio', 'Il suo personaggio (dai suggerimenti)', {autocomplete: true})]},
    {name: 'verifica-rimuovi', description: 'Staff: togli la verifica a un membro', default_member_permissions: ROLES,
      options: [o(U, 'utente', 'Il membro'), o(B, 'tieni_accesso', 'Lascia ruoli e nick (toglie solo il collegamento al personaggio)', {required: false})]},
    {name: 'aggiorna', description: 'Aggiorna i tuoi ruoli (fazione, classe, Gear Score, Combat Power) dal sito ufficiale'},
    {name: 'gear', description: 'Equipaggiamento di un personaggio: apri un pezzo per voto, soul bind, pietre e CP (vuoto = il tuo)',
      options: [o(S, 'personaggio', 'Un altro personaggio (dai suggerimenti); vuoto = il tuo verificato', {required: false, autocomplete: true})]},
    {name: 'roll', description: 'Hai rerollato? Quanto è buono il roll, quanto era probabile e se conviene tenerlo',
      options: [o(S, 'pezzo', 'Il pezzo (i tuoi per primi)', {autocomplete: true}), o(S, 'statistica', 'La statistica uscita', {autocomplete: true}),
        o(10, 'valore', 'Il valore uscito (es. 83 o 3.8)'), o(I, 'riga', 'Quale riga sostituisce (1-6); vuoto = la tua più debole', {required: false, min_value: 1, max_value: 8}),
        o(S, 'personaggio', 'Per un altro personaggio (dai suggerimenti)', {required: false, autocomplete: true})]},
    {name: 'consiglio', description: 'Il voto di ogni pezzo e i reroll che convengono di più, da cosa usano i migliori della tua classe',
      options: [o(S, 'personaggio', 'Un altro personaggio (dai suggerimenti); vuoto = il tuo verificato', {required: false, autocomplete: true})]},
    {name: 'legione', description: 'Admin: nomina un Legion Leader, crea il ruolo della legione e apre il post nel forum', default_member_permissions: '8',
      options: [o(U, 'leader', 'Il capo della legione'), o(S, 'personaggio', 'Il suo personaggio, se non è ancora verificato (dai suggerimenti)', {required: false, autocomplete: true}),
        o(B, 'post', 'Apri/aggiorna il post nel forum legioni (sì se vuoto)', {required: false})]},
  ],
  eventi: [
    {name: 'raid', description: 'Apri una stanza da 10 per Ludra o Corroded in #ludra: chi si iscrive è taggato 1 ora e 15 min prima',
      options: [o(S, 'quando', "Es. 21:00, domani 21, sabato 21:30, 25/11 21:00 (ora italiana)"),
        o(S, 'raid', 'Quale raid (Ludra se vuoto)', {required: false, choices: [{name: 'Ludra', value: 'ludra'}, {name: 'Corroded Decontamination Facility', value: 'corroded'}]}),
        o(S, 'titolo', 'Nome della stanza (il nome del raid se vuoto)', {required: false}),
        o(S, 'note', 'Note (requisiti, punto di ritrovo…)', {required: false}), o(B, 'ping', 'Tagga Ping Ludra (sì se vuoto)', {required: false}),
        o(S, 'team', 'Team con la priorità: i suoi membri passano davanti agli altri', {required: false, autocomplete: true})]},
    {name: 'kuru', description: 'Kuru kuru! Manda la GIF del balletto'},
    {name: 'team', description: 'Staff: team di giocatori con la priorità nelle stanze dei raid', default_member_permissions: MSG, options: [
      {type: 1, name: 'crea', description: 'Crea un team', options: [o(S, 'nome', 'Nome del team')]},
      {type: 1, name: 'imposta', description: 'Componi il team in un colpo solo: una casella per posto (2 tank, 2 cleric, 2 chanter, 4 DPS)', options: [o(S, 'nome', 'Il team', {autocomplete: true}),
        ...[['tank', 'Tank'], ['tank2', '2° Tank'], ['cleric', 'Cleric'], ['cleric2', '2° Cleric'], ['chanter', 'Chanter'], ['chanter2', '2° Chanter'],
          ['dps', 'DPS'], ['dps2', '2° DPS'], ['dps3', '3° DPS'], ['dps4', '4° DPS']].map(([n, d]) => o(U, n, d, {required: false})),
        o(B, 'da_zero', 'Svuota prima il team (sì = rifallo da capo; no/vuoto = aggiungi a chi c\'è già)', {required: false})]},
      {type: 1, name: 'aggiungi', description: 'Aggiungi membri a un team (max 2 tank, 2 cleric, 2 chanter, 4 DPS)', options: [o(S, 'nome', 'Il team', {autocomplete: true}),
        o(S, 'ruolo', 'Il loro ruolo nel team', {choices: [['🛡️ Tank', 't'], ['✨ Cleric', 'c'], ['🎶 Chanter', 'ch'], ['⚔️ DPS', 'd']].map(([name, value]) => ({name, value}))}), o(U, 'utente', 'Membro'),
        ...[2, 3, 4, 5].map((n) => o(U, 'utente' + n, 'Altro membro', {required: false}))]},
      {type: 1, name: 'togli', description: 'Togli membri da un team', options: [o(S, 'nome', 'Il team', {autocomplete: true}), o(U, 'utente', 'Membro'),
        ...[2, 3, 4, 5].map((n) => o(U, 'utente' + n, 'Altro membro', {required: false}))]},
      {type: 1, name: 'lista', description: 'Vedi i team e i loro membri', options: [o(S, 'nome', 'Un team solo (tutti se vuoto)', {required: false, autocomplete: true})]},
      {type: 1, name: 'elimina', description: 'Elimina un team', options: [o(S, 'nome', 'Il team', {autocomplete: true})]}]},
  ],
  mod: [
    {name: 'avverti', description: 'Dai un avvertimento (al 3° scatta 1 ora di timeout)', default_member_permissions: MOD, options: [o(U, 'utente', 'Il membro'), o(S, 'motivo', 'Il motivo (lo riceve in privato)')]},
    {name: 'avvertimenti', description: 'Vedi gli avvertimenti di un membro', default_member_permissions: MOD, options: [o(U, 'utente', 'Il membro')]},
    {name: 'azzera-avvertimenti', description: 'Cancella gli avvertimenti di un membro', default_member_permissions: MOD, options: [o(U, 'utente', 'Il membro')]},
    {name: 'timeout', description: 'Metti un membro in timeout', default_member_permissions: MOD, options: [o(U, 'utente', 'Il membro'),
      o(S, 'durata', 'Per quanto', {choices: [['5 minuti', '5m'], ['10 minuti', '10m'], ['1 ora', '1h'], ['6 ore', '6h'], ['1 giorno', '1g'], ['3 giorni', '3g'], ['7 giorni', '7g'], ['28 giorni', '28g']].map(([name, value]) => ({name, value}))}),
      o(S, 'motivo', 'Il motivo', {required: false})]},
    {name: 'togli-timeout', description: 'Togli il timeout a un membro', default_member_permissions: MOD, options: [o(U, 'utente', 'Il membro')]},
    {name: 'kick', description: 'Espelli un membro (può rientrare)', default_member_permissions: KICK, options: [o(U, 'utente', 'Il membro'), o(S, 'motivo', 'Il motivo', {required: false})]},
    {name: 'ban', description: 'Banna un membro', default_member_permissions: BAN, options: [o(U, 'utente', 'Il membro'), o(S, 'motivo', 'Il motivo', {required: false}),
      o(I, 'cancella_giorni', 'Cancella i suoi messaggi degli ultimi N giorni (0-7)', {required: false, min_value: 0, max_value: 7})]},
    {name: 'sban', description: 'Togli un ban (serve l\'ID utente)', default_member_permissions: BAN, options: [o(S, 'id', 'ID utente'), o(S, 'motivo', 'Il motivo', {required: false})]},
    {name: 'pulisci', description: 'Cancella gli ultimi messaggi del canale', default_member_permissions: MSG, options: [o(I, 'quanti', 'Quanti (1-100)', {min_value: 1, max_value: 100}),
      o(U, 'utente', 'Solo i messaggi di questo membro', {required: false})]},
  ],
};
// English descriptions (command, or 'command sub'); max 100 characters
const EN = {
  verifica: 'Get verified: pick your character and attach an in-game screenshot',
  'verifica-utente': 'Staff: verify a member without a screenshot',
  'verifica-rimuovi': "Staff: remove a member's verification",
  aggiorna: 'Update your roles (faction, class, Gear Score, Combat Power) from the official site',
  gear: "A character's gear: open a piece for grade, soul bind, stones and CP (empty = yours)",
  roll: 'Rerolled? How good the roll is, how likely it was and whether to keep it',
  consiglio: 'The grade of every piece and the rerolls worth most, from what the best players of your class use',
  legione: "Admin: name a Legion Leader, create the legion's role and open its forum post",
  raid: 'Open a 10-player Ludra or Corroded room in #ludra: sign-ups are pinged 1 hour and 15 minutes before',
  kuru: 'Kuru kuru! Sends the dance GIF',
  team: 'Staff: player teams with priority in raid rooms',
  'team crea': 'Create a team',
  'team imposta': 'Set up the whole team at once: one box per seat (2 tank, 2 cleric, 2 chanter, 4 DPS)',
  'team aggiungi': 'Add members to a team (max 2 tank, 2 cleric, 2 chanter, 4 DPS)',
  'team togli': 'Remove members from a team',
  'team lista': 'See the teams and their members',
  'team elimina': 'Delete a team',
  avverti: 'Give a warning (the 3rd one means a 1-hour timeout)',
  avvertimenti: "See a member's warnings",
  'azzera-avvertimenti': "Clear a member's warnings",
  timeout: 'Put a member in timeout',
  'togli-timeout': "Remove a member's timeout",
  kick: 'Kick a member (they can rejoin)',
  ban: 'Ban a member',
  sban: 'Lift a ban (needs the user ID)',
  pulisci: "Delete the channel's latest messages",
};
const loc = (key, c) => (EN[key] ? {...c, description_localizations: {'en-US': EN[key], 'en-GB': EN[key]}} : c);
export const CMDS = Object.fromEntries(Object.entries(RAW).map(([bot, L]) => [bot, L.map((c) => loc(c.name, {...c,
  options: c.options && c.options.map((x) => (x.type === 1 ? loc(c.name + ' ' + x.name, x) : x))}))]));
export const BOT_OF = {verifica: 'alberto', eventi: 'gettulio', mod: 'ciro'};
