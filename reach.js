'use strict';
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {ChannelType}=require('discord.js');
const {site,ids}=require('./config');
const mentions={parse:[]};
const options=[
 {label:'Make an Order',value:'orders',description:'Start a project in our Orders workspace',emoji:{id:'1576709193275154632',name:'store'}},
 {label:'Technical Support',value:'technical',description:'Development Team · existing service or technical issue',emoji:{id:'1576709367401549965',name:'support'}},
 {label:'Billing & Refunds',value:'billing',description:'Management · payments, subscriptions or refunds',emoji:{id:'1576709424695738448',name:'payment'}},
 {label:'Partnerships',value:'partnerships',description:'Management · partnerships and collaborations',emoji:{id:'1576698789174190222',name:'partnership'}},
 {label:'Careers',value:'careers',description:'Operations Team · applications and career opportunities',emoji:{id:'1576713150516961300',name:'careers'}},
 {label:'General Inquiries',value:'general',description:'Operations Team · studio and service questions',emoji:{id:'1576713199376531607',name:'documents'}}
];
const MENU_PREFIX='nx:reach:select',MENU_PLACEHOLDER='Select how we can help you';
const isMenuId=id=>typeof id==='string'&&(id===MENU_PREFIX||/^nx:reach:select:[a-f0-9]{16}$/.test(id));
const selectMenu=()=>({type:3,custom_id:MENU_PREFIX+':'+randomBytes(8).toString('hex'),placeholder:MENU_PLACEHOLDER,min_values:1,max_values:1,options:options.map(option=>({...option,default:false}))});
async function resetMenu(i){
 // Edit only the menu on the original bot message. Keep custom images, layout,
 // attachments and text intact; a new custom_id clears the client's selection.
 const message=i.message;
 if(!message?.edit||message.author?.id!==i.client?.user?.id||!message.author?.bot)return;
 let changed=false;
 const reset=raw=>{
  const component=typeof raw.toJSON==='function'?raw.toJSON():raw;
  if(component.type===3&&isMenuId(component.custom_id)){changed=true;return selectMenu()}
  if(Array.isArray(component.components))return {...component,components:component.components.map(reset)};
  if(component.type===12&&Array.isArray(component.items))return {...component,items:component.items.map(({media,description,spoiler})=>({media:{url:media.url},...(description!=null?{description}:{}),...(spoiler!=null?{spoiler}:{})}))};
  return component;
 };
 try{
  const components=message.components.map(reset);
  if(changed)await message.edit({components,allowedMentions:mentions});
 }catch(e){console.warn('Reach Us dropdown reset failed:',e.code||e.status||e.name)}
}
const command={name:'reach-us',description:'Open your private Nexora Studios support menu',type:1,integration_types:[0],contexts:[1],options:[
 {type:11,name:'top-banner',description:'Optional image for the top of this private menu'},
 {type:11,name:'bottom-banner',description:'Optional image for the bottom of this private menu'}
]};
const isDM=i=>!i.inGuild()&&i.channel?.type===ChannelType.DM;
function banner(attachment,base,files){
 if(attachment){
  try{
   const u=new URL(attachment.url||attachment.proxyURL);
   const mime=String(attachment.contentType||attachment.content_type||'').toLowerCase().split(';')[0].trim();
   const name=String(attachment.name||attachment.filename||u.pathname);
   const safeType=/^image\/(png|jpe?g|webp|gif)$/.test(mime);
   const unknownType=!mime||mime==='application/octet-stream';
   const safeExtension=/\.(png|jpe?g|webp|gif)$/i.test(name);
   const size=Number(attachment.size);
   if(u.protocol==='https:'&&!u.username&&!u.password&&['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname)&&u.pathname.startsWith('/attachments/')&&Number.isFinite(size)&&size>0&&size<=8*1024*1024&&(safeType||(unknownType&&safeExtension)))return u.href;
  }catch{}

 }
 files.push({attachment:path.join(__dirname,'assets',base),name:base});
 return 'attachment://'+base;
}
function panel(top,bottom,notice,publicPanel=false){
 const files=[],first=banner(top,'reach-us-top.webp',files),last=banner(bottom,'reach-us-bottom.png',files);

 const text=(content)=>({type:10,content});
 const gallery=(url,description)=>({type:12,items:[{media:{url},description}]});
 return {flags:32768,allowedMentions:mentions,files,components:[
  gallery(first,'Nexora Studios — Building Beyond Boundaries'),
  text('## <:support:1576709367401549965> Reach Us | Nexora Studios™\nHave a question or need assistance? Choose the appropriate department below.'),
  text('> <:bot:1576699841545764998> **Discord — Preferred Contact Method**\n> '+(publicPanel?'Select a department below and Nexora Systems will message you privately.':'Our support team assists you privately through this DM.')+'\n\n> <:documents:1576713199376531607> **Email — Formal Correspondence**\n> nexorastudioscreate@gmail.com\n\n> <:store:1576709193275154632> **[Website — Orders & Billing]('+site+'/projects)**\n> Submit orders, track progress and request refunds.'),
  text('<:security:1576699972324430026> **Security Notice**\nNexora Studios staff will never ask for your password, authentication codes, payment card details, tokens, or other sensitive information unrelated to this server. Never share these details, even with someone claiming to be staff. Ticket conversations are stored for authorized support staff.'+(notice?'\n\n**Support status:** '+notice:'')),
  gallery(last,'Nexora blue divider'),
  {type:1,components:[selectMenu()]}
 ]};
}
const link=(label,route)=>({type:2,style:5,label,url:site+route});
const orderReply=()=>({content:'All development orders are submitted and tracked on our website. Sign in to prepare your professional project brief, or browse service packages first.',components:[{type:1,components:[link('Make an order','/projects#new-order'),link('Browse services','/shop'),link('My orders','/projects')]}],allowedMentions:mentions});
const isReachChannel=i=>i.guildId===ids.guild&&i.channel?.type===ChannelType.GuildText&&(process.env.NEXORA_REACH_CHANNEL_ID?i.channelId===process.env.NEXORA_REACH_CHANNEL_ID.trim():i.channel.name==='reach-us');
function modalFor(option){return {custom_id:'nx:reach:modal:'+option.value,title:option.label,components:[{type:1,components:[{type:4,custom_id:'description',label:'Briefly describe your inquiry',style:2,min_length:20,max_length:1500,required:true,placeholder:option.value==='billing'?'Include order reference if available; never share card details.':'Tell us how we can assist you.'}]}]}}
async function deliver(send,top,bottom,publicPanel=false){
 const payload=panel(top,bottom,undefined,publicPanel);
 try{await send(payload)}catch(e){if((e.code===50035||e.status===400)&&payload.files.length<2)await send(panel(undefined,undefined,undefined,publicPanel));else throw e}
}

async function register(client){await client.rest.post('/applications/'+client.user.id+'/commands',{body:command})}
async function registerGuild(client,guildId){const {contexts,integration_types,...guildCommand}=command;return client.rest.post('/applications/'+client.user.id+'/guilds/'+guildId+'/commands',{body:{...guildCommand,description:'Leadership: publish the Reach Us menu in #reach-us'}})}
async function handle(i,open,directory){
 const cmd=i.isChatInputCommand()&&i.commandName==='reach-us';
 const menu=i.isStringSelectMenu()&&isMenuId(i.customId);
 const start=i.isButton()&&i.customId.startsWith('nx:reach:start:');
 const modal=i.isModalSubmit()&&i.customId.startsWith('nx:reach:modal:');
 if(!cmd&&!menu&&!start&&!modal)return false;
 if(cmd&&i.inGuild()){
  await i.deferReply({flags:64});
  try{
   if(!isReachChannel(i)){await i.editReply({content:'Publish this menu in the official #reach-us channel.',allowedMentions:mentions});return true}
   const member=await i.client.rest.get('/guilds/'+ids.guild+'/members/'+i.user.id);
   if(member?.user?.id!==i.user.id||!Array.isArray(member.roles)||!(i.guild?.ownerId===i.user.id||member.roles.some(r=>r===ids.founder||r===ids.executive))){await i.editReply({content:'Only the server owner, Founder or Executive Leadership may publish this panel.',allowedMentions:mentions});return true}
   await deliver(payload=>i.channel.send(payload),i.options.getAttachment('top-banner'),i.options.getAttachment('bottom-banner'),true);
   await i.editReply({content:'Reach Us published in this channel. Customers will be contacted privately when selecting a department.',allowedMentions:mentions});
  }catch(e){console.warn('Reach Us publish failed:',e.code||e.status||e.name);await i.editReply({content:'Unable to publish the menu. Check the bot can send messages and attach files in this channel.',allowedMentions:mentions}).catch(()=>{})}
  return true;
 }
 if(menu&&i.inGuild()){
  await i.deferReply({flags:64});
  try{
   if(!isReachChannel(i))throw Error('Wrong channel');
   const option=options.find(x=>x.value===i.values[0]);
   if(!option)throw Error('Invalid option');
   if(option.value==='orders')await i.user.send(orderReply());
   else await i.user.send({content:'**'+option.label+' | Nexora Studios™**\nContinue privately by selecting the button below. Your description will be visible only to authorized support staff in a private staff channel. Staff will never request passwords or sensitive credentials.',components:[{type:1,components:[{type:2,style:1,label:'Continue privately',custom_id:'nx:reach:start:'+option.value}]}],allowedMentions:mentions});
   await i.editReply({content:'Check your DMs from Nexora Systems to continue privately.',allowedMentions:mentions});
  }catch(e){await i.editReply({content:e.code===50007?'I could not DM you. Enable direct messages, or DM Nexora Systems and send ticket.':'Unable to open private support. DM Nexora Systems and send ticket.',allowedMentions:mentions}).catch(()=>{})}
  finally{if(isReachChannel(i))await resetMenu(i)}
  return true;
 }
 if(!isDM(i)){await i.reply({content:'For privacy, use this menu in a direct message with Nexora Systems.',...(i.inGuild()?{flags:64}:{}),allowedMentions:mentions});return true}
 try{
  if(cmd){await i.deferReply();await deliver(payload=>i.editReply(payload),i.options.getAttachment('top-banner'),i.options.getAttachment('bottom-banner'));return true}
  if(menu||start){
   const value=menu?i.values[0]:i.customId.split(':').at(-1),option=options.find(x=>x.value===value);
   if(!option){await i.reply({content:'Select a valid support option.',allowedMentions:mentions});return true}
   if(value==='orders'){await i.reply(orderReply());return true}
   await i.showModal(modalFor(option));return true
  }
  const cat=i.customId.split(':').at(-1);
  if(!['technical','billing','partnerships','general','careers'].includes(cat)){await i.reply({content:'Invalid support category.',allowedMentions:mentions});return true}
  await i.deferReply();
  const body=i.fields.getTextInputValue('description').trim();
  if(body.length<20||body.length>1500){await i.editReply({content:'Enter a professional description of 20–1500 characters.',allowedMentions:mentions});return true}
  const id=await open({author:i.user,id:i.id,client:i.client},cat,body);
  await i.editReply({content:'<:check:1576697921498521601> **Connected to Nexora Support**\nReference: `'+id+'`\nYour ticket is waiting to be claimed. Continue sending messages in this DM. Our team will reply here.\nSend `status` to view your ticket or `close` to close it.',components:cat==='billing'?[{type:1,components:[link('Refund requests','/projects#refunds')]}]:[],allowedMentions:mentions});
 }catch(e){
  const message=e.status===409?'You already have an open ticket. Continue sending messages in this DM.':e.status===403?'Support requires access to the official Nexora server. Contact us by email if you need help.' :'Private support is temporarily unavailable. No new ticket is confirmed. Please try again or email nexorastudioscreate@gmail.com.';
  if(i.deferred||i.replied)await i.editReply({content:message,allowedMentions:mentions}).catch(()=>{});else await i.reply({content:message,allowedMentions:mentions}).catch(()=>{});
 }finally{if(menu)await resetMenu(i)}
 return true;
}
module.exports={command,options,panel,register,registerGuild,handle,resetMenu};





