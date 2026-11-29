'use strict';
const crypto=require('node:crypto'),http=require('node:http');
const {ids,snow,secret}=require('./config');
function createBridge(client,directory){
 if(secret.length<32){console.log('Optional website bridge disabled; set NEXORA_BOT_BRIDGE_SECRET to enable.');return null}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
  const reply=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body))};
  const path=req.url||'',stamp=String(req.headers['x-nexora-time']||''),sig=String(req.headers['x-nexora-signature']||'');
  if(req.method!=='GET'||!/^\/v1\/(?:roles|member\/\d{15,22})$/.test(path)||!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>30000||!/^[a-f0-9]{64}$/.test(sig))return reply(403,{error:'Forbidden'});
  const expected=crypto.createHmac('sha256',secret).update('GET\n'+path+'\n'+stamp).digest();
  if(!crypto.timingSafeEqual(Buffer.from(sig,'hex'),expected))return reply(403,{error:'Forbidden'});
  try{
   if(!client.isReady())return reply(503,{error:'Bot not ready'});
   const d=await directory();if(path==='/v1/roles')return reply(200,{guildId:d.id,botId:client.user.id,roles:d.roles});
   const id=path.split('/').pop();if(!snow(id))return reply(400,{error:'Invalid member'});
   const m=await client.rest.get('/guilds/'+d.id+'/members/'+id);
   if(m.user?.id!==id||!Array.isArray(m.roles))return reply(503,{error:'Membership unavailable'});
   return reply(200,{guildId:d.id,user:{id},roles:m.roles});
  }catch(e){return reply(e.status===404?404:503,{error:'Discord lookup unavailable'})}
 });
 server.requestTimeout=10000;server.headersTimeout=5000;
 const port=Number(process.env.SERVER_PORT||process.env.PORT||3000);
 server.on('error',e=>console.error('Bridge listening failed:',e.code||'unknown'));
 server.listen(port,'0.0.0.0',()=>console.log('Authenticated read-only website bridge listening on port '+port));
 return server;
}
module.exports={createBridge};