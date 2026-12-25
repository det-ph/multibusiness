const ORIGIN = 'https://det-ph.github.io';
const MAX_BODY = 1500000;
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2,'0')).join('');
const json = (value,status=200) => new Response(JSON.stringify(value), {status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,
  'Access-Control-Allow-Methods':'GET, PUT, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin',
  'X-Content-Type-Options':'nosniff'
}});
async function authorized(request, env) {
  const h=request.headers.get('Authorization')||'';
  if(!/^Bearer [a-f0-9]{64}$/.test(h)) return false;
  const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(h.slice(7))));
  const expected=env.PAIRING_VERIFIER||'';
  if(expected.length!==64) return false;
  let mismatch=0; for(let i=0;i<64;i++) mismatch|=digest.charCodeAt(i)^expected.charCodeAt(i);
  return mismatch===0;
}
async function body(request){
  if(Number(request.headers.get('Content-Length')||0)>MAX_BODY) throw new Error('large');
  const reader=request.body?.getReader(); if(!reader)throw new Error('empty');
  const chunks=[]; let size=0;
  try {for(;;){const {done,value}=await reader.read(); if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();throw new Error('large')}chunks.push(value)}}
  finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}
  return JSON.parse(new TextDecoder().decode(bytes));
}
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(url.pathname==='/health'&&request.method==='GET') return json({ok:true});
    if(url.pathname!=='/workspace')return json({error:'Not found'},404);
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==ORIGIN)return json({error:'Origin not allowed'},403);
    if(request.method==='OPTIONS')return json({ok:true});
    if(!await authorized(request,env))return json({error:'Invalid pairing code'},401);
    try{
      if(request.method==='GET'){
        const row=await env.DB.prepare('SELECT revision,ciphertext,iv,updated_at FROM workspace WHERE id=1').first();
        return json(row||{revision:0});
      }
      if(request.method!=='PUT')return json({error:'Method not allowed'},405);
      let payload;try{payload=await body(request)}catch(e){return json({error:'Invalid or oversized payload'},400)}
      const {revision,ciphertext,iv}=payload||{};
      if(!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER||
        typeof ciphertext!=='string'||ciphertext.length<24||ciphertext.length>MAX_BODY-256||!/^[A-Za-z0-9+/]+={0,2}$/.test(ciphertext)||
        typeof iv!=='string'||!/^[A-Za-z0-9+/]{16}$/.test(iv))return json({error:'Invalid payload'},400);
      const timestamp=new Date().toISOString();
      const row=revision===0?
        await env.DB.prepare('INSERT INTO workspace (id,revision,ciphertext,iv,updated_at) VALUES (1,1,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING revision,updated_at').bind(ciphertext,iv,timestamp).first():
        await env.DB.prepare('UPDATE workspace SET revision=revision+1,ciphertext=?,iv=?,updated_at=? WHERE id=1 AND revision=? RETURNING revision,updated_at').bind(ciphertext,iv,timestamp,revision).first();
      if(!row)return json({error:'Workspace changed; retry'},409);
      return json(row);
    }catch(e){console.error('Workspace storage operation failed');return json({error:'Sync temporarily unavailable'},503)}
  }
};
