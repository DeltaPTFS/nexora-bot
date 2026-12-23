'use strict';
const crypto=require('node:crypto');
const {ChannelType}=require('discord.js');
const {site,secret,snow}=require('./config');
const mentions={parse:[]};
const reach=require('./reach'),routing=require('./ticket-routing');
const staffHelp='**Nexora · DM-only staff support**\n\`staff queue\` — open/unassigned or your claimed tickets\n\`staff claim <ticket ID>\` — take ownership\n\`staff read <ticket ID>\` — read recent messages\n\`staff reply <ticket ID> <message>\` — respond privately\n\`staff close <ticket ID>\` — close a claimed ticket.\nOnly authorized support roles can use these commands.';
const recent=new Map();
function safeText(value){return String(value||'').slice(0,1500)}
const title=(t,description)=>({embeds:[{title:t,description:safeText(description),color:0x0099ff,footer:{text:'Nexora Studios · Private support'}}],allowedMentions:mentions});
async function call(m,action,extra={}){
 if(secret.length<32)throw Error('Support is not configured. Contact Nexora Studios by email.');
 const payload={actor:m.author.id,messageId:m.id,action,...extra},body=JSON.stringify(payload),stamp=String(Date.now());
 const sig=crypto.createHmac('sha256',secret).update('POST\n/support\n'+stamp+'\n'+body).digest('hex');
 const r=await fetch(site+'/api/support?bridge=ticket',{method:'POST',headers:{'Content-Type':'application/json','x-nexora-time':stamp,'x-nexora-signature':sig},body,signal:AbortSignal.timeout(18000)});
 const data=await r.json().catch(()=>({}));if(!r.ok){const e=Error(data.error||'Support service unavailable. Try again later.');e.status=r.status;throw e;}return data;
}
async function dm(client,id,heading,message){if(!snow(id))return false;try{const user=await client.users.fetch(id);await user.send(title(heading,message));return true}catch{return false}}
async function notifyNew(m,id,category,directory){const ids=String(process.env.NEXORA_SUPPORT_NOTIFY_IDS||'').split(',').map(x=>x.trim()).filter(snow).slice(0,10);if(!ids.length)return;const d=await directory();const roleIDs=routing.allowedRoles(category);for(const id2 of ids){if(id2===m.author.id)continue;try{const mem=await m.client.rest.get('/guilds/'+d.id+'/members/'+id2);if(mem.user?.id===id2&&mem.roles?.some(x=>roleIDs.includes(x)))await dm(m.client,id2,'New support ticket','Category: '+category+'\nID: '+id+'\nSend \`staff claim '+id+'\` to review.');}catch{}}}
async function openTicket(m,category,body,directory){
 if(category==='orders'){const e=Error('Development orders must be submitted through '+site+'/projects');e.status=400;throw e}
 if(!routing.departments[category]){const e=Error('Choose a supported department.');e.status=400;throw e}
 const result=await call(m,'open',{category,body});
 try{await routing.createStaffChannel(m.client,result.id,category,m.author,body)}catch(e){console.warn('Private staff channel unavailable; ticket is saved in the support queue:',e.code||e.status||e.name)}
 try{await notifyNew(m,result.id,category,directory)}catch{console.warn('Private ticket staff notification unavailable.')}
 return result.id;
}
async function closeNotice(client,id){try{await routing.closeStaffChannel(client,id)}catch(e){console.warn('Private staff channel close notice unavailable:',e.code||e.status||e.name)}}
function transcript(messages){return (messages||[]).map(x=>(x.direction==='staff'?'Support':'Customer')+': '+String(x.body||'')).join('\n\n').slice(-1450)||'No messages yet.'}
async function handle(m,directory){
 // Never send or collect ticket content from a guild channel.
 if(m.author?.bot||m.guildId||m.guild||m.channel?.type!==ChannelType.DM||!snow(m.author?.id)||!snow(m.id))return;
 const now=Date.now(),last=recent.get(m.author.id)||0;if(now-last<1500)return;recent.set(m.author.id,now);if(recent.size>1000)for(const [id,t] of recent)if(now-t>60000)recent.delete(id);
 const content=typeof m.content==='string'?m.content.trim():'';
 const respond=(heading,body)=>m.channel.send(title(heading,body));
 if(!content)return m.channel.send(reach.panel(undefined,undefined,'Attachments are not collected. Please use the dropdown or send text to an existing ticket.'));
 if(/^ticket$/i.test(content)||/^help$/i.test(content))return m.channel.send(reach.panel());
 if(/^staff$/i.test(content)||/^staff help$/i.test(content))return m.channel.send({content:staffHelp,allowedMentions:mentions});
 try{
  const opened=content.match(/^ticket\s+(\S+)\s+([\s\S]+)$/i);
  if(opened){const category=opened[1].toLowerCase();const id=await openTicket(m,category,opened[2],directory);await respond('Connected to Nexora Support','Your private ticket ID: '+id+'\nCategory: '+category+'\nAwaiting staff claim. Send any additional information here; our support team will respond in this DM.');return}
  if(/^status$/i.test(content)){const r=await call(m,'status');return respond('Your ticket · '+r.ticket.status,'ID: '+r.ticket.id+'\nCategory: '+r.ticket.category+'\n\n'+transcript(r.messages))}
  if(/^close$/i.test(content)){const r=await call(m,'close_mine');await closeNotice(m.client,r.id);return respond('Ticket closed','Your support request was closed. Send ticket to open a new request.')}
  if(/^staff\s/i.test(content)){
   const cmd=content.match(/^staff\s+(queue|claim|read|reply|close)(?:\s+(\S+))?(?:\s+([\s\S]+))?$/i);if(!cmd)return m.channel.send({content:staffHelp,allowedMentions:mentions});
   const action=cmd[1].toLowerCase(),id=cmd[2];if(action==='queue'){const r=await call(m,'queue');return respond('Support queue',r.tickets.map(t=>t.category+' · '+t.status+'\n'+t.id).join('\n\n')||'No open tickets.')}
   const r=await call(m,action,{id,...(action==='reply'?{body:cmd[3]}:{})});
   if(action==='read')return respond('Ticket · '+r.ticket.category,transcript(r.messages));
   if(action==='claim'){const delivered=await dm(m.client,r.recipient,'Support ticket claimed','A Nexora support team member has taken your ticket. Continue the conversation here.');try{await routing.mirror(m.client,id,r.category,routing.attributed(m.author,'Ticket claimed','Claimed by the staff member above.'))}catch{}return respond('Ticket claimed','ID: '+id+'\nSend staff read '+id+' to view the conversation. Customer DM '+(delivered?'sent.':'unavailable.'))}
   if(action==='reply'){const delivered=await dm(m.client,r.recipient,'Nexora support reply',r.body);if(delivered){try{await call(m,'delivered',{id,deliveryId:r.messageId})}catch{}}try{await routing.mirror(m.client,id,r.category,routing.attributed(m.author,'Support Reply Record',r.body,[{name:'Delivery',value:delivered?'Sent privately':'Saved; DM unavailable'}]))}catch{}return respond('Reply recorded',delivered?'Your reply was delivered in a private DM.':'Direct message failed. The reply is saved and the customer can send status to read it.')}
   if(action==='close'){await closeNotice(m.client,r.id);const delivered=await dm(m.client,r.recipient,'Ticket closed','Your support ticket was closed by our team. Send ticket if you still need assistance.');return respond('Ticket closed',delivered?'Customer notified privately.':'Customer DM unavailable.')}
  }
  const r=await call(m,'message',{body:content});if(r.saved===true){try{await routing.mirror(m.client,r.id,r.category,routing.attributed(m.author,'Customer reply',content));}catch(e){console.warn('Customer reply saved; staff channel mirror unavailable:',e.code||e.name)}}await respond('Message received','Saved to your ticket. Our support team can respond here.');if(r.assignee&&r.assignee!==m.author.id){try{const d=await directory(),mem=await m.client.rest.get('/guilds/'+d.id+'/members/'+r.assignee);const allowed=routing.allowedRoles(r.category);if(mem.roles?.some(x=>allowed.includes(x)))await dm(m.client,r.assignee,'Ticket update','A customer updated ticket '+r.id+'. Send staff read '+r.id+' to review.');}catch{}}
 }catch(e){if(e.status===404&&e.message.startsWith('No open ticket'))return m.channel.send(reach.panel()).catch(()=>{});if(!e.status||e.status===503||e.status===403){return m.channel.send(reach.panel(undefined,undefined,'Your message was not confirmed as saved. If support is unavailable, contact us by email.')).catch(()=>{});}await respond('Support update',String(e.message||'Unable to complete request').slice(0,500)).catch(()=>{})}
}
module.exports={handle,openTicket,call,dm,closeNotice};


