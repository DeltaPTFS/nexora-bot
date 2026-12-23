'use strict';
const {ChannelType}=require('discord.js');
const {ids}=require('./config');
const CATEGORY_ID='1585397353878134804';
const departments=Object.freeze({
 general:{label:'Operations Team',role:'1575712283819245618'},
 careers:{label:'Operations Team',role:'1575712283819245618'},
 billing:{label:'Management',role:'1575710149950177341'},
 partnerships:{label:'Management',role:'1575710149950177341'},
 technical:{label:'Development Team',role:'1575711781945475183'},
 orders:{label:'Management (legacy order support)',role:'1575710149950177341'}
});
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
function allowedRoles(category){const dept=departments[category];return dept?[ids.founder,ids.executive,dept.role]:[];}
function permissionOverwrites(category,botId){
 const roles=allowedRoles(category);
 if(!roles.length||botId!==ids.bot)throw Error('Invalid ticket routing');
 const access=['ViewChannel','SendMessages','ReadMessageHistory'];
 return [{id:ids.guild,type:0,deny:['ViewChannel']},...roles.map(id=>({id,type:0,allow:access})),{id:botId,type:1,allow:access}];
}
async function ticketChannels(client){
 if(client.user?.id!==ids.bot)throw Error('Unexpected bot identity');
 const category=await client.channels.fetch(CATEGORY_ID,{force:true});
 if(category?.guildId!==ids.guild||category.type!==ChannelType.GuildCategory)throw Error('Invalid support category');
 return category.guild.channels;
}
const topic=id=>'nexora-support:'+id;
async function findChannel(channels,id){const all=await channels.fetch();return all.find(c=>c?.parentId===CATEGORY_ID&&c.type===ChannelType.GuildText&&c.topic===topic(id));}
const color=0x0099ff;
function attributed(user,title,body,fields=[]){
 const embed={title,description:String(body||'').slice(0,1500),color,fields,footer:{text:'Nexora Studios™ · Private support'},timestamp:new Date().toISOString()};
 if(user){embed.author={name:String(user.globalName||user.username||user.id).slice(0,256)};const avatar=user.displayAvatarURL?.();if(avatar)embed.author.icon_url=avatar;}
 return embed;
}
function channelInfo(channel){
 if(channel?.guildId!==ids.guild||channel.type!==ChannelType.GuildText||channel.parentId!==CATEGORY_ID)return null;
 const id=channel.topic?.startsWith('nexora-support:')?channel.topic.slice(15):null;
 const match=/^(ticket|closed)-([a-z]+)-([a-f0-9]{8})$/.exec(channel.name||'');
 if(!uuid(id)||!match||!departments[match[2]]||match[3]!==id.slice(0,8))return null;
 return {id,category:match[2],closed:match[1]==='closed'};
}
function assertPrivate(channel,category){
 const info=channelInfo(channel);if(!info||info.category!==category)throw Error('Invalid ticket channel');
 const list=channel.permissionOverwrites?.cache;
 if(!list)throw Error('Cannot verify ticket permissions');
 const permitted=new Set([...allowedRoles(category),ids.bot]);
 if(!list.get(ids.guild)?.deny.has('ViewChannel'))throw Error('Ticket channel is not private');
 for(const overwrite of list.values()){
  if(overwrite.allow.has('ViewChannel')&&!permitted.has(overwrite.id))throw Error('Unexpected ticket access');
 }
 return info;
}
async function getStaffChannel(client,id,category){
 if(!uuid(id))throw Error('Invalid ticket reference');
 const channels=await ticketChannels(client), channel=await findChannel(channels,id);
 if(!channel)return null;
 const info=channelInfo(channel);if(!info|| (category&&info.category!==category))throw Error('Ticket channel mismatch');
 assertPrivate(channel,info.category);return channel;
}
async function createStaffChannel(client,id,category,user,body){
 if(!uuid(id)||!departments[category]||category==='orders')throw Error('Invalid new support ticket');
 const channels=await ticketChannels(client);
 const existing=await findChannel(channels,id);
 if(existing){assertPrivate(existing,category);return existing.id;}
 const department=departments[category];
 const channel=await channels.create({name:'ticket-'+category+'-'+id.slice(0,8),type:ChannelType.GuildText,parent:CATEGORY_ID,topic:topic(id),permissionOverwrites:permissionOverwrites(category,client.user.id),reason:'Private Nexora support ticket'});
 assertPrivate(channel,category);
 await channel.send({content:'<@&'+department.role+'> — **'+department.label+'**',embeds:[attributed(user,'🎫 New support ticket',body||'New request.',[{name:'Customer',value:user?'`'+user.id+'`':'Unknown',inline:true},{name:'Department',value:department.label,inline:true},{name:'Ticket reference',value:'`'+id+'`'},{name:'Status',value:'Awaiting claim'},{name:'Staff controls',value:'`/claim` · `/reply` · `/format` · `/close`'}])],allowedMentions:{parse:[],roles:[department.role]}});
 return channel.id;
}
async function mirror(client,id,category,embed){
 const channel=await getStaffChannel(client,id,category);
 if(!channel)throw Error('Staff channel missing');
 await channel.send({embeds:[embed],allowedMentions:{parse:[]}});
}
async function closeStaffChannel(client,id){
 if(!uuid(id))return;
 const channel=await getStaffChannel(client,id);
 if(!channel)return;
 await channel.send({content:'<:check:1576697921498521601> **Ticket closed.** Customer correspondence remains private.',allowedMentions:{parse:[]}});
 if(channel.name.startsWith('ticket-'))await channel.setName('closed-'+channel.name.slice(7),'Ticket closed; retain staff-only record');
}
module.exports={attributed,channelInfo,assertPrivate,getStaffChannel,mirror,CATEGORY_ID,departments,allowedRoles,permissionOverwrites,createStaffChannel,closeStaffChannel,verifyCategory:async client=>{await ticketChannels(client);return CATEGORY_ID}};
