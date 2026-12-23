'use strict';
const crypto=require('node:crypto');
const {ids,roles,site,secret}=require('./config');
const {command:format,formats,build,hasFormatRole}=require('./formats');
const eventChoices=[['Order received','requested'],['Quote approved','approved'],['Payment confirmed','paid'],['Order claimed','claimed'],['Order in progress','in_progress'],['Order complete','ready'],['Order declined','declined'],['General update','update'],['Additional information requested','information'],['Customer action required','action_required'],['Timeline or scheduling update','timeline'],['Delay or issue notification','delay'],['Project milestone update','milestone'],['Revision or feedback request','revision'],['Delivery or handover details','delivery'],['Customer support follow-up','follow_up']].map(([name,value])=>({name,value}));
const ticketCommands=require('./ticket-commands');
const ticketFormat={...format,default_member_permissions:null,options:format.options.map(x=>x.name==='template'?{...x,choices:[...x.choices,...Object.entries(ticketCommands.templates).map(([value,f])=>({name:f.name,value}))]}:x)};
const defs=[ticketFormat,...ticketCommands.defs,{name:'nexora',description:'Nexora Studios account and staff tools',type:1,options:[
 {type:1,name:'panel',description:'Open your authorized website panels'},
 {type:1,name:'roles',description:'Founder only: view current server roles'},
 {type:1,name:'status',description:'Founder only: bot connection status'},
 {type:1,name:'orders',description:'Open your secure Google customer order dashboard'},
 {type:1,name:'support',description:'Learn how to start a private DM support ticket'},
 {type:1,name:'loa',description:'Staff: open leave of absence workspace'},
 {type:1,name:'connect',description:'Connect Discord for optional order updates'}
 ]},{name:'notify',description:'Leadership: send a status-checked customer notification',type:1,default_member_permissions:'0',options:[
 {type:3,name:'order',description:'Current private order number from the panel',required:true,min_length:35,max_length:35},
 {type:3,name:'event',description:'Notification type',required:true,choices:eventChoices},
 {type:3,name:'delivery',description:'Email or Discord DM',required:true,choices:[{name:'Email',value:'email'},{name:'Discord DM',value:'discord'},{name:'Both',value:'both'}]},
 {type:3,name:'message',description:'Explain the update (required for custom notification types)',required:false,max_length:1000}
 ]}];
