'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),a=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/room.js'),'utf8');
function bench4(data={}){
 const calls=[],seq=[],elements={};let generate=fixture4;
 const c=vm.createContext({location:{origin:'https://appassets.androidplatform.net'},URL,Blob,console,confirm:()=>true,
 setTimeout,clearTimeout,setInterval(){},AbortController,DOMException,
 localStorage:{getItem:k=>data[k]||null,setItem:(k,v)=>data[k]=v},
 document:{addEventListener(){},getElementById:k=>elements[k]||={},querySelectorAll:()=>[]},
 window:{scrollTo(){},Reel:{has:()=>true,stop(){},call(id,op,body){
  a.equal(op,'chat');
  const prompt=JSON.parse(body).messages.at(-1).content,role=prompt.slice(0,3);
  const input=JSON.parse(prompt.split('\n').at(-1));calls.push(role);
  if(role==='R22')a.ok(input.text.length<=180);
  if(['R13','R23','R24','R22'].includes(role))a.ok(!input.score&&!input.levels&&!input.title&&!input.checks&&!input.灵感);
  if(role==='R02')seq.push(input.起点.hook);
  const x=generate(role,input,prompt);
  const response=x?.error?x:{choices:[{finish_reason:'stop',message:{content:typeof x==='string'?x:JSON.stringify(x)}}],usage:{total_tokens:2}};
  queueMicrotask(()=>c.window.receiveNative(id,response))
 }}}});
 const r=s=>vm.runInContext(s,c);r(source);
 return {r,data,c,calls,seq,mock:g=>generate=g}
}
let serial4=0;
function fixture4(k,x){
 const code=x.code;
 if(k==='R14')return {ideas:x.线索.map(row=>{
  const w=String.fromCharCode(0x4e00+serial4++);
  return {ref:row.ref,hook:w+'首镜'+w,want:w+'目标'+w,turn:w+'冲突'+w,choice:w+'两难'+w,ending:w+'结果'+w}
 })};
 if(k==='R21')return {readings:x.候选.map(s=>({id:s.id,marks:[17,16,16,17,16],why:'第一次选择后必须做出更难的决定'}))};
 if(k==='R15')return {opening:'赶路',motive:'很急',turns:['送走','讨回'],evidence:'经过双方转手',lost:'平庸的结尾',end:'新选择',voice:'不同语气'};
 if(k==='R02'){
  const w=x.起点.hook[0];
  return {stories:[{title:w+'的故事',body:Array.from({length:142},(_,i)=>w+'站台'+w+'候车'+i+w+'。').join('')}]}
 }
 if(k==='R22')return {code,quote:x.text.slice(0,8),interest:4,why:'他为什么把车票还给陌生人'};
 if(['R16','R17','R18','R19'].includes(k))return {code,role:k,level:4,pass:true,before:'H1',after:'T1',evidence:'M2',finding:'付了额外代价，和前面呼应'};
 if(k==='R20')return {code:x.审读.R16.code,body:x.原作+'最后一点变动。'};
 if(k==='R13'||k==='R23')return {code,marks:[12,13,13,12,16,9,9],fault:'none',first:'H1',middle:'M1',last:'T1',why:'角色在危急时刻替别人作了选择',risk:'中间会让人想跳过一些内容',fix:'删去来回的重复说明'};
 if(k==='R24')return {code,verdict:'ordinary',first:'H1',middle:'M1',last:'T1',case:'普通的情境',against:'后半部分还是缺乏代价'};
 if(['R25','R26','R27'].includes(k)){
  a.equal(x.length,10);a.ok(x.every(v=>v.text.length>1100&&!v.title&&!v.score));
  return {order:x.map((v,i)=>({code:v.code,evidence:'M1',why:'第一镜提问',risk:'结尾说明太多',veto:false}))}
 }
 if(k==='R28'){
  a.equal(x.length,3);return {winner:'P2',compare:x.map(v=>({code:v.code,evidence:'H1',why:'与另一篇不同'})),why:'只用一个行为说明动机',risk:'要交代清楚证物',trial:['第一镜','第二镜','第三镜']}
 }
 throw Error('unexpected '+k)
}
async function verify(){
 let suite=bench4(),r=suite.r;
 await r("press4('hundred')");
 a.equal(r('realStories().length'),100,r('JSON.stringify(job4())'));
 a.equal(new Set(suite.seq).size,100);a.equal(r('new Set(realStories().map(q=>q.lab.seed.src.id)).size'),100);
 a.equal(r('race4().eligible.length'),100);a.equal(r('race4().ten.length'),10);
 a.equal(suite.calls.filter(x=>x==='R02').length,100);
 a.equal(suite.calls.filter(x=>x==='R13').length,100);a.equal(suite.calls.filter(x=>x==='R23').length,100);
 a.deepEqual(suite.calls.slice(0,11),['R14','R21','R15','R02','R22','R16','R17','R18','R19','R13','R23']);
 a.equal(r("job4()"),null);a.equal(r("currentFinal4()"),null);
 await r("press4('jury')");
 a.deepEqual(suite.calls.slice(-4),['R25','R26','R27','R28']);
 a.equal(r("currentFinal4().result.winner===standings4(currentFinal4())[1].tag"),true);
 a.ok(r("finalText4().includes('第一镜')"));
 const count=suite.calls.length;await r("press4('jury')");a.equal(suite.calls.length,count);
 const store=JSON.parse(r("bookBundle()"));a.equal(store.rounds.length,100);
 const b=bench4(suite.data);b.c.saved=store;
 b.r("restoreSettings(pref('desk32',null));mergeCandidates(saved.rounds.flatMap(q=>splitLegacy(q.set)))");
 a.equal(b.r('race4().eligible.length'),100);a.ok(b.r('currentFinal4().result.winner'));
 b.r("race4().ten[2].tag='Q99999999'");a.equal(b.r("currentFinal4()"),null);
 const low=bench4();low.mock((k,x)=>{const y=fixture4(k,x);if(k==='R21')y.readings.forEach(t=>t.marks=[10,20,20,20,20]);return y});
 await low.r("press4('write')");a.equal(low.calls.length,6);a.equal(low.r("realStories().length"),0);
 const focused=bench4();focused.mock((k,x)=>{if(k==='R14'){a.equal(x.线索.length,1);a.equal(x.线索[0].文字,'别等了')}return fixture4(k,x)});
 await focused.r("note4='别等了';addInputs4(true);press4('write')");a.equal(focused.r('realStories().length'),1);
 const hi=bench4();hi.mock((k,x)=>{const v=fixture4(k,x);if(k==='R13'||k==='R23')v.marks=[15,14,14,14,19,9,9];return v});
 await hi.r("desk4.n=1;press4('write')");a.equal(hi.calls.at(-1),'R24');a.equal(hi.r('scoreOf(slate.items[0])'),89);
 a.equal(hi.r("(()=>{const q=slate.items[0];q.lab.a.fault='logic';return totalOf(decision4(q).marks)})()"),59);
 const repair=bench4();let reject=true;
 repair.mock((k,x)=>{const v=fixture4(k,x);if(k==='R16'&&reject){reject=false;v.pass=false;v.level=1;v.fix='加一句来源'}return v});
 await repair.r("desk4.n=1;press4('write')");a.equal(repair.r("slate.items[0].version"),2);
 a.equal(repair.calls.filter(k=>k==='R22').length,2);a.equal(repair.calls.filter(k=>k==='R20').length,1);
 const down=bench4();let stop=true;
 down.mock((k,x)=>{if(k==='R18'&&stop){stop=false;return {error:'HTTP 402'}}return fixture4(k,x)});
 await down.r("desk4.n=2;press4('write')");a.ok(down.r("job4().error.includes('402')"));await down.r("press4('resume')");
 a.equal(down.seq.length,2);a.equal(down.calls.filter(k=>k==='R16').length,2);a.equal(down.r("race4().scores.length"),2);
 const errors=bench4();errors.mock((k,x)=>k==='R17'?'bad json':fixture4(k,x));
 await errors.r("desk4.n=4;press4('write')");a.equal(errors.calls.filter(k=>k==='R17').length,5);a.equal(errors.r('pending().length'),3);
 a.ok(errors.r("job4().error.includes('连续三篇')"));a.equal(errors.r("job4().used"),2);
 await errors.r("press4('resume')");a.equal(errors.r('pending().length'),4);a.equal(errors.calls.filter(k=>k==='R17').length,6);
 const no=bench4();no.c.confirm=()=>false;await no.r("press4('hundred')");a.equal(no.calls.length,0);
 console.log('PASS 100 distinct ideas and novels, two grades, 10 finalists and 3 full comparisons, independent pick, migration, gates, short comment, 94 challenge, hard fault, bounded retry and resumption');
}
if(require.main===module)verify().catch(e=>{console.error(e);process.exitCode=1});
module.exports={bench4,fixture4};
