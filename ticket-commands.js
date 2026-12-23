'use strict';
const routing=require('./ticket-routing'),{ids}=require('./config');
const {call,dm,closeNotice}=require('./tickets');
const mentions={parse:[]};
const templates={
 'ticket-welcome':{name:'Ticket · Welcome',body:'Thank you for contacting Nexora Studios. I will be assisting you today. How may I help?'},
 'ticket-information':{name:'Ticket · Request more information',body:'To assist you further, please provide additional details about your inquiry. Never include passwords, authentication codes or payment card details.'},
 'ticket-review':{name:'Ticket · Under review',body:'Your inquiry is currently under review. We will provide an update when further information is available.'},
 'ticket-resolved':{name:'Ticket · Resolved',body:'We believe your inquiry has been addressed. Please let us know if you require any further assistance.'},
 'ticket-thanks':{name:'Ticket · Thank you',body:'Thank you for reaching out to Nexora Studios. We appreciate your patience and support.'}
};
const field=(name,description)=>({type:3,name,description,required:true,min_length:1,max_length:1500});
const defs=[
 {name:'claim',description:'Claim this private support ticket',type:1},
 {name:'reply',description:'Send a private embedded response to the customer',type:1,options:[field('message','Your response to the customer')]},
 {name:'close',description:'Close your claimed support ticket',type:1,options:[field('reason','Explain why this ticket is being closed')]}
];
async function handle(i){
 if(!i.isChatInputCommand()||!['claim','reply','close','format'].includes(i.commandName))return false;
 const format=i.commandName==='format',template=format?i.options.getString('template'):null;
 const info=routing.channelInfo(i.channel);
 if(format&&!info&&!template?.startsWith('ticket-'))return false;
 await i.deferReply({flags:64});
 const respond=content=>i.editReply({content,allowedMentions:mentions});
 try{
  if(!i.inGuild()||!info||info.closed){await respond('Use this command in an open, private Nexora support ticket.');return true}
  const channel=await routing.getStaffChannel(i.client,info.id,info.category);
  if(!channel||channel.id!==i.channelId)throw Error('Ticket channel could not be verified.');
  const member=await i.client.rest.get('/guilds/'+ids.guild+'/members/'+i.user.id);
  if(member?.user?.id!==i.user.id||!member.roles?.some(role=>routing.allowedRoles(info.category).includes(role))){await respond('You are not assigned to this support department.');return true}
  const m={author:i.user,id:i.id,client:i.client},extra={id:info.id,category:info.category};
  const action=format?'reply':i.commandName;
  if(format&&!templates[template]){await respond('Choose a Ticket format to send a private support response.');return true}
  if(action==='claim'){
   const r=await call(m,action,extra);
   const delivered=await dm(i.client,r.recipient,'<:check:1576697921498521601> Ticket claimed','A Nexora Studios support representative has claimed your ticket. You are now connected to our team. Continue responding in this DM.');
   await routing.mirror(i.client,info.id,info.category,routing.attributed(i.user,'Ticket claimed','This ticket has been claimed by the staff member above.',[{name:'Customer notification',value:delivered?'Sent privately':'DM unavailable'}]));
   await respond('Ticket claimed. '+(delivered?'Customer notified.':'Customer DM unavailable.'));
  }else if(action==='reply'){
   const body=format?templates[template].body:i.options.getString('message',true).trim();
   const r=await call(m,action,{...extra,body});
   const delivered=await dm(i.client,r.recipient,'Nexora Support Reply',r.body);
   if(delivered)try{await call(m,'delivered',{...extra,deliveryId:r.messageId})}catch{}
   await routing.mirror(i.client,info.id,info.category,routing.attributed(i.user,'Support Reply Record',r.body,[{name:'Delivery',value:delivered?'Sent to customer DM':'Saved; DM unavailable'}]));
   await respond(delivered?'Reply delivered privately.':'Reply saved, but the customer DM was unavailable.');
  }else{
   const reason=i.options.getString('reason',true).trim();
   if(!reason){await respond('Enter a reason for closing this ticket.');return true}
   const r=await call(m,action,{...extra,reason});
   const delivered=await dm(i.client,r.recipient,'Ticket closed','Your Nexora Studios support ticket has been closed.\n\nReason: '+reason.slice(0,1250)+'\n\nSend ticket to open a new request.');
   try{await routing.mirror(i.client,info.id,info.category,routing.attributed(i.user,'Ticket Closed',reason,[{name:'Customer notification',value:delivered?'Sent privately':'DM unavailable'}]));}finally{await closeNotice(i.client,info.id)}
   await respond('Ticket closed. '+(delivered?'Customer notified.':'Customer DM unavailable.'));
  }
 }catch(e){await respond(e.status&&e.status!==503?String(e.message).slice(0,400):'Unable to complete the ticket action. Check staff channel permissions, the website bridge, and ticket status before retrying.').catch(()=>{})}
 return true;
}
module.exports={defs,templates,handle};