const flags=64,mentions={parse:[]};
function link(label,path){return {type:2,style:5,label,url:site+path}}
const linkRow=(...components)=>({type:1,components});
function imageURL(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&((['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname)&&u.pathname.startsWith('/attachments/'))||u.origin===site)?u.href:null}catch{return null}}
async function sendNotice(i){
 if(secret.length<32)throw Error('Website bridge secret is not configured.');
 const event=i.options.getString('event',true),message=(i.options.getString('message')||'').trim();
 if(['update','information','action_required','timeline','delay','milestone','revision','delivery','follow_up'].includes(event)&&!message)throw Error('Notification message is required for this type.');
 const body=JSON.stringify({actor:i.user.id,order:i.options.getString('order',true),event,message,channels:i.options.getString('delivery',true)==='both'?['email','discord']:[i.options.getString('delivery',true)]});
 const stamp=String(Date.now()),sig=crypto.createHmac('sha256',secret).update('POST\n/notice\n'+stamp+'\n'+body).digest('hex');
 const response=await fetch(site+'/api/discord-format?bridge=notice',{method:'POST',headers:{'Content-Type':'application/json','x-nexora-time':stamp,'x-nexora-signature':sig},body,signal:AbortSignal.timeout(20000)});
 const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Website notification unavailable.');return data.warning||'Notification processed; check the order history.';
}
async function handle(i,directory){
 if(!i.isChatInputCommand()||!['format','nexora','notify'].includes(i.commandName))return;
 const deny=content=>i.reply({content,flags,allowedMentions:mentions});
 // A public format must use the interaction response's public visibility; all other commands are private.
 const publish=i.commandName==='format'&&i.options.getBoolean('publish')===true;
 if(!i.inGuild())return deny('Use this command in the official Nexora server.');
 // Acknowledge privately immediately; a public format is sent separately after validation.
 await i.deferReply({flags});
 try{
  const d=await directory();if(i.guildId!==d.id)throw Error('This command is restricted to the official Nexora server.');
  const m=await i.client.rest.get('/guilds/'+d.id+'/members/'+i.user.id);
  const r=m.roles||[];if(m.user?.id!==i.user.id||!Array.isArray(r))throw Error('Unable to verify current roles.');
  const respond=(content,components=[])=>i.editReply({content,components,allowedMentions:mentions});
  if(i.commandName==='format'){
   if(!hasFormatRole(r))return respond('Executive Leadership role required.');
   const key=i.options.getString('template',true);
   if(!Object.hasOwn(formats,key))return respond('Unknown format.');
   const banner=imageURL(i.options.getAttachment('banner')?.url)||imageURL(process.env.FORMAT_BANNER_URL);
   const divider=imageURL(i.options.getAttachment('divider')?.url)||imageURL(process.env.FORMAT_DIVIDER_URL);
   if(!banner||!divider)return respond('Attach the approved Get Started banner and blue divider.');
   const components=build(key,{banner,divider,origin:site});
   if(publish){
    if(!i.channel?.isSendable())return respond('This channel cannot receive messages.');
    await i.channel.send({components,flags:32768,allowedMentions:mentions});return respond('Format published.');
   }
   return i.editReply({components,flags:32768,allowedMentions:mentions});
  }
  if(i.commandName==='notify'){
   if(!roles.notify(r))return respond('Founder or Executive Leadership required.');
   return respond(await sendNotice(i));
  }
  const sub=i.options.getSubcommand();
  if(sub==='roles'||sub==='status'){
   if(!roles.founder(r))return respond('Founder role required.');
   if(sub==='status')return respond('Nexora Systems is connected.\nServer ID: '+d.id+'\nBot ID: '+i.client.user.id+'\nRoles: '+d.roles.length+'\nWebsite bridge: '+(secret.length>=32?'configured':'not configured'));
   const lines=d.roles.slice().sort((a,b)=>b.position-a.position).map(x=>x.name+' — '+x.id).join('\n');
   if(lines.length>1800)return i.editReply({content:'Current server role directory ('+d.roles.length+' roles).',files:[{attachment:Buffer.from(lines),name:'nexora-roles.txt'}],allowedMentions:mentions});
   return respond('**Current server roles**\n'+lines);
  }
  if(sub==='panel'){
   const buttons=[];if(roles.staff(r))buttons.push(link('Staff panel','/staff'));if(roles.founder(r))buttons.push(link('Founder panel','/owner'));if(roles.notify(r))buttons.push(link('Project requests','/projects'));if(r.includes(ids.cashier))buttons.push(link('Cashier','/cashier'));
   return respond(buttons.length?'Sign in with this Discord account on the website.':'You do not have a staff panel role.',buttons.length?[linkRow(...buttons)]:[]);
  }
  if(sub==='loa'){if(!roles.staff(r))return respond('Staff role required.');return respond('Submit, review or cancel your own leave request on the website.',[linkRow(link('My LOA requests','/loa'),...(roles.founder(r)?[link('Founder review','/owner')]:[]))]);}
  if(sub==='support')return respond('Open a direct message with Nexora Systems and use **/reach-us** or send **ticket** to open the support menu. All ticket messages are private. For refund requests use the Orders page.',[linkRow(link('Refund requests','/projects#refunds'))]);
  if(sub==='orders')return respond('Sign in with your original Google account to view private orders.',[linkRow(link('My orders','/projects'))]);
  if(sub==='connect')return respond('Sign in with Google first, then authorize Discord before submitting a new project. This is optional and does not merge accounts.',[linkRow(link('Project builder','/builder'),link('Connect Discord','/api/auth?action=link&next=%2Fbuilder'))]);
 }catch(e){const message=e.message&&/^(Website|Founder|Executive|This command|Unable|Order|Notification|Selected|Discord|Invalid|Staff)/.test(e.message)?e.message.slice(0,500):'Unable to complete this action. Check your permissions and configuration.';await i.editReply({content:message,allowedMentions:mentions}).catch(()=>{})}
}
async function register(client,guildId){
 // Upsert these commands only; never bulk-overwrite other commands.
 for(const def of defs)await client.rest.post('/applications/'+client.user.id+'/guilds/'+guildId+'/commands',{body:def});
}
module.exports={handle,register,defs};
