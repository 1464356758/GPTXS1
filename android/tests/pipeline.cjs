'use strict';
const fs=require('node:fs'),path=require('node:path'), vm=require('node:vm'),assert=require('node:assert/strict');
const ui=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/room.js'),'utf8');
const store={},elements={},packets=[];
const env=vm.createContext({location:{origin:'https://appassets.androidplatform.net'},URL,Blob,setTimeout,clearTimeout,AbortController,DOMException,confirm:()=>true,console,
 document:{addEventListener(){},getElementById(k){return elements[k]||={}},querySelectorAll(){return []}},
 window:{scrollTo(){},Reel:{has:()=>true}},setInterval(){},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v}});
const run=s=>vm.runInContext(s,env);
run(ui);
const value=s=>JSON.parse(JSON.stringify(run(s)));
run("slate=newSlate();studio().autoFeed=false;studio().autoHelp=false;studio().limit=10;studio().serial='TENIDEAS';draw()");
const prompts=[],words=Array.from('春夏秋冬山河星火潮雪');
let pause=true;
env.window.Reel.call=(id,kind,body)=>{
 assert.equal(kind,'chat');
 const prompt=JSON.parse(body).messages.at(-1).content;
 packets.push(prompt);let result;
 if(prompt.startsWith('R14')){
   result={insights:value("studio().sources").map(t=>({id:t.id,fit:[4,4,4],quote:t.note.slice(0,9),heart:'熟悉的生活给人安定感',avoid:'原情节不可复制'}))};
 }else if(prompt.startsWith('R15')){
   result={plans:words.map((w,i)=>({slot:i+1,ref:'S'+(i%5+1),place:w+'县',object:w+'字章',relation:w+'村邻里',conflict:w+'村新事件',ending:w+'县的结局'}))};
 }else if(prompt.startsWith('R21')){result={readings:words.map((_,i)=>({slot:i+1,marks:[17,16,17,16,17],why:'结尾动作具体，拍得出来'}))}
 }else if(prompt.startsWith('R02')){
   const n=run('slate.items.length'),w=words[n];
   prompts.push(prompt.slice(0,86));
   result={stories:[{title:w+'到家了',body:w+'站台上的声音。'+Array.from({length:245},(_,i)=>w+'路牌'+i+w).join('')+w+'重新回到了家门口。'}]};
 }else if(/^R1[6-9]/.test(prompt)){
   let input=JSON.parse(prompt.split('\n').at(-1));
   assert(!input.title&&!input.score&&!input.checks);
   if(prompt.startsWith('R18')&&pause){pause=false;setTimeout(()=>env.window.receiveNative(id,{error:'HTTP 500'}),0);return}
   result={code:input.code,role:prompt.slice(0,3),before:'H1',after:'T1',pass:true,quote:input.text.slice(0,7),finding:'动作链成立',fix:'缩短开头说明'};
 }else if(prompt.startsWith('你是 R13')){
   const a=JSON.parse(prompt.split('\n').at(-1));assert(!a.title&&!a.score);
   result={reviews:[{code:a.code,marks:[11,12,11,12,18,8,9],first:'H1',last:Object.keys(a.引用表).at(-1),why:'从出门到回家完成了选择',risk:'中间行程重复过长',fix:'压缩时间交代就好'}]};
 }else throw Error(prompt.slice(0,45));
 setTimeout(()=>env.window.receiveNative(id,{choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}],usage:{total_tokens:10}}),0)
};
(async()=>{
 await run("runChain('full')");
 assert.match(run('storyDanger'),/500/);
 assert.equal(run("studio().plans.length"),10);
 assert.equal(run("slate.items.length"),1);
 assert.equal(new Set(prompts).size,1);
 assert.equal(run("missing(slate.items[0],studio())[0]"),'R18');
 await run("handleMobile('m-resume')");
 assert.equal(run("chart(slate).length"),10,run('storyDanger'));
 assert.equal(new Set(prompts).size,10);
 assert.equal(packets.length,64);
 assert(packets.findIndex(x=>x.startsWith('你是 R13'))<packets.findIndex((x,i)=>i>4&&x.startsWith('R02')));
 assert.equal(packets.filter(s=>s.startsWith('R16')).length,10);
 assert.equal(run("recoverSlate(storyOut(slate.items[0])).items.length"),1);
 assert.equal(run("pref('run32',null)"),null);
 assert.equal(run("Object.keys(studio().notes).length"),10);
 assert.equal(run("new Set(studio().plans.map(x=>x.place)).size"),10);
 assert.throws(()=>run("addAI(slate,studio(),{slot:10},{stories:[{title:'不同标题',body:slate.items[0].body}]})"),/过于相似/);
 assert.throws(()=>run("let q0=slate.items[0];checkAudit(q0,reviewers[1],{code:q0.tag,role:'R17',pass:true,quote:'正文里面没有的话',fix:'修',finding:'有问题'})"),/引文/);
 assert.throws(()=>run("let old=storyOut(slate.items[0]);old.items[0].score.marks[6]=11;recoverSlate(old)"),/0 至 10/);
 assert.equal(run("Object.keys(storyOut(slate.items[0]).workshop.notes).length"),1);
 run("const cfg={...blankTake,text:'路灯旁一只鸟在抖翅膀'}");
 assert.equal(run("makeContent(cfg).duration"),5);
 assert.throws(()=>run("makeContent({...cfg,duration:3})"),/秒/);
 assert.throws(()=>run("makeContent({...cfg,kind:'first'})"),/数量/);
 run("const img='data:image/png;base64,AAAA'");
 const frame=value("makeContent({...cfg,kind:'pair'},[img,img])");
 assert.equal(frame.ratio,'adaptive');assert.deepEqual(frame.content.slice(1).map(x=>x.role),['first_frame','last_frame']);
 assert.equal(run("makeContent({...cfg,kind:'ref'},[img]).content[1].role"),'reference_image');
 assert.equal(run("shots(example()).length"),108);
 assert.equal(run("readFeed('<script type=\"application/ld+json\">'+JSON.stringify({'@graph':[{'@type':'WebPage',dateModified:'2026-01-01'},{'@type':'ItemList',itemListElement:[{position:1,url:'https://www.douyin.com/video/7123456123456555555',name:'小狗走丢后自己回家'}]}]})+'</script>')[0].metric"),'高点赞率榜第 1 · 2026-01-01');
 assert.throws(()=>run("readFeed('no data')"),/未返回/);
 assert.equal(run("safeLink('javascript:alert(1)')"),'');
 console.log('PASS 10 distinct assignments, checkpoint/resume after 500, 40 reviews, 10 anonymous scores, source boundaries, duplicates, image and video requests, 108 demo shots');
})().catch(e=>{console.error(e);process.exitCode=1})
