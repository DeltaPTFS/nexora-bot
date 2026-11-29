'use strict';
const { Client, GatewayIntentBits, Events } = require('discord.js');
const token = String(process.env.DISCORD_BOT_TOKEN || process.env.DISCORD_TOKEN || '').trim().replace(/^Bot\s+/i, '');
const founderRole = '1575708568110501958';
const orderLogs = '1576405448775438376';
if (!token) {
  console.error('Missing DISCORD_BOT_TOKEN. Set it in the hosting Environment tab, not GitHub.');
  process.exit(1);
}
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
async function verifyRoles() {
  const channel = await client.channels.fetch(orderLogs, { force: true });
  if (!channel?.guildId) throw new Error('Order Logs channel unavailable or not a guild channel.');
  const guild = await client.guilds.fetch(channel.guildId);
  const roles = await guild.roles.fetch();
  if (!roles.has(founderRole)) throw new Error('The required Founder role is not present in the Order Logs guild.');
  console.log('Nexora Discord server verified. Server ID: ' + guild.id);
  console.log('Founder role verified in server directory. Role ID: ' + founderRole);
  const configured = String(process.env.DISCORD_GUILD_ID || '').trim();
  if (configured && configured !== guild.id) console.warn('DISCORD_GUILD_ID mismatch. Correct the website and hosting settings to the verified server ID above.');
  console.log('Server role directory (' + roles.size + ' roles):');
  for (const role of [...roles.values()].sort((a,b)=>b.position-a.position)) {
    console.log(JSON.stringify({name:role.name,id:role.id,position:role.position}));
  }
}
client.once(Events.ClientReady, async ready => {
  console.log('Nexora bot connected as ' + ready.user.tag + ' (' + ready.user.id + ')');
  try { await verifyRoles(); } catch (err) {
    console.error('Role verification failed: ' + (err.code ? 'Discord API code '+err.code : 'Check bot membership, Order Logs access and Founder role.'));
  }
});
client.on(Events.Error, () => console.error('Discord client error; check hosting connectivity.'));
process.once('SIGTERM',()=>{client.destroy();process.exit(0)});
process.once('SIGINT',()=>{client.destroy();process.exit(0)});
client.login(token).catch(err=>{
  console.error('Discord login failed: '+(err.code || 'Check token and connectivity'));
  process.exit(1);
});
