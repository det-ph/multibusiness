'use strict';
// Pairing is device-local. Only encrypted workspace snapshots leave this browser.
const SYNC_URL='https://my-business-hub-sync.prncsbb9.workers.dev/workspace';
const SYNC_KEY='my-business-hub-cloud-v1';
const SYNC_COLLECTIONS=['branches','posts','tasks','goals','campaigns'];
const SYNC_CODE=/^[A-Za-z0-9_-]{43}$/;
let syncConfig=null,syncBusy=false,syncTimer=null,syncStatus='Not connected',syncConflict=null;
const syncClone=o=>JSON.parse(JSON.stringify(o));
const encodeBytes=bytes=>{let s='';const a=new Uint8Array(bytes);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const decodeBytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const syncHex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
function syncCanonical(v){
 if(v===undefined)return 'undefined';
 if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(syncCanonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+syncCanonical(v[k])).join(',')+'}';
}
const syncEqual=(a,b)=>syncCanonical(a)===syncCanonical(b);
// Three-way merge: additions, changes, and deletions are compared by stable record ID.
function syncMerge(base,local,remote,choice=null){
 const result={version:1},conflicts=[];
 for(const key of SYNC_COLLECTIONS){
  const maps=[base,local,remote].map(o=>new Map(o[key].map(x=>[x.id,x])));
  const ids=new Set([...maps[2].keys(),...maps[1].keys(),...maps[0].keys()]);result[key]=[];
  for(const id of ids){
   const [b,l,r]=maps.map(m=>m.get(id)); let v;
   if(syncEqual(l,r))v=l;
   else if(syncEqual(l,b))v=r;
   else if(syncEqual(r,b))v=l;
   else {conflicts.push({key,id});v=choice==='cloud'?r:l}
   if(v!==undefined)result[key].push(syncClone(v));
  }
 }
 // If one device added linked work while the other removed a branch, preserve the referenced branch.
 const linked=new Set(['posts','tasks','campaigns'].flatMap(k=>result[k].map(x=>x.branch)).filter(Boolean));
 for(const id of linked)if(!result.branches.some(x=>x.id===id)){
  const original=[local,remote,base].flatMap(x=>x.branches).find(x=>x.id===id);
  if(original)result.branches.push(syncClone(original));
 }
 return {result,conflicts};
}
function syncSetStatus(msg){
 syncStatus=msg;
 const el=document.getElementById('sync-status');if(el)el.textContent=msg;
 const footer=document.getElementById('sync-footer');if(footer)footer.textContent=syncFooter();
}
function syncFooter(){return syncConfig?'Cloud sync · '+syncStatus:'Your workspace is saved on this device.'}
function syncReadConfig(){
 try{const c=JSON.parse(localStorage.getItem(SYNC_KEY));if(c&&SYNC_CODE.test(c.code)&&validate(c.base)&&Number.isSafeInteger(c.revision)&&c.revision>=0)return c}catch(_){}
 return null;
}
function syncStoreConfig(config){localStorage.setItem(SYNC_KEY,JSON.stringify(config));syncConfig=config}
function syncUI(){
 if(!syncConfig)return '<section class="panel settings-card"><h2>Cloud sync</h2><p>Connect your Mac and phone with the same private code. Tasks, posts, results, goals and branches stay in sync; your information is encrypted before it leaves this device.</p><form id="sync-form" class="sync-form"><label for="sync-code">Private pairing code</label><input id="sync-code" class="input" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste pairing code" required><button class="btn primary" type="submit">Connect this device</button></form><p id="sync-status" class="sub" role="status">'+html(syncStatus)+'</p></section>';
 return '<section class="panel settings-card"><h2>Cloud sync</h2><p id="sync-status" role="status" class="sub">'+html(syncStatus)+'</p><p>Changes sync automatically while Business Hub is open. Offline changes are kept on this device until you reconnect.</p>'+
 (syncConflict?'<div class="error-box"><strong>Two devices changed the same record.</strong><p>Other records will still be merged. Choose which version to keep for the conflicting records only. Export a backup first if you want to keep a copy.</p><div class="actions">'+button('Keep this device','secondary',action('syncPreferLocal'))+button('Use cloud version','secondary',action('syncPreferCloud'))+'</div></div>':'')+
 '<div class="row-item"><div class="item-main"><h3>Connect another device</h3><div class="sub">Copy the private code and paste it in Settings on your other device. Keep this code secret.</div></div>'+button('Copy code','secondary',action('syncCopy'))+'</div><div class="row-item"><div class="item-main"><h3>Sync now</h3><div class="sub">Check for changes immediately.</div></div>'+button('Sync now','primary',action('syncNow'))+'</div><div class="row-item"><div class="item-main"><h3>Disconnect this device</h3><div class="sub">Keep local data and stop cloud syncing on this browser only.</div></div>'+button('Disconnect','secondary',action('syncDisconnect'))+'</div></section>';
}
async function syncKeys(code){
 const digest=label=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(label+code));
 const [auth,rawKey]=await Promise.all([digest('hub-auth:'),digest('hub-encryption:')]);
 return {token:syncHex(auth),key:await crypto.subtle.importKey('raw',rawKey,{name:'AES-GCM'},false,['encrypt','decrypt'])};
}
async function syncEncrypt(value,key){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(value)));
 return {iv:encodeBytes(iv),ciphertext:encodeBytes(bytes)};
}
async function syncDecrypt(row,key){
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decodeBytes(row.iv)},key,decodeBytes(row.ciphertext));
 const value=JSON.parse(new TextDecoder().decode(bytes));if(!validate(value))throw new Error('Invalid cloud workspace. Local data is safe.');return value;
}
async function syncRequest(method,token,payload){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetch(SYNC_URL,{method,headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined,cache:'no-store',signal:controller.signal});
  if(r.status===401)throw new Error('Incorrect pairing code.');
  if(r.status===409)return {conflict:true};
  if(!r.ok)throw new Error('Sync unavailable. Your changes are saved here.');
  return await r.json();
 }finally{clearTimeout(timer)}
}
function queueSync(delay=600){
 if(!syncConfig||syncConflict)return;
 clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow(),delay);
}
function syncRefresh(){
 if(typeof render==='function')render();
}
async function syncConnect(event){
 event.preventDefault();if(syncBusy)return;
 const input=document.getElementById('sync-code'),code=(input?.value||'').trim();
 if(!SYNC_CODE.test(code)){syncSetStatus('Please paste the full private pairing code.');return}
 syncBusy=true;syncSetStatus('Connecting…');
 try{
  const keys=await syncKeys(code);
  await syncRequest('GET',keys.token);
  syncStoreConfig({code,base:fresh(),revision:0});
  syncStatus='Connected · checking changes';syncRefresh();
 }catch(e){syncSetStatus(e.message==='Incorrect pairing code.'?e.message:'Could not connect. Check your internet and try again.')}
 finally{syncBusy=false}
 if(syncConfig)await syncNow();
}
async function syncNow(choice=null){
 if(!syncConfig||syncBusy||modal||(!choice&&syncConflict))return;
 syncBusy=true;syncConflict=null;syncSetStatus('Syncing…');
 const config=syncConfig;
 try{
  const keys=await syncKeys(config.code);
  for(let attempt=0;attempt<3;attempt++){
   const row=await syncRequest('GET',keys.token);
   if(!Number.isSafeInteger(row.revision)||row.revision<0)throw new Error('Invalid cloud response');
   if(row.revision<config.revision)throw new Error('Cloud backup is older. Local data is safe.');
   const remote=row.revision?await syncDecrypt(row,keys.key):fresh();
   if(modal){syncSetStatus('Waiting until you finish editing');return}
   const local=syncClone(data),base=config.base;
   const merged=syncMerge(base,local,remote,choice);
   if(merged.conflicts.length&&!choice){
    syncConflict=merged.conflicts;syncStatus='Review a sync conflict in Settings';syncRefresh();return;
   }
   let revision=row.revision;
   if(!row.revision||!syncEqual(merged.result,remote)){
    const encrypted=await syncEncrypt(merged.result,keys.key);
    if(encrypted.ciphertext.length>1499500)throw new Error('Workspace is too large to sync. Export a backup.');
    const written=await syncRequest('PUT',keys.token,{revision,...encrypted});
    if(written.conflict)continue;
    if(written.revision!==revision+1)throw new Error('Could not confirm cloud save');
    revision=written.revision;
   }
   // A change made during the network request is merged into the new local copy, then queued again.
   const latest=syncClone(data);
   const applied=syncMerge(local,latest,merged.result,'local').result;
   const changed=!syncEqual(data,applied);
   localStorage.setItem(KEY,JSON.stringify(applied));
   data=applied;
   syncStoreConfig({code:config.code,base:merged.result,revision});
   syncStatus='Synced';syncConflict=null;
   if(changed||choice)syncRefresh();else syncSetStatus('Synced');
   if(!syncEqual(applied,merged.result))queueSync();
   return;
  }
  syncSetStatus('Waiting for the other device. Retrying soon.');
 }catch(e){
  syncSetStatus(e.message==='Incorrect pairing code.'?e.message:e.message==='Workspace is too large to sync. Export a backup.'?e.message:'Not synced — local changes are safe. Will retry.');
 }finally{syncBusy=false}
}
async function syncCopy(){
 if(!syncConfig)return;
 try{await navigator.clipboard.writeText(syncConfig.code);toast('Private code copied. Paste it on your other device.')}
 catch(_){const code=prompt('Copy your private pairing code. Keep it secret.',syncConfig.code);void code}
}
function syncDisconnect(){
 if(syncBusy){toast('Please wait until syncing finishes.');return}
 if(!confirm('Disconnect cloud sync on this device? Your local records will stay here.'))return;
 clearTimeout(syncTimer);localStorage.removeItem(SYNC_KEY);syncConfig=null;syncConflict=null;syncStatus='Not connected';syncRefresh();toast('Device disconnected');
}
function syncInit(){
 syncConfig=syncReadConfig();if(syncConfig)syncStatus='Checking for changes…';
 document.addEventListener('submit',e=>{if(e.target.id==='sync-form')syncConnect(e)});
 window.addEventListener('online',()=>queueSync(0));
 window.addEventListener('focus',()=>queueSync(0));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')queueSync(0)});
 setInterval(()=>{if(document.visibilityState==='visible')queueSync(0)},15000);
 queueSync(0);
}
