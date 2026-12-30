'use strict';
const test=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const file=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/room.js'),'utf8');
function bench(data={}){
 const calls=[],elements={};let answer=()=>{};
 const env=vm.createContext({location:{origin:'https://appassets.androidplatform.net'},URL,Blob,setTimeout:(fn,n)=>setTimeout(fn,n===2000||n===6000?10:n),clearTimeout,AbortController,DOMException,confirm:()=>true,console,
  document:{addEventListener(){},getElementById(k){return elements[k]||={}},querySelectorAll(){return []}},
  window:{scrollTo(){},Reel:{has:()=>true,stop(){},call(id,k,body){
   const p=JSON.parse(body).messages.at(-1).content;
   let kind=p.startsWith('你是 R13')?'R13':p.slice(0,3);
   calls.push(kind);const v=answer(kind,JSON.parse(p.split('\n').at(-1)),p);
   const result=v?.error?v:{choices:[{finish_reason:'stop',message:{content:typeof v==='string'?v:JSON.stringify(v)}}],usage:{total_tokens:5}};
   setTimeout(()=>env.window.receiveNative(id,result),0)
  }}},setInterval(){},localStorage:{getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v}});
 const run=s=>vm.runInContext(s,env);
 run(file);run('studio().autoFeed=false;');
 return {run,calls,data,mock(fn){answer=fn},env}
}
const chars=Array.from('壹贰叁肆伍陆柒捌玖拾');
const mkStory=w=>({title:w+'记事',body:w+'带着门票走进了船舱。'+Array.from({length:190},(_,i)=>w+'戴上眼镜'+i+w).join('')+w+'听到汽笛就背过身笑了。'});
const ok=(role,a,p)=>{
 if(role==='R14')return {insights:a.map((s,i)=>({id:s.id,fit:i>1?[3,1,2]:[4,4,4],quote:s.note.slice(0,8),heart:'具体的生活选择',avoid:'避开原作关键道具'}))};
 if(role==='R15'){
  test.equal(a.共情.length,2);test.ok(a.委托.every(x=>['S1','S2'].includes(x.ref)));
  return {plans:a.委托.map(({slot,ref},i)=>{const w=chars[i];return {slot,ref,place:w+'村',relation:w+'村的司机和学生',object:w+'字章',conflict:w+'的麻烦',ending:w+'各自抬手'}})}
 }
 if(role==='R21')return {readings:a.提案.map(({slot})=>({slot,marks:slot===6?[9,20,20,20,20]:slot===9?[20,20,20,20,20]:slot<5?[17,17,17,17,17]:[12,12,12,12,12],why:'结尾可以拍到人物的决定'}))};
 if(role==='R02')return {stories:[mkStory(chars[a.本篇必须落实.slot-1])]};
 if(role==='R13')return {reviews:[{code:a.code,marks:[13,13,11,11,16,9,9],first:'H1',last:'T3',why:'开篇和收尾的呼应很好',risk:'中段稍微有点长',fix:'删除两句重复的话'}]};
 if(role==='R16')return {code:a.code,role,before:'H1',after:'T3',pass:true,finding:'动作成立'.repeat(210),fix:'补指向'};
 return {code:a.code,role,pass:true,evidence:'M1',finding:'收尾可以为开头的动作提供依据'};
};
async function cases(){
 const x=bench(),r=x.run;
 x.mock(ok);test.equal(r('studio().limit'),1);await r("studio().limit=3;runChain('full')");
 test.equal(r('slate.items.length'),3,r('storyDanger'));test.equal(r('chart(slate).length'),3);
 test.equal(x.calls.length,21);test.equal(r('usedSlots(slate,studio()).has(9)'),true);
 test.equal(r('usedSlots(slate,studio()).has(6)'),false);
 test.equal(r("readGuard().used"),0);test.ok(r("Object.values(studio().notes)[0].checks.R16.finding.length")>720);
 test.match(r("Object.values(studio().notes)[0].checks.R19.fix"),/未提出/);
 test.equal(r("storyOut(slate.items[0]).origin.slot"),9);
 await r("runChain('full')");test.equal(x.calls.length,33);test.equal(r('standings().ranked.length'),5);
 const none=bench();none.mock((k,a,p)=>{const v=ok(k,a,p);if(k==='R14')v.insights.forEach(t=>t.fit=[1,1,1]);return v});
 await none.run("runChain('full')");test.deepEqual(none.calls,['R14']);test.equal(none.run('slate.items.length'),0);
 const weak=bench();weak.mock((k,a,p)=>{const v=ok(k,a,p);if(k==='R21')v.readings.forEach(t=>t.marks=[9,20,20,20,20]);return v});
 await weak.run("runChain('full')");test.deepEqual(weak.calls,['R14','R15','R21']);test.equal(weak.run('slate.items.length'),0);
 weak.run("decide('pin',2)");await weak.run("runChain('first')");test.equal(weak.run("chart(slate).length"),1);
 test.equal(weak.calls.length,9);test.equal(weak.run("usedSlots(slate,studio()).has(2)"),true);
 const local=bench();
 local.env.bad='{"finding":"人物说"等我"的动作" "pass":true,}';
 test.equal(local.run('readPacket(bad).x.finding'),'人物说"等我"的动作');
 test.throws(()=>local.run("readPacket('{\"pass\":false,\"pass\":true}')"),/重复/);
 test.throws(()=>local.run("readPacket('{\"pass\":tr')"),/完整/);
 const faults=bench();faults.env.articles=chars.slice(0,4).map(mkStory);
 faults.run("addDrafts(slate,articles,'手动');saveSlate()");
 const tags=JSON.parse(faults.run('JSON.stringify(slate.items.map(q=>q.tag))'));
 faults.mock((k,a,p)=>{
  if(k==='R17'&&tags.indexOf(a.code)<3)return '{"role":"R17","finding":"缺一个括号"';
  return ok(k,a,p)
 });
 await faults.run("runChain('auditall')");
 test.equal(faults.run('readGuard().used'),2);test.equal(faults.run('findStuck().length'),3);
 test.equal(faults.run('chart(slate).length'),1);test.equal(faults.calls.length,13);
 const back=bench(faults.data);
 back.env.backup=JSON.parse(faults.run("bookBundle()"));
 back.run("restoreSettings(pref('desk32',null));mergeCandidates(backup.rounds.flatMap(x=>splitLegacy(x.set)))");back.mock(ok);await back.run("runChain('auditall')");
 test.equal(back.calls.length,0);test.equal(back.run('readGuard().used'),0);
 back.run("manageStuck('unlock',0)");await back.run("runChain('auditall')");
 test.equal(back.calls.length,4);test.equal(back.run('chart(slate).length'),2);
 const targeted=bench();let tripped=false;targeted.env.article=mkStory('船');targeted.run("addDrafts(slate,[article],'手动')");
 targeted.mock((k,a,p)=>{
  if(k==='R17'){
   if(!tripped){tripped=true;return 'not-json'}
   test.ok(p.includes('上次输出仅作数据')&&p.includes('not-json'))
  }
  return ok(k,a,p)
 });
 await targeted.run("runChain('auditall')");
 test.equal(targeted.calls.length,6);test.equal(targeted.run('chart(slate).length'),1);
 test.throws(()=>targeted.run("checkAudit(slate.items[0],reviewers[1],{role:'R17',code:slate.items[0].tag,pass:false,evidence:'M1',finding:'要修改'})"),/fix/);
 for(let code of [401,402,403,429,500]){
  const t=bench();t.mock(()=>({error:'HTTP '+code}));
  await t.run("runChain('first')");test.equal(t.calls.length,code>=429?2:1);
  test.match(t.run('storyDanger'),new RegExp(String(code)));
  test.ok(t.run("pref('run32',null).label"));test.equal(t.run('slate.items.length'),0)
 }
 const noRepeat=bench();noRepeat.mock((k,a,p)=>k==='R02'?'not json':ok(k,a,p));await noRepeat.run("runChain('first')");
 await noRepeat.run("runChain('first')");test.equal(noRepeat.calls.filter(x=>x==='R02').length,1);
 await singleStoryCases();
 console.log('PASS two gates, 21 calls for 3 stories, all-reject, manual override, long feedback, quotes, optional fix on pass, no forged approval, per-run budget, isolated jobs, resume, HTTP, no double writing');
}
cases().catch(e=>{console.error(e);process.exitCode=1})
async function singleStoryCases(){
 const suite=bench(),r=suite.run;
 const letters=Array.from('风雨晴雾云天雷电雪冰雹霜潮月');
 let serial=0;
 function weak(k,a,p){
  const data=ok(k,a,p);
  if(k==='R21')data.readings.forEach(({marks},i)=>{marks.splice(0,5,12+i%6,14,13,15,15)});
  if(k==='R02')data.stories=[mkStory(letters[serial++])];
  return data
 }
 suite.mock(weak);
 await r("studio().line=90;studio().limit=10;runChain('full')");
 test.equal(r("realStories().length"),0);
 test.equal(suite.calls.length,3);
 test.match(r("ideaInput()"),/m-fill/);
 suite.env.confirm=()=>false;
 await r("handleMobile('m-fill')");test.equal(suite.calls.length,3);
 suite.env.confirm=()=>true;
 await r("handleMobile('m-ten')");await r("runChain('full')");
 test.equal(r("realStories().length"),10,r('storyDanger'));
 test.equal(suite.calls.length,63);
 test.equal(r("standings().ranked.length"),10);
 test.equal(r("new Set(standings().ranks.values()).size"),1);
 test.equal(r("JSON.parse(bookBundle()).rounds.every(x=>x.set.items.length===1 && Object.keys(x.set.workshop.notes).length===1)"),true);
 const oldId=r("slate.items[0].id"),tag=r('slate.items[4].tag');
 await r("bookAction('bk-star-'+slate.items[0].id)");
 await r("handleMobile('m-one');studio().line=70;runChain('full')");
 test.equal(r("realStories().length"),11,r('storyDanger'));
 test.equal(suite.calls.length,71); // R15, R21 and six for one new story.
 test.equal(r('slate.items[0].id'),oldId);
 test.equal(r('slate.items[0].star'),true);
 test.equal(r("slate.items[0].origin.serial!==slate.items[10].origin.serial"),true);
 r("slate.items[1].score.marks[0]=14;slate.items[0].score.marks[0]=10");
 test.equal(r("standings().ranks.get(slate.items[0].id)"),11);
 test.equal(r("standings().ranks.get(slate.items[1].id)"),1);
 test.match(r("shelfMode='star';shelfItems()"),/旧版评分 · 待复评/);
 await r("storyAction('sl-edit-0');entry.body+='另一个收尾。';storyAction('sl-keep')");
 test.equal(r("slate.items[0].star&&!slate.items[0].score&&slate.items[0].version===2"),true);
 test.equal(r("slate.items[4].tag"),tag);
 test.equal(r("standings().ranked.length"),10);
 const pendingId=r('slate.items[0].id');
 await r("studio().line=70;runChain('first')");
 test.equal(r("pending()[0].id"),pendingId);test.equal(r('standings().ranked.length'),11);
 test.equal(r("Object.keys(stateFor(pending()[0],studio()).checks).length"),0);
 const broken=bench();let hits=0;broken.mock((k,a,p)=>k==='R02'&&++hits===2?'invalid':ok(k,a,p));
 await broken.run("studio().limit=3;runChain('full')");
 test.equal(broken.calls.filter(k=>k==='R02').length,3);
 test.equal(broken.run('standings().ranked.length'),2);
 test.equal(broken.run('findStuck().length'),1);
 const box=bench();let reorder=0;
 box.mock((k,a,p)=>{let d=ok(k,a,p);if(k==='R17'&&!reorder++){d.pass=false;d.fix='重排证据的出场次序'}
 if(k==='R20')return {code:box.run('slate.items[0].tag'),body:a.原作+'汽笛停了。'};return d});
 await box.run("runChain('full')");
 test.equal(box.run("slate.items[0].version===2&&!!slate.items[0].score&&!!storyOut(slate.items[0]).origin.reading&&stateFor(slate.items[0],studio()).history.length===1"),true,box.run('storyDanger'));
 console.log('PASS strict zero, cancellation, explicit 10, 11th new proposal, tie and filtered global ranks, single edit, new work isolation, one malformed draft, revision history');
}
