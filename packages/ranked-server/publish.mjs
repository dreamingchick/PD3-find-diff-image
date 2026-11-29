const canonical=value=>JSON.stringify(value&&typeof value==='object'?Array.isArray(value)?value.map(v=>JSON.parse(canonical(v))):Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(canonical(value[k]))])):value);
export async function publishVerified(bundle,day,transport,activate=false){
 const s=bundle?.stage,e=bundle?.evidence;
 if(bundle?.format!=='pd3-ranked-staging'||bundle.target!=='staging'||bundle.version!==1||!s||!/^[a-f0-9]{64}$/.test(s.version)||!Array.isArray(s.answers)||s.answers.length<5||s.answers.length>7||e?.competitionOnly!==true||e.rightsConfirmed!==true||e.semanticConfirmed!==true||e.ageSuitable!==true||bundle.decision?.decision!=='approved'||bundle.decision.digest!==s.version)throw Error('Approved private competition bundle required');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('Invalid challenge day');
 const value={version:s.version,title:s.title,images:s.images,answers:s.answers,time_limit:s.limit,approved:true,provenance:'approved-private-vault:'+s.version};
 let existing=await transport.version(s.version);
 if(!existing){await transport.insertVersion(value);existing=await transport.version(s.version)}
 for(const key of ['version','title','images','answers','time_limit','approved','provenance'])if(canonical(existing[key])!==canonical(value[key]))throw Error('Immutable competition version conflict');
 let scheduled=await transport.day(day);
 if(!scheduled){await transport.insertDay({day,version:s.version,active:false});scheduled=await transport.day(day)}
 if(scheduled.version!==s.version)throw Error('Challenge day already has another version');
 if(activate)await transport.activate(day,s.version);
 return {day,version:s.version,active:activate||scheduled.active};
}
