import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const text=await readFile(new URL('../engine/cloud_worker.js',import.meta.url),'utf8');
const entry=text.replace('null/*REEL_HTML*/','"webpage"');
const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(entry).toString('base64'));
const items=new Map();
const env={BUCKET:{
 async list({prefix}){return {objects:[...items.entries()].filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,customMetadata:v.customMetadata})),truncated:false}},
 async get(k){return items.get(k)},
 async put(k,body,meta){items.set(k,{body,...meta});return {key:k}}
}};
const host='https://localhost.invalid';
const request=(method,path,body,uid='author',origin=host)=>app.fetch(new Request(host+path,{
 headers:{'oai-authenticated-user-id':uid,Origin:origin,'Content-Type':'application/json'},
 method,body:body?JSON.stringify(body):undefined
}),env);
const url='/api/versions',doc={schema:'reel-v1',code:'test',title:'试拍',source:'小说',rev:3,token:'TEST-DONT-STORE',data:{}};
assert.equal((await request('GET',url,null,'')).status,401);
assert.equal((await request('POST',url,doc,'author','https://another.invalid')).status,403);
assert.equal((await request('POST',url,doc)).status,200);
assert.equal((await request('POST',url,doc)).status,200);
const a=await (await request('GET',url)).json();
assert.equal(a.items.length,2);assert.notEqual(a.items[0].key,a.items[1].key);
assert.equal(a.items[0].title,doc.title);
const key=url+'/'+a.items[0].key;
assert.equal((await request('GET',key,null,'reader')).status,404);
const saved=await (await request('GET',key)).json();
assert.equal(saved.source,doc.source);assert.equal(saved.token,undefined);
const real=globalThis.fetch;
globalThis.fetch=async(target,opts)=>{
 assert.equal(target,'https://api.deepseek.com/chat/completions');
 assert.equal(opts.headers.Authorization,'Bearer NOTAREALKEY');
 return Response.json({choices:[{message:{content:'{}'},finish_reason:'stop'}]})};
try{
 const msg=await request('POST','/api/generate',{access:'NOTAREALKEY',payload:{model:'deepseek-flash',messages:[{role:'system',content:'a'},{role:'user',content:'b'}]}});
 assert.equal((await msg.json()).choices[0].message.content,'{}');
}finally{globalThis.fetch=real}
console.log('Cloud mock passed: private versions, ownership, credentials, provider request');
const ballot={schema:'story-slate-1',title:'选稿组',rev:2,code:'storyAAAAAAAA',brief:'测试',aspect:'16:9',token:'MOCKKEY',
 items:[{tag:'Q12345678',id:'12345678',title:'一篇',body:'文章内容',source:'导入',version:1,token:'IGNORE'}]};
const base='/api/stories';
assert.equal((await request('POST',base,doc)).status,422);
assert.equal((await request('POST',url,ballot)).status,422);
assert.equal((await request('POST',base,{...ballot,items:Array(11).fill(ballot.items[0])})).status,422);
assert.equal((await request('POST',base,ballot)).status,200);
assert.equal((await request('POST',base,ballot)).status,200);
const ballots=(await (await request('GET',base)).json()).items;
assert.equal(ballots.length,2);
assert.notEqual(ballots[0].key,ballots[1].key);
assert.equal((await (await request('GET',url)).json()).items.length,2);
const keyStory=base+'/'+ballots[0].key;
assert.equal((await request('GET',keyStory,null,'reader')).status,404);
assert.equal((await request('GET',url+'/'+ballots[0].key)).status,404);
const loaded=await (await request('GET',keyStory)).json();
assert.equal(loaded.items[0].body,ballot.items[0].body);
assert.equal(loaded.items[0].token,undefined);assert.equal(loaded.token,undefined);
console.log('Two storage namespaces, old snapshots, ownership and story filters OK')
