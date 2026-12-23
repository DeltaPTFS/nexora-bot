'use strict';
const assert=require('node:assert/strict'),Module=require('node:module'),old=Module._load;
const {ids}=require('./config');
const id='12345678-1234-1234-1234-123456789abc',user={id:'123456789012345678',username:'Agent',displayAvatarURL:()=> 'https://cdn.discordapp.com/agent.png'};
let calls=[],dms=[],mirrors=[],closed=0,replies=[],roles=['1575712283819245618'];
const channel={id:'channel',guildId:ids.guild,parentId:'1585397353878134804',type:0,name:'ticket-careers-12345678',topic:'nexora-support:'+id};
Module._load=function(n,...args){
 if(n==='discord.js')return {ChannelType:{GuildText:0,GuildCategory:4}};
 if(n==='./tickets')return {call:async(m,action,extra)=>{calls.push({action,extra});return {recipient:'123456789012345679',id,body:extra.body,messageId:m.id}},dm:async(...v)=>{dms.push(v);return true},closeNotice:async()=>closed++};
 return old.call(this,n,...args);
};
const routing=require('./ticket-routing');routing.getStaffChannel=async()=>channel;routing.mirror=async(...v)=>mirrors.push(v);
const commands=require('./ticket-commands');
const base={isChatInputCommand:()=>true,inGuild:()=>true,channel,channelId:channel.id,user,id:'123456789012345680',client:{rest:{get:async()=>({user,roles})}},deferReply:async()=>{},editReply:async x=>replies.push(x),options:{getString:(name)=>({message:'A private response.',reason:'Resolved',template:'ticket-review'}[name])}};
(async()=>{
 assert(await commands.handle({...base,commandName:'claim'}));assert.equal(calls[0].action,'claim');assert.match(dms[0][2],/claimed/);assert.equal(mirrors[0][3].author.icon_url,user.displayAvatarURL());
 assert(await commands.handle({...base,commandName:'reply'}));assert.equal(calls[1].action,'reply');assert.equal(calls[2].action,'delivered');assert.equal(dms[1][3],'A private response.');assert.equal(mirrors[1][3].description,'A private response.');
 assert(await commands.handle({...base,commandName:'format'}));assert.equal(calls[3].extra.body,commands.templates['ticket-review'].body);
 assert(await commands.handle({...base,commandName:'close'}));assert.equal(calls.at(-1).extra.reason,'Resolved');assert.equal(closed,1);
 roles=['1575710149950177341'];const count=calls.length;assert(await commands.handle({...base,commandName:'claim'}));assert.equal(calls.length,count);assert.match(replies.at(-1).content,/not assigned/);
 console.log('PASS: claim notification, anonymous DM and attributed staff reply, format, close reason, wrong-department rejection');
})().catch(e=>{console.error(e);process.exitCode=1});
