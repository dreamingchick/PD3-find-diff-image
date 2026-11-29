export class RankedError extends Error{constructor(code,message){super(message);this.code=code}}
export const tokenKey='pd3-ranked-token-v1';
export function rankedConfig(value){
 if(value?.enabled!==true)return null;
 if(typeof value.url!=='string'||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(value.url)||typeof value.publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(value.publishableKey))throw Error('공식 도전 서버 설정을 확인해 주세요.');
 return {url:value.url,publishableKey:value.publishableKey};
}
const messages={unavailable:'오늘의 공식 도전은 준비 중이에요.',expired:'출제일 또는 세션 시간이 끝났어요. 새 도전을 시작해 주세요.',unauthorized:'익명 식별이 만료되었어요. 기기 등록을 다시 시작해 주세요.',rate:'요청이 많아요. 잠시 후 다시 시도해 주세요.',cooldown:'닉네임은 7일 뒤에 바꿀 수 있어요.',nickname:'닉네임은 한글·영문·숫자·공백·밑줄·하이픈 2~16자로 입력해 주세요.',nohint:'공식 도전에서는 힌트를 한 번만 쓸 수 있어요.'};
export function createRankedClient(config,readToken=()=>localStorage.getItem(tokenKey)){
 return {call:async(op,data={})=>{
  const token=readToken();const headers={'Content-Type':'application/json',apikey:config.publishableKey};if(token)headers['x-pd3-token']=token;
  let response,value;try{response=await fetch(config.url+'/functions/v1/pd3-ranked',{method:'POST',headers,body:JSON.stringify({op,data}),signal:AbortSignal.timeout(10000)});value=await response.json()}catch{throw new RankedError('network','연결을 확인하고 같은 요청을 다시 전송해 주세요.')}
  if(!response.ok)throw new RankedError(value.error,messages[value.error]??'요청을 처리하지 못했어요. 같은 요청으로 다시 시도해 주세요.');return value;
 }};
}
