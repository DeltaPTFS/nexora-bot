'use strict';
const ids=Object.freeze({guild:'1563974834831097906',bot:'1575725472220708944',founder:'1575708568110501958',executive:'1575709174904389794',verified:'1575712782530125988',cashier:'1575711781945475183',staff:['1575708568110501958','1575709174904389794','1575712283819245618','1575710149950177341','1575711037360181268','1576397899976155167','1576398733669830759','1575711115571232778'],logs:{server:'1568794909496967290',deposit:'1576405388251627540',order:'1576405448775438376',claim:'1576406121868951744',loa:'1577540340439842867'}});
const snow=v=>typeof v==='string'&&/^\d{15,22}$/.test(v);
const site='https://nexorastudios-official.vercel.app';
const token=String(process.env.DISCORD_BOT_TOKEN||process.env.DISCORD_TOKEN||'').trim().replace(/^Bot\s+/i,'');
const secret=String(process.env.NEXORA_BOT_BRIDGE_SECRET||'');
const roles=Object.freeze({founder:r=>r.includes(ids.founder),executive:r=>r.includes(ids.executive),staff:r=>r.some(x=>ids.staff.includes(x)),notify:r=>r.includes(ids.founder)||r.includes(ids.executive)});
module.exports={ids,snow,site,token,secret,roles};

