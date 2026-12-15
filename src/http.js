const encoder=new TextEncoder();
const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
export const hex = data=>Array.from(data, x=>x.toString(16).padStart(2,'0')).join('');
export const hashToken=async s=>hex(await hash(s));
export const bearer=req=>/^Bearer ([!-~]{1,512})$/.exec(req.headers.get('authorization')||'')?.[1]||'';
export async function adminAccess(req,env){
  const token=bearer(req);
  if(!token||typeof env.ADMIN_TOKEN!=='string'||!env.ADMIN_TOKEN.trim())return false;
  const [a,b]=await Promise.all([hash(token),hash(env.ADMIN_TOKEN)]);
  let diff=0;for(let i=0;i<32;i++)diff|=a[i]^b[i];
  return diff===0;
}
export function fits(value,min,max){return typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max;}
export function httpsSource(value){
  if(!fits(value,10,600))return null;
  try{const u=new URL(value.trim());if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}
  return null;
}
export async function readJson(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')||
    Number(req.headers.get('content-length'))>8192||!req.body)return null;
  const reader=req.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});
  let n=0,s='';
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;n+=value.byteLength;
      if(n>8192){await reader.cancel();return null;}s+=dec.decode(value,{stream:true});
    }
    const result=JSON.parse(s+dec.decode());
    return result&&typeof result==='object'&&!Array.isArray(result)?result:null;
  }catch{return null;}finally{reader.releaseLock();}
}
