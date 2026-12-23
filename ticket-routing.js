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
async function createStaffChannel(client,id,category){
 if(!uuid(id)||!departments[category]||category==='orders')throw Error('Invalid new support ticket');
 const channels=await ticketChannels(client);
 const existing=await findChannel(channels,id);
 if(existing)return existing.id;
 const department=departments[category];
 const channel=await channels.create({name:'ticket-'+category+'-'+id.slice(0,8),type:ChannelType.GuildText,parent:CATEGORY_ID,topic:topic(id),permissionOverwrites:permissionOverwrites(category,client.user.id),reason:'Private Nexora support ticket'});
 // Do not copy any customer message, identity or personal data into the server.
 await channel.send({content:'## <:support:1576709367401549965> New private support ticket\n<@&'+department.role+'> — **'+department.label+'**\n> **Category:** '+category+'\n> **Ticket reference:** `'+id+'`\n\nClaim and respond in a DM with Nexora Systems:\n`staff claim '+id+'`\n`staff read '+id+'`\n`staff reply '+id+' <message>`\n`staff close '+id+'`\n\nAll customer correspondence stays in DMs. Never ask for passwords or sensitive credentials.',allowedMentions:{parse:[],roles:[department.role]}});
 return channel.id;
}
async function closeStaffChannel(client,id){
 if(!uuid(id))return;
 const channels=await ticketChannels(client),channel=await findChannel(channels,id);
 if(!channel)return;
 await channel.send({content:'<:check:1576697921498521601> **Ticket closed.** Customer correspondence remains private.',allowedMentions:{parse:[]}});
 if(channel.name.startsWith('ticket-'))await channel.setName('closed-'+channel.name.slice(7),'Ticket closed; retain staff-only record');
}
module.exports={CATEGORY_ID,departments,allowedRoles,permissionOverwrites,createStaffChannel,closeStaffChannel,verifyCategory:async client=>{await ticketChannels(client);return CATEGORY_ID}};
