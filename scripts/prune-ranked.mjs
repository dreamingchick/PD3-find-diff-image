// Trusted private maintenance only; never print credentials or request bodies.
import {createClient} from '@supabase/supabase-js';
const url=process.env.PD3_SUPABASE_URL,key=process.env.PD3_SUPABASE_SECRET_KEY;
if(!url?.match(/^https:\/\/[a-z0-9]{20}\.supabase\.co$/)||!key?.startsWith('sb_secret_'))throw Error('Private maintenance configuration required');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await client.rpc('pd3_rank_prune');if(error)throw Error('Rank retention request failed');console.log(JSON.stringify({profilesRemoved:data.profiles,sessionsRemoved:data.sessions}));
