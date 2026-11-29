const publicOps=new Set(['daily','dailyBoard','seasonBoard']);
const privateOps=new Set(['create','ready','state','input','hint','finish','profile','nickname','erase']);
const knownErrors=new Set(['invalid','unauthorized','notfound','notready','conflict','unavailable','expired','rate','nickname','cooldown','nohint']);
export const allowedOrigin=origin=>!origin||/^https:\/\/pd3-staging(?:-[a-z0-9]+)?-kenterin777-9115\.vercel\.app$/.test(origin)||/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
export async function hashToken(value){const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('')}
async function body(request){
 if(Number(request.headers.get('content-length')??0)>8192)throw Error('invalid');
 const reader=request.body?.getReader();if(!reader)throw Error('invalid');let bytes=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8192){await reader.cancel();throw Error('invalid')}parts.push(value)}}finally{reader.releaseLock()}
 const merged=new Uint8Array(bytes);let offset=0;for(const part of parts){merged.set(part,offset);offset+=part.length}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(merged))}catch{throw Error('invalid')}
}
export function createRankedHandler({publishableKeys,call}){
 return async request=>{
  const origin=request.headers.get('origin');const headers={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Vary':'Origin'};
  const send=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
  if(!allowedOrigin(origin))return send({error:'origin'},403);
  if(origin)headers['Access-Control-Allow-Origin']=origin;
  headers['Access-Control-Allow-Headers']='content-type, apikey, x-pd3-token';headers['Access-Control-Allow-Methods']='POST, OPTIONS';
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return send({error:'method'},405);
  if(!publishableKeys.length)return send({error:'configuration'},503);
  if(!publishableKeys.includes(request.headers.get('apikey')))return send({error:'unauthorized'},401);
  try{
   const value=await body(request);
   if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.op!=='string'||!value.data||typeof value.data!=='object'||Array.isArray(value.data))throw Error('invalid');
   const {op}=value,data=value.data;
   if(op==='token'){
    if(!(await call('daily',null,{})).available)throw Error('unavailable');
    const bytes=crypto.getRandomValues(new Uint8Array(32)),token=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
    const result=await call(op,await hashToken(token),{});return send({...result,token});
   }
   if(!publicOps.has(op)&&!privateOps.has(op))throw Error('invalid');
   const token=request.headers.get('x-pd3-token');
   if(privateOps.has(op)&&!token?.match(/^[a-f0-9]{64}$/))throw Error('unauthorized');
   if(op==='nickname'&&typeof data.nickname==='string')data.nickname=data.nickname.normalize('NFC');
   return send(await call(op,privateOps.has(op)?await hashToken(token):null,data));
  }catch(error){
   const candidate=String(error?.message??'').replace(/^pd3:/,'');
   const code=knownErrors.has(candidate)?candidate:'network';
   return send({error:code},code==='unauthorized'?401:code==='rate'?429:code==='unavailable'?503:code==='network'?502:400);
  }
 };
}
