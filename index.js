'use strict';
const {Client,GatewayIntentBits,Events,Partials}=require('discord.js');
const {ids,token,snow}=require('./config'),commands=require('./commands'),reach=require('./reach'),tickets=require('./tickets'),{createBridge}=require('./bridge');
if(!token){console.error('Missing DISCORD_BOT_TOKEN. Set it in hosting Environment.');process.exit(1)}
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.DirectMessages],partials:[Partials.Channel]});
let cache=null,bridge=null;
async function directory(force=false){
 if(!force&&cache&&cache.until>Date.now())return cache.value;
 const channel=await client.channels.fetch(ids.logs.order,{force:true});
 if(!snow(channel?.guildId))throw Error('Order Logs channel is unavailable');
 const guild=await client.guilds.fetch(channel.guildId);
 const all=await guild.roles.fetch();
 if(!all.has(ids.founder))throw Error('Exact Founder role not present in Order Logs server');
 const value={id:guild.id,roles:[...all.values()].map(r=>({id:r.id,name:r.name,position:r.position,color:r.color,managed:r.managed}))};
 cache={value,until:Date.now()+60000};return value;
}
client.once(Events.ClientReady,async ready=>{
 console.log('Nexora Systems connected as '+ready.user.tag+' ('+ready.user.id+')');
 console.log('Nexora Reach Us registration build 2026-12-23-r6; target guild '+ids.guild);
 if(ready.user.id!==ids.bot){console.error('Wrong Discord application token. Expected bot '+ids.bot+'; command registration stopped.');client.destroy();process.exitCode=1;return;}
 bridge=createBridge(client,directory);
 const registerEnabled=String(process.env.NEXORA_REGISTER_COMMANDS||'true').toLowerCase()==='true';
 if(registerEnabled){
  // The owner-confirmed guild does not depend on order-log or role lookup availability.
  try{
   const created=await reach.registerGuild(client,ids.guild);
   const registered=await client.rest.get('/applications/'+ready.user.id+'/guilds/'+ids.guild+'/commands');
   const found=registered.find(x=>x.name==='reach-us'&&x.id===created.id);
   if(!found)throw Error('Command not found after registration');
   console.log('VERIFIED /reach-us guild command: '+found.id+' on '+ids.guild);
  }catch(e){console.error('Guild /reach-us registration failed: '+(e.code||e.status||e.name)+'; '+String(e.message||'').slice(0,160))}
  try{await reach.register(client);console.log('Registered global /reach-us for bot DMs.')}catch(e){console.error('Global /reach-us registration failed: '+(e.code||e.status||e.name))}
 }else console.log('Command registration disabled by NEXORA_REGISTER_COMMANDS.');
 try{console.log('Verified private ticket category: '+await require('./ticket-routing').verifyCategory(client))}catch(e){console.warn('Ticket category not accessible:',e.code||e.status||e.message)}
 try{
  const d=await directory(true);console.log('Verified server ID: '+d.id);
  if(process.env.DISCORD_GUILD_ID&&process.env.DISCORD_GUILD_ID.trim()!==d.id)console.warn('DISCORD_GUILD_ID mismatch. Use verified server ID above in Vercel and hosting.');
  console.log('Founder role verified: '+ids.founder);
  for(const role of d.roles.sort((a,b)=>b.position-a.position))console.log(JSON.stringify(role));
  for(const [name,id] of Object.entries(ids.logs)){
   try{const channel=await client.channels.fetch(id,{force:true});console.log(name+' logs: '+(channel?.guildId===d.id?'correct server':'WRONG SERVER'))}catch(e){console.warn(name+' logs unavailable: '+(e.code||'check access'))}
  }
  if(registerEnabled){if(d.id!==ids.guild)throw Error('Verified log guild does not match expected guild');await commands.register(client,d.id);console.log('Registered staff ticket commands: /claim /reply /format /close and other server commands.')}
 }catch(e){console.error('Nexora startup verification failed: '+(e.code?'Discord API code '+e.code:e.message));}
});
client.on(Events.MessageCreate,m=>{tickets.handle(m,directory).catch(()=>console.error('Private ticket workflow unavailable.'))});
client.on(Events.InteractionCreate,i=>{(async()=>{if(await reach.handle(i,(m,category,body)=>tickets.openTicket(m,category,body,directory),directory))return;if(await require('./ticket-commands').handle(i))return;if(!await require('./loa').handle(i))await commands.handle(i,directory)})().catch(()=>console.error('Interaction failed; check command registration and permissions.'))});
client.on(Events.GuildRoleCreate,()=>{cache=null});client.on(Events.GuildRoleDelete,()=>{cache=null});client.on(Events.GuildRoleUpdate,()=>{cache=null});
client.on(Events.Error,()=>console.error('Discord client error; check hosting connectivity.'));
function shutdown(){bridge?.close();client.destroy();process.exit(0)}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
client.login(token).catch(e=>{console.error('Discord login failed: '+(e.code||'Check token and connectivity'));process.exit(1)});




