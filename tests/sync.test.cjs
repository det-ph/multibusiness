const vm=require('node:vm'),fs=require('fs'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const sync=fs.readFileSync(require('node:path').join(__dirname,'../sync.js'),'utf8');let remote={revision:0};let putCount=0;
const fresh=()=>({version:1,branches:[{id:'branch-bohol',business:'bubli',name:'Bohol'}],posts:[],tasks:[],goals:[],campaigns:[]});
function device(){
 const storage=new Map(), elements={};
 const ctx=vm.createContext({console,crypto:webcrypto,TextEncoder,TextDecoder,btoa,atob,AbortController,fetch:async (url,opts)=>{
   if(opts.method==='GET')return new Response(JSON.stringify(remote),{status:200});
   const body=JSON.parse(opts.body);
   if(body.revision!==remote.revision)return new Response('{}',{status:409});
   remote={...body,revision:body.revision+1};putCount++;
   return new Response(JSON.stringify({revision:remote.revision}),{status:200});
 },localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{getElementById:id=>elements[id]||null,addEventListener(){},visibilityState:'visible'},
 window:{addEventListener(){}},setTimeout:()=>1,clearTimeout(){},setInterval(){},render(){},fresh,validate:o=>o&&o.version===1&&Array.isArray(o.tasks),KEY:'data',modal:null,data:fresh(),html:s=>s,button:()=>'',action:()=>'',toast(){},confirm:()=>true});
 vm.runInContext(sync,ctx);return {ctx,run:async (s)=>vm.runInContext(s,ctx),storage};
}
(async()=>{
 const a=device(),b=device(),code='A'.repeat(43);
 await a.run(`syncStoreConfig({code:'${code}',base:fresh(),revision:0});data.tasks.push({id:'a',business:'bubli',title:'Payroll'});syncNow()`);
 assert.equal(remote.revision,1);assert(!JSON.stringify(remote).includes('Payroll'));
 await b.run(`syncStoreConfig({code:'${code}',base:fresh(),revision:0});data.posts.push({id:'b',business:'tradisyon',title:'Cooking class post'});syncNow()`);
 assert.equal(remote.revision,2);await a.run('syncNow()');
 assert.equal(a.ctx.data.posts[0].id,'b');assert.equal(b.ctx.data.tasks[0].id,'a');
 // Offline edits to different records and deletion are merged.
 await a.run("data.tasks[0].title='Payroll done';data.goals.push({id:'g',business:'bizcorner',title:'Sales goal'})");
 await b.run("data.posts=[];syncNow()");await a.run('syncNow()');await b.run('syncNow()');
 assert.equal(b.ctx.data.tasks[0].title,'Payroll done');assert.equal(b.ctx.data.posts.length,0);assert.equal(b.ctx.data.goals.length,1);
 // No redundant writes after the data converges.
 const count=putCount;await a.run('syncNow()');await b.run('syncNow()');assert.equal(putCount,count);
 // Concurrent edits to same record require choice and preserve each until resolved.
 await a.run("data.tasks[0].title='Mac edit'");await b.run("data.tasks[0].title='Phone edit';syncNow()");await a.run('syncNow()');
 assert.equal(a.ctx.data.tasks[0].title,'Mac edit');assert.equal(await a.run('syncConflict.length'),1);
 await a.run("syncNow('local')");await b.run('syncNow()');assert.equal(b.ctx.data.tasks[0].title,'Mac edit');
 // Fresh device downloads instead of replacing cloud.
 const c=device();await c.run(`syncStoreConfig({code:'${code}',base:fresh(),revision:0});syncNow()`);assert.equal(c.ctx.data.tasks[0].title,'Mac edit');
 console.log('PASS: Mac/phone pairing, encryption, merge of independent edits and deletions, no repeated writes, conflict choice, fresh device download.');
})().catch(e=>{console.error(e);process.exit(1)});
