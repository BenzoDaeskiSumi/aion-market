/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Mauro's global slash commands (English). Used by bot/register.mjs (registration, it = () => ({})) and by scripts/commands.mjs, which reads the
// Italian descriptions through it() for aion2italia.com/community.html: a command added here shows up on the site by itself.
export function globalCommands(servers, it) {
  const server = {type: 3, name: 'server', description: 'Asmodian server (default: the one saved with /server)', ...it(null, 'Server Asmodian (predefinito: quello registrato con /server)'), required: false,
    choices: servers.filter((s) => (s.faction || 'Asmodian') === 'Asmodian').slice(0, 25).map((s) => ({name: s.name, value: String(s.id)}))};
  const commands = [
    {name: 'item', description: 'Price, charts and details of a Market item', ...it(null, 'Prezzo, grafici e info di un oggetto del Market'), options: [
      {type: 3, name: 'item', description: 'Item name (English, as in game)', ...it('oggetto', 'Nome dell’oggetto (in inglese, come in gioco)'), required: true, autocomplete: true}, server]},
    {name: 'deals', description: 'The best deals right now on materials and consumables', ...it('affari', 'I migliori affari del momento'), options: [
      {type: 3, name: 'type', description: 'What you are looking for', ...it('tipo', 'Cosa cerchi'), required: false, choices: [
        {name: 'To buy (flip)', value: 'compra'}, {name: 'To sell now', value: 'vendi'}]}, server]},
    {name: 'server', description: 'Save your server: the other commands will use it', ...it(null, 'Registra il tuo server: gli altri comandi lo useranno in automatico'), options: [
      {...server, description: 'Your Asmodian server', ...it(null, 'Il tuo server Asmodian'), required: true}]},
    {name: 'alert', description: 'Price alerts (needs a site login with Discord)', ...it('avviso', 'Avvisi di prezzo (serve l’accesso al sito con Discord)'), options: [
      {type: 1, name: 'add', description: 'Get pinged when an item reaches a price', ...it('aggiungi', 'Ti avviso quando un oggetto arriva a un prezzo'), options: [
        {type: 3, name: 'item', description: 'Item name (English)', ...it('oggetto', 'Nome dell’oggetto (in inglese)'), required: true, autocomplete: true},
        {type: 3, name: 'price', description: 'Pick a suggestion or type a price (250000, 250k, 1.5m)', ...it('prezzo', 'Scegli un suggerimento o scrivi il prezzo (250000, 250k, 1.5m)'), required: true, autocomplete: true},
        {type: 3, name: 'when', description: 'When to ping you (default: when it drops below)', ...it('quando', 'Quando avvisarti (predefinito: quando scende sotto)'), required: false, choices: [
          {name: 'Drops below the price (to buy)', value: 'below'},
          {name: 'Rises above the price (to sell)', value: 'above'}]},
        server]},
      {type: 1, name: 'list', description: 'Your alerts, with a menu to remove them', ...it('lista', 'I tuoi avvisi, con la possibilità di toglierli')}]},
    {name: 'craft', description: 'What crafting an item costs right now and whether it pays off', ...it(null, 'Quanto costa craftare un oggetto adesso e se conviene'), options: [
      {type: 3, name: 'item', description: 'Item to craft (English)', ...it('oggetto', 'Oggetto da craftare (in inglese)'), required: true, autocomplete: true}, server]},
    {name: 'help', description: 'All the bot commands explained', ...it('aiuto', 'Tutti i comandi del bot spiegati')},
    {name: 'character', description: 'EU character card: Combat Power, gear, Daevanion (official NCSOFT data)', ...it('personaggio', 'Scheda di un personaggio EU: Combat Power, equipaggiamento, Daevanion (dati ufficiali NCSOFT)'), options: [
      {type: 3, name: 'name', description: 'Character name', ...it('nome', 'Nome del personaggio (vuoto = il tuo, se l’hai collegato con /collega)'), required: false, autocomplete: true},
      {type: 3, name: 'server', description: 'EU server, to narrow the search', ...it(null, 'Server EU, per restringere la ricerca'), required: false, autocomplete: true}]},
    {name: 'compare', description: 'Two characters side by side: Combat Power, Gear Score, gear', ...it(null, 'Due personaggi a confronto: Combat Power, Gear Score, equipaggiamento'), dm_permission: false, options: [
      {type: 3, name: 'name1', description: 'First character (pick from the suggestions)', required: true, autocomplete: true},
      {type: 3, name: 'name2', description: 'Second character (pick from the suggestions)', required: true, autocomplete: true}]},
    {name: 'price-history', description: '90-day price chart of a Market item', ...it(null, 'Grafico di 90 giorni del prezzo di un oggetto del Market'), options: [
      {type: 3, name: 'item', description: 'Item name (English, as in game)', required: true, autocomplete: true}]},
    {name: 'shopping', description: 'Shopping list to craft an item, with the total cost', ...it(null, 'Lista della spesa per craftare un oggetto, con il costo totale'), options: [
      {type: 3, name: 'item', description: 'Item to craft (English)', required: true, autocomplete: true},
      {type: 4, name: 'quantity', description: 'How many (default 1)', required: false, min_value: 1, max_value: 999}]},
    {name: 'watch', description: 'Daily DM with the prices of your site favourites, on/off (boosters)'},
    {name: 'verify', description: 'Verify your character: pick it and attach a screenshot where the name is readable', dm_permission: false, options: [
      {type: 3, name: 'character', description: 'Your character: pick it from the suggestions (EU servers)', required: true, autocomplete: true},
      {type: 11, name: 'screenshot', description: 'In-game screenshot where your character name is readable', required: true}]},
    {name: 'verify-user', description: 'Moderators: link a member to their character and verify them (no screenshot needed)', default_member_permissions: '268435456', dm_permission: false, options: [
      {type: 6, name: 'user', description: 'The Discord member', required: true},
      {type: 3, name: 'character', description: 'Their character: pick it from the suggestions (EU servers)', required: true, autocomplete: true}]},
    {name: 'verify-remove', description: 'Moderators: unlink a member from their character (removes the verification)', default_member_permissions: '268435456', dm_permission: false, options: [
      {type: 6, name: 'user', description: 'The Discord member', required: true},
      {type: 5, name: 'keep_access', description: 'Keep the Marchutans role, class role and nickname (default: no, they must verify again)'}]},
    {name: 'verify-setup', description: 'Admin: turn on screenshot verification on this server (role and channels)', default_member_permissions: '32', dm_permission: false},
    {name: 'favorites', description: 'Your site favourites (log in with Discord), one at a time with arrows', ...it('preferiti', 'I tuoi preferiti del sito (accedi con Discord), uno alla volta con le frecce'), options: [
      {...server, description: 'Server (default: /server, then the one chosen on the site)', ...it(null, 'Server (predefinito: /server, poi quello scelto sul sito)')}]},
  ];
  return commands;
}
