'use strict';
const assert=require('node:assert/strict'),Module=require('node:module');
const old=Module._load;
Module._load=function(n,...args){return n==='discord.js'?{ChannelType:{DM:1,GuildText:0}}:old.call(this,n,...args)};
process.env.NEXORA_BOT_BRIDGE_SECRET='test-only-secret-that-is-not-a-real-secret';
const reach=require('./reach'),tickets=require('./tickets');
const user={id:'123456789012345678'},client={};
const base={user,client,id:'123456789012345679',channel:{type:1},inGuild:()=>false,isChatInputCommand:()=>false,isStringSelectMenu:()=>false,isButton:()=>false,isModalSubmit:()=>false};
(async()=>{
 const panel=reach.panel();
 assert.equal(panel.flags,32768);assert.equal(panel.files.length,2);
 const list=panel.components.at(-1).components[0];
 assert.equal(list.placeholder,'Select how we can help you');assert(list.options.every(o=>o.default===false));assert.equal(list.options.length,6);assert.equal(list.options[0].label,'Make an Order');assert(list.options.some(o=>o.value==='careers'));
 assert.equal(reach.command.contexts[0],1);
 const mobile={url:'https://cdn.discordapp.com/attachments/123/456/mobile.PNG?ex=1',name:'mobile.PNG',size:100};
 const custom=reach.panel(mobile,null);assert.equal(custom.files.length,1);assert.equal(custom.components[0].items[0].media.url,mobile.url);
 const heic=reach.panel({...mobile,name:'image.heic',contentType:'image/heic'},null);assert.equal(heic.files.length,2);assert(!heic.components.some(c=>c.type===17));
 const invalid=reach.panel({url:'https://evil.invalid/x.png',name:'x.png',size:100,contentType:'image/png'},null);assert.equal(invalid.files.length,2);
 const malformed=reach.panel({url:'nope'},null);assert.equal(malformed.files.length,2);

 let reply,modal,opened=0,resetPayload,resets=0;
 const botUser={id:'1575725472220708944',bot:true};
 client.user=botUser;
 const legacy={...list,custom_id:'nx:reach:select',options:list.options.map(o=>({...o,default:o.value==='orders'}))};
 const source={author:botUser,components:[{type:17,accent_color:0x123456,components:[panel.components[0],{type:10,content:'Keep my text'},{type:1,components:[legacy]}]}],edit:async payload=>{resets++;resetPayload=payload}};
 const fresh=()=>resetPayload.components[0].components[2].components[0];

 let i={...base,isStringSelectMenu:()=>true,customId:'nx:reach:select',values:['orders'],message:source,reply:async a=>reply=a};
 assert(await reach.handle(i,()=>{throw Error('order must not open a ticket')}));
 assert(reply.components[0].components[0].url.endsWith('/projects#new-order'));
 assert.equal(resets,1);assert.equal(fresh().placeholder,'Select how we can help you');assert.notEqual(fresh().custom_id,legacy.custom_id);assert(fresh().options.every(o=>o.default===false));assert.equal(resetPayload.components[0].accent_color,0x123456);assert.equal(resetPayload.components[0].components[1].content,'Keep my text');assert.deepEqual(resetPayload.components[0].components[0],panel.components[0]);assert(!('attachments' in resetPayload));assert(!('files' in resetPayload));const firstReset=fresh().custom_id;
 i={...i,customId:firstReset,values:['technical'],showModal:async a=>modal=a};
 await reach.handle(i,()=>{});assert.equal(modal.custom_id,'nx:reach:modal:technical');assert.equal(resets,2);assert.notEqual(fresh().custom_id,firstReset);
 i={...base,isModalSubmit:()=>true,customId:modal.custom_id,fields:{getTextInputValue:()=> 'A professional support description.'},deferReply:async()=>{},editReply:async a=>reply=a};
 await reach.handle(i,async(m,c,b)=>{opened++;assert.equal(c,'technical');assert.equal(m.author.id,user.id);return 'ticket-reference';});assert.equal(opened,1);assert.match(reply.content,/ticket-reference/);
 i={...i,inGuild:()=>true,reply:async a=>reply=a};await reach.handle(i,()=>{throw Error('no guild open')});assert.match(reply.content,/direct message/);
 const calls=[];const registrationClient={user:{id:user.id},rest:{post:async (path,opts)=>calls.push({path,body:opts.body})}};
 await reach.register(registrationClient);await reach.registerGuild(registrationClient,'1563974834831097906');
 assert.deepEqual(calls[0].body.contexts,[1]);assert(!('contexts' in calls[1].body));assert.match(calls[1].path,/guilds\/1563974834831097906\/commands/);
 let sends=0,flags,dmPayload,publicPayload;
 const guildCmd={...base,client:{rest:{get:async()=>({user,roles:['1575708568110501958']})}},user:{...user,send:async payload=>{dmPayload=payload}},isChatInputCommand:()=>true,commandName:'reach-us',inGuild:()=>true,guildId:'1563974834831097906',channel:{type:0,name:'reach-us',send:async payload=>{sends++;publicPayload=payload}},options:{getAttachment:()=>null},deferReply:async o=>flags=o.flags,editReply:async a=>reply=a};
 await reach.handle(guildCmd,()=>{},async()=>({id:'1563974834831097906'}));assert.equal(sends,1);assert.equal(flags,64);assert.match(reply.content,/published/);assert(!dmPayload);assert(!publicPayload.components.some(c=>c.type===17));assert.equal(publicPayload.components[0].type,12);assert.equal(publicPayload.components.at(-2).type,12);assert.equal(publicPayload.components.at(-1).type,1);
 await reach.handle({...guildCmd,guildId:'other-guild'},()=>{});assert.equal(sends,1);assert.match(reply.content,/official #reach-us/);
 await reach.handle({...guildCmd,client:{rest:{get:async()=>({user,roles:[]})}}},()=>{});assert.equal(sends,1);assert.match(reply.content,/Leadership/);
 let attempts=0;await reach.handle({...guildCmd,options:{getAttachment:key=>key==='top-banner'?mobile:null},channel:{...guildCmd.channel,send:async payload=>{if(++attempts===1)throw Object.assign(Error('Bad form'),{code:50035});assert.equal(payload.files.length,2)}}},()=>{});assert.equal(attempts,2);
 const publicSelect={...guildCmd,client:{...guildCmd.client,user:botUser},message:source,isChatInputCommand:()=>false,isStringSelectMenu:()=>true,customId:'nx:reach:select',values:['technical']};
 await reach.handle(publicSelect,()=>{throw Error('no guild ticket')});assert.match(reply.content,/Check your DMs/);assert.equal(dmPayload.components[0].components[0].custom_id,'nx:reach:start:technical');
 await reach.handle({...base,isButton:()=>true,customId:'nx:reach:start:technical',showModal:async x=>modal=x},()=>{});assert.equal(modal.custom_id,'nx:reach:modal:technical');
 await reach.handle({...publicSelect,values:['orders']},()=>{});assert(dmPayload.components[0].components[0].url.endsWith('/projects#new-order'));
 await reach.handle({...publicSelect,user:{...user,send:async()=>{throw Object.assign(Error('DM disabled'),{code:50007})}}},()=>{});assert.match(reply.content,/Enable direct messages/);assert.equal(resets,5);
 await reach.handle({...publicSelect,guildId:'wrong'},()=>{});assert.equal(resets,5);
 await reach.resetMenu({...publicSelect,message:{...source,author:{id:'another',bot:true}}});assert.equal(resets,5);
 const msg={author:user,id:'123456789012345680',client,content:'Hello there',channel:{type:1,send:async v=>reply=v}};
 global.fetch=async()=>({ok:false,status:404,json:async()=>({error:'No open ticket. Send ticket for instructions.'})});await tickets.handle(msg,async()=>{});assert.equal(reply.flags,32768);
 global.fetch=async()=>({ok:true,json:async()=>({id:'active-ticket',assignee:null,saved:false})});await tickets.handle({...msg,author:{id:'123456789012345681'}},async()=>{});assert.equal(reply.embeds[0].title,'Message received');
 console.log('PASS: default assets, six choices, order link, modal, DM restriction, greeting menu, existing ticket reply, reset after order, modal, successful and failed DM, legacy panel preservation');
})().catch(e=>{console.error(e);process.exitCode=1});



