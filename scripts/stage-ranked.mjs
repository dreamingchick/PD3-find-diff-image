// Trusted operator CLI. Revalidates the private vault before any server write.
import {createClient} from '@supabase/supabase-js';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {readFile} from 'node:fs/promises';import {resolve,join} from 'node:path';import {fileURLToPath} from 'node:url';import {publishVerified} from '../packages/ranked-server/publish.mjs';import {createHash} from 'node:crypto';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,all)=>v.startsWith('--')?a.concat([[v.slice(2),v==='--activate'?true:all[i+1]]]):a,[]));
for(const key of ['vault','registry','evidence','revision','output','day','project-ref'])if(typeof args[key]!=='string')throw Error('Required private operator arguments missing');
const url=process.env.PD3_SUPABASE_URL,key=process.env.PD3_SUPABASE_SECRET_KEY;
if(!/^[a-z0-9]{20}$/.test(args['project-ref'])||url!==`https://${args['project-ref']}.supabase.co`||!key?.startsWith('sb_secret_'))throw Error('Dedicated server binding required');
const {PD3_SUPABASE_SECRET_KEY:ignoredSecret,...validatorEnv}=process.env;
try{await promisify(execFile)(process.env.PD3_PYTHON??'python',[fileURLToPath(new URL('../workers/content-review/release_gate.py',import.meta.url)),'--vault',resolve(args.vault),'--registry',resolve(args.registry),'--evidence',resolve(args.evidence),'--ranked-version',args.revision,'--output',resolve(args.output)],{windowsHide:true,maxBuffer:2048,env:validatorEnv})}catch{throw Error('Private revision validation failed; no server writes performed')}
const bundle=JSON.parse(await readFile(join(resolve(args.output),'manifest.private.json'),'utf8'));
if(args.activate===true){
 if(typeof args['deployment-proof']!=='string')throw Error('Verified staging deployment proof required before activation');
 const proof=JSON.parse(await readFile(resolve(args['deployment-proof']),'utf8'));
 if(proof.target!=='staging'||proof.status!=='READY'||!/^dpl_[A-Za-z0-9]+$/.test(proof.id)||!Array.isArray(proof.files))throw Error('Verified staging proof required');
 for(const image of bundle.stage.images){const file=image.slice(1),raw=await readFile(join(resolve(args.output),file.split('/').at(-1)));const digest=createHash('sha1').update(raw).digest('hex');if(!proof.files.some(f=>f.file===file&&f.sha===digest))throw Error('Competition images are not in the verified deployed artifact')}
}
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
async function one(table,field,value,columns='*'){const r=await client.from(table).select(columns).eq(field,value).maybeSingle();if(r.error)throw Error('Private staging read failed');return r.data}
async function insert(table,value){const r=await client.from(table).insert(value);if(r.error&&r.error.code!=='23505')throw Error('Private staging write failed')}
const result=await publishVerified(bundle,args.day,{version:v=>one('pd3_rank_versions','version',v),insertVersion:v=>insert('pd3_rank_versions',v),day:d=>one('pd3_rank_days','day',d),insertDay:v=>insert('pd3_rank_days',v),activate:async(day,version)=>{const r=await client.from('pd3_rank_days').update({active:true}).eq('day',day).eq('version',version);if(r.error)throw Error('Staging activation failed')}},args.activate===true);
console.log(JSON.stringify({...result,note:'Staging only; deploy the bundle image files before explicit activation. Never copy manifest.private.json into static output.'}));
