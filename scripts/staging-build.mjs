// Local binary transfer preparation. Never emit private file contents or credentials.
import {readdir,readFile,lstat,mkdir,cp,writeFile} from 'node:fs/promises';
import {resolve,join,relative,extname,sep} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const hash=(kind,value)=>createHash(kind).update(value).digest('hex');
async function files(root,folder=root){const result=[];for(const name of await readdir(folder)){const path=join(folder,name),stat=await lstat(path);if(stat.isSymbolicLink())throw Error('Static symlink rejected');if(stat.isDirectory())result.push(...await files(root,path));else result.push({file:relative(root,path).split(sep).join('/'),path,size:stat.size})}return result}
export async function auditOutput(directory){
 const root=resolve(directory),list=await files(root);if(!list.some(f=>f.file==='index.html'))throw Error('Static index required');
 const inline=new Set(),origins=new Set();let jsBytes=0;
 for(const f of list){
  if(f.file.split('/').some(part=>part.startsWith('.env'))||f.file.startsWith('ranked/')&&!/\.(png|webp)$/.test(f.file))throw Error('Private runtime data in static output');
  if(f.file.endsWith('.js'))jsBytes+=f.size;
  if(['.html','.txt','.json','.js'].includes(extname(f.file))){const text=await readFile(f.path,'utf8');if(/sb_secret_[A-Za-z0-9_-]{16,}/.test(text))throw Error('Secret-like key in static output');
   for(const jwt of text.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){try{if(JSON.parse(Buffer.from(jwt[0].split('.')[1],'base64url').toString()).role==='service_role')throw Error('Privileged JWT in static output')}catch(e){if(e.message==='Privileged JWT in static output')throw e}}
   if(f.file.endsWith('.html'))for(const script of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(script[1]))inline.add("'sha256-"+createHash('sha256').update(script[2]).digest('base64')+"'");
   if(['admin-config.json','ranked-config.json'].includes(f.file)){const c=JSON.parse(text);if(c.enabled===false)continue;if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(c.url)||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(c.publishableKey))throw Error('Unsafe server configuration');origins.add(c.url)}
  }
 }
 if(jsBytes>2*1024*1024)throw Error('Static JavaScript budget exceeds 2 MiB');
 const csp="default-src 'self'; script-src 'self' "+[...inline].join(' ')+"; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self' "+[...origins].join(' ')+"; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
 return {list,jsBytes,inlineHashes:inline.size,headers:{'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'private, no-store'}};
}
export async function prepareStatic(directory,output){
 const root=resolve(output),source=resolve(fileURLToPath(new URL('../',import.meta.url)));
 if(root===source||root.startsWith(source+sep))throw Error('Private upload output must be outside the public checkout');
 try{await lstat(root);throw Error('Use a fresh upload directory')}catch(e){if(e.code!=='ENOENT')throw e}
 const audit=await auditOutput(directory),target=join(root,'apps/player');await mkdir(join(root,'apps'),{recursive:true});await cp(directory,target,{recursive:true});
 const config={framework:null,installCommand:'',buildCommand:'',outputDirectory:'.',cleanUrls:true,headers:[{source:'/(.*)',headers:Object.entries(audit.headers).map(([key,value])=>({key,value}))}]};
 await writeFile(join(target,'vercel.json'),JSON.stringify(config));const manifest=[];for(const f of await files(target))manifest.push({file:f.file,sha:hash('sha1',await readFile(f.path)),size:f.size});const manifestPath=root+'.manifest.private.json';await writeFile(manifestPath,JSON.stringify(manifest),{flag:'wx'});
 return {files:manifest.length,jsBytes:audit.jsBytes,inlineHashes:audit.inlineHashes,securityHeaders:Object.keys(audit.headers),manifest:manifestPath};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(process.argv.length!==4)throw Error('Usage: node staging-build.mjs OUT_DIR PRIVATE_UPLOAD_DIR');console.log(JSON.stringify(await prepareStatic(process.argv[2],process.argv[3])))}
