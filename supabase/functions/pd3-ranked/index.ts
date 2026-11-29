import {createRankedHandler} from './gateway.mjs';
// Injected secrets stay in the Edge runtime. Never print environment/header values.
const dictionary=(name:string):Record<string,string>=>{try{return JSON.parse(Deno.env.get(name)??'{}')}catch{return {}}};
const publishableKeys=Object.values(dictionary('SUPABASE_PUBLISHABLE_KEYS'));
const secret=dictionary('SUPABASE_SECRET_KEYS').default;
const url=Deno.env.get('SUPABASE_URL');
Deno.serve(createRankedHandler({publishableKeys,call:async(op:string,tokenHash:string|null,data:unknown)=>{
 if(!secret||!url)throw Error('configuration');
 const response=await fetch(`${url}/rest/v1/rpc/pd3_rank_call`,{method:'POST',headers:{apikey:secret,'Content-Type':'application/json'},body:JSON.stringify({op,token_hash:tokenHash,data}),signal:AbortSignal.timeout(10000)});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw Error(typeof error.message==='string'&&/^pd3:[a-z]+$/.test(error.message)?error.message:'network')}
 return response.json();
}}));
