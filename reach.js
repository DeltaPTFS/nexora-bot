'use strict';
const path=require('node:path');
const {ChannelType}=require('discord.js');
const {site,ids}=require('./config');
const mentions={parse:[]};
const options=[
 {label:'Make an Order',value:'orders',description:'Start a project in our Orders workspace',emoji:{id:'1576709193275154632',name:'store'}},
 {label:'Technical Support',value:'technical',description:'Get help with an existing service or issue',emoji:{id:'1576709367401549965',name:'support'}},
 {label:'Billing & Refunds',value:'billing',description:'Ask about payments, subscriptions or refunds',emoji:{id:'1576709424695738448',name:'payment'}},
 {label:'Partnerships',value:'partnerships',description:'Discuss business opportunities and collaborations',emoji:{id:'1576698789174190222',name:'partnership'}},
 {label:'General Inquiries',value:'general',description:'Ask questions about Nexora Studios',emoji:{id:'1576713199376531607',name:'documents'}}
];
const command={name:'reach-us',description:'Open your private Nexora Studios support menu',type:1,integration_types:[0],contexts:[1],options:[
 {type:11,name:'top-banner',description:'Optional image for the top of this private menu'},
 {type:11,name:'bottom-banner',description:'Optional image for the bottom of this private menu'}
]};
const isDM=i=>!i.inGuild()&&i.channel?.type===ChannelType.DM;
function banner(attachment,base,files,defaults,label){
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
  defaults.push(label);
 }
 files.push({attachment:path.join(__dirname,'assets',base),name:base});
 return 'attachment://'+base;
}
function panel(top,bottom,notice){
 const files=[],defaults=[],first=banner(top,'reach-us-top.webp',files,defaults,'top'),last=banner(bottom,'reach-us-bottom.png',files,defaults,'bottom');
 const bannerNotice=defaults.length?' An incompatible '+defaults.join(' and ')+' banner upload was replaced with the original Nexora banner.':'';
 const text=(content)=>({type:10,content});
 const gallery=(url,description)=>({type:12,items:[{media:{url},description}]});
 return {flags:32768,allowedMentions:mentions,files,components:[{type:17,accent_color:0x0099ff,components:[
  gallery(first,'Nexora Studios — Building Beyond Boundaries'),
  text('## <:support:1576709367401549965> Reach Us | Nexora Studios™\nHave a question or need assistance? Choose the appropriate department below.'),
  text('> <:bot:1576699841545764998> **Discord — Preferred Contact Method**\n> Our support team assists you privately through this DM.\n\n> <:documents:1576713199376531607> **Email — Formal Correspondence**\n> nexorastudioscreate@gmail.com\n\n> <:store:1576709193275154632> **[Website — Orders & Billing]('+site+'/projects)**\n> Submit orders, track progress and request refunds.'),
  text('Please do not share passwords, payment card details or credentials. Ticket conversations are stored for authorized support staff.'+(notice?'\n\n**Support status:** '+notice:'')+(bannerNotice?'\n\n'+bannerNotice.trim():'')),
  gallery(last,'Nexora blue divider'),
  {type:1,components:[{type:3,custom_id:'nx:reach:select',placeholder:'Select how we can assist you',min_values:1,max_values:1,options}]}
 ]}]};
}
const link=(label,route)=>({type:2,style:5,label,url:site+route});
async function register(client){await client.rest.post('/applications/'+client.user.id+'/commands',{body:command})}
async function registerGuild(client,guildId){const {contexts,integration_types,...guildCommand}=command;return client.rest.post('/applications/'+client.user.id+'/guilds/'+guildId+'/commands',{body:guildCommand})}
async function handle(i,open,directory){
 const cmd=i.isChatInputCommand()&&i.commandName==='reach-us';
 const menu=i.isStringSelectMenu()&&i.customId==='nx:reach:select';
 const modal=i.isModalSubmit()&&i.customId.startsWith('nx:reach:modal:');
 if(!cmd&&!menu&&!modal)return false;
 if(cmd&&i.inGuild()){
  await i.deferReply({flags:64});
  try{
   if(i.guildId!==ids.guild){await i.editReply({content:'This command is restricted to the official Nexora server.',allowedMentions:mentions});return true}
   const payload=panel(i.options.getAttachment('top-banner'),i.options.getAttachment('bottom-banner'));
   try{await i.user.send(payload)}catch(e){if((e.code===50035||e.status===400)&&payload.files.length<2){await i.user.send(panel(undefined,undefined,'Custom banner could not be displayed; original banners are used.'))}else throw e}
   await i.editReply({content:'Your private Reach Us menu has been sent to your DMs. No ticket information is shared here.',allowedMentions:mentions});
  }catch(e){
   const message=e.code===50007?'I could not DM you. Enable direct messages from server members, then try again, or DM Nexora Systems directly.' :'Unable to send the private menu. DM Nexora Systems and send ticket to try again.';
   await i.editReply({content:message,allowedMentions:mentions}).catch(()=>{});
  }
  return true;
 }
 if(!isDM(i)){await i.reply({content:'For privacy, use this menu in a direct message with Nexora Systems.',...(i.inGuild()?{flags:64}:{}),allowedMentions:mentions});return true}
 try{
  if(cmd){await i.deferReply();const payload=panel(i.options.getAttachment('top-banner'),i.options.getAttachment('bottom-banner'));try{await i.editReply(payload)}catch(e){if((e.code===50035||e.status===400)&&payload.files.length<2)await i.editReply(panel(undefined,undefined,'Custom banner could not be displayed; original banners are used.'));else throw e}return true}
  if(menu){
   const value=i.values[0],option=options.find(x=>x.value===value);
   if(!option){await i.reply({content:'Select a valid support option.',allowedMentions:mentions});return true}
   if(value==='orders'){await i.reply({content:'All development orders are submitted and tracked on our website. Sign in to prepare your professional project brief, or browse service packages first.',components:[{type:1,components:[link('Make an order','/projects#new-order'),link('Browse services','/shop'),link('My orders','/projects')]}],allowedMentions:mentions});return true}
   await i.showModal({custom_id:'nx:reach:modal:'+value,title:option.label,components:[{type:1,components:[{type:4,custom_id:'description',label:'Briefly describe your inquiry',style:2,min_length:20,max_length:1500,required:true,placeholder:value==='billing'?'Include order reference if available; never share card details.':'Tell us how we can assist you.'}]}]});return true
  }
  const cat=i.customId.split(':').at(-1);
  if(!['technical','billing','partnerships','general'].includes(cat)){await i.reply({content:'Invalid support category.',allowedMentions:mentions});return true}
  await i.deferReply();
  const body=i.fields.getTextInputValue('description').trim();
  if(body.length<20||body.length>1500){await i.editReply({content:'Enter a professional description of 20–1500 characters.',allowedMentions:mentions});return true}
  const id=await open({author:i.user,id:i.id,client:i.client},cat,body);
  await i.editReply({content:'<:check:1576697921498521601> **Private ticket opened**\nReference: `'+id+'`\nContinue sending messages in this DM. Our team will reply here.\nSend `status` to view your ticket or `close` to close it.',components:cat==='billing'?[{type:1,components:[link('Refund requests','/projects#refunds')]}]:[],allowedMentions:mentions});
 }catch(e){
  const message=e.status===409?'You already have an open ticket. Continue sending messages in this DM.':e.status===403?'Support requires access to the official Nexora server. Contact us by email if you need help.' :'Private support is temporarily unavailable. No new ticket is confirmed. Please try again or email nexorastudioscreate@gmail.com.';
  if(i.deferred||i.replied)await i.editReply({content:message,allowedMentions:mentions}).catch(()=>{});else await i.reply({content:message,allowedMentions:mentions}).catch(()=>{});
 }
 return true;
}
module.exports={command,options,panel,register,registerGuild,handle};



