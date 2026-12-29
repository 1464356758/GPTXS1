const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function simulate(edition,store={}){
 const elements={},calls=[],events={},downloads=[],pastes=[];let index=0;
 const ctx=vm.createContext({location:{origin:'null'},document:{getElementById:id=>elements[id]??={innerHTML:'',value:'',click(){}},addEventListener:(k,cb)=>events[k]=cb,querySelectorAll:()=>[]},
 window:{scrollTo(){},addEventListener(){}},localStorage:{getItem:k=>store[k],setItem:(k,s)=>store[k]=s},navigator:{clipboard:{writeText:async v=>pastes.push(v)}},
 confirm:()=>true,setTimeout:()=>1,clearTimeout:()=>{},AbortController,console,downloads,
 fetch:async(url,opts)=>{
  const prompt=JSON.parse(opts.body).messages[1].content;calls.push(prompt);
  assert.equal(url,'https://api.deepseek.com/chat/completions');
  let v;
  if(prompt.startsWith('你是 R02')){
   const n=++index;
   v={stories:[{title:'阅稿隐藏标题'+n,body:'那天我出门走了第'+n+'条小路。\n一条白狗趴在出口，等我过去就跑回了家。'}]}
  }else{
   const a=JSON.parse(prompt.split('\n').at(-1));
   assert.equal(a.length,1);assert(!prompt.includes('阅稿隐藏标题'));assert(!prompt.includes('先前评语'));
   assert.deepEqual(Object.keys(a[0]),['code','text']);
   const n=Number(a[0].text.match(/第(\d+)条/)[1]);
   v={reviews:[{code:a[0].code,marks:[n,10,11,10,15,7,9],first:'那天我出门',last:'跑回了家',why:'先前评语只用于隔离测试',risk:'只有开头没有明显转折',fix:'再增加一次开门的犹豫'}]}
  }
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(v)},finish_reason:'stop'}]})}
 }});
 const src=fs.readFileSync('out/'+edition+'.html','utf8').split('<script>')[1].split('</script>')[0];
 const run=s=>vm.runInContext(s,ctx);run(src);run("download=(name,body)=>downloads.push({name,body})");
 return {ctx,run,events,elements,downloads,pastes,calls,store,act:k=>run('action('+JSON.stringify(k)+')')}
}
(async()=>{
 for(const edition of ['gpt','deepseek']){
 const {run,act,elements,downloads,store,pastes,calls,ctx}=simulate(edition);
 assert.equal(run("page"),5);assert.equal(run("KIT.roles.length"),14);
 await act('sl-example');assert.equal(run("page"),7);assert.equal(run("slate.items.length"),10);assert.match(elements.root.innerHTML,/别开导航/);
 assert.equal(run("scoreOf(chart(slate)[0])"),90);
 assert.equal(run("champions(slate).length"),1);assert.equal(run("recoverSlate(storyOut()).items.length"),10);
 await act('sl-save');await act('sl-csv');await act('sl-report');await act('sl-export-0');
 assert.equal(downloads.length,4);assert.equal(JSON.parse(downloads[0].body).schema,'story-slate-1');
 assert(downloads[1].body.includes('动画可拍性'));assert(!downloads[3].body.includes('逃跑的门神'));
 const original=run("json(slate)");await act('sl-film-0');
 assert.equal(run('current(p)'),'R00');assert.equal(run('p.source===slate.items[0].body'),true);
 assert(!run("json(p)").includes("逃跑的门神"));assert.equal(run('slate.items.length'),10);assert.equal(calls.length,0);
 const previous=run('p.source');
 await act('sl-edit-0');run("storyChanged('sl-text',entry.body+'\\n新版本。')");await act('sl-keep');assert.equal(run("chart(slate).length"),9);assert.equal(run("champions(slate).length"),0);
 assert.equal(run('p.source'),previous);assert.equal(run('slate.items[0].version'),2);assert.equal(run('slate.picked'),null);
 const restored=simulate(edition,store);assert.equal(restored.run('chart(slate).length'),9);assert.equal(restored.run('p.source'),previous);
 await act('t6');await act('sl-eval-all');assert(!pastes.at(-1).includes('别开导航'));assert(!pastes.at(-1).includes('教学示范'));assert(!pastes.at(-1).includes('逃跑的门神'));
 ctx.oldData=JSON.parse(original);
 assert.throws(()=>run("rate(slate,oldData.items[0].score,'重放')"),/编号/);
 await act('sl-new');ctx.testFiles=[{name:'作品甲.txt',size:99,text:async()=> '甲今天很好，雨停了。'},{name:'作品乙.md',size:99,text:async()=> '乙今天吃得很好。'}];await run('takeStoryFiles(testFiles,true)');assert.equal(run('slate.items.length'),2);
 assert.throws(()=>run("addDrafts(slate,[{title:'新篇',body:'甲今天 很好 雨停了'}],'文件')"),/重复/);
 await act('sl-new');await act('sl-editor-batch');run("storyChanged('sl-import','甲篇\\n第一篇是这样的。\\n===\\n乙篇\\n第二篇是那样的。')");await act('sl-batch');assert.equal(run('slate.items.length'),2);
 await act('sl-copy-all');assert(pastes.at(-1).includes('请写 8 篇'));assert.equal(calls.length,0);
 await act('sl-new');run("storyChanged('sl-name','<img src=x onerror=fail>');storyChanged('sl-text','<script>一个故事</script>')");await act('sl-keep');assert(!elements.root.innerHTML.includes('<img src=x'));
 run("slate=sampleSlate();globalThis.scope=slate.items.map(q=>q.score);slate.items.forEach(q=>q.score=null)");
 assert.throws(()=>run("rate(slate,[scope[0],{...scope[1],marks:[15,16,12,12,11,4,6]}],'GPT')"),/整数/);
 assert.equal(run("chart(slate).length"),0);
 assert.throws(()=>run("rate(slate,{...scope[0],last:'这不是原文'},'GPT')"),/引文/);
 assert.throws(()=>run("rate(slate,[scope[1],scope[1]],'GPT')"),/两次/);
 await act('t6');run("reply=json({reviews:scope.reverse()})");await act('sl-rate');
 assert.equal(run('page'),7);assert.equal(run("chart(slate).length"),10);assert.equal(run('chart(slate)[0].title'),'别开导航');
 run("slate.items[1].score.marks=slate.items[0].score.marks.slice()");
 assert.equal(run("champions(slate).length"),2);
 run("slate.items[1].score.marks[4]--;slate.items[1].score.marks[1]++");
 assert.equal(run("champions(slate)[0].title"),'别开导航');
 await act('sl-resetgrades');assert.equal(run('chart(slate).length'),0);
 assert.throws(()=>run("rate(slate,scope,'旧盲评')"),/编号/);
 for(const page of [0,1,2,3,4,5,6,7,8]){await act('t'+page);assert(elements.root.innerHTML.length>60)}
 console.log(edition,'story forms, manual handoff, importing, blind IDs, evidence, ranking, top pick, isolation and rollback OK')
 }
 const {act,run,calls,store}=simulate('deepseek');
 run("token='THIS_IS_A_TEST_KEY';slate.brief='日本乡村电影';");
 await act('sl-make-more');assert.equal(run('slate.items.length'),10);assert.equal(calls.length,10);assert(calls[9].includes('阅稿隐藏标题1'));
 await act('sl-judge-one');assert.equal(run('chart(slate).length'),1);
 await act('sl-judge-more');assert.equal(calls.length,20);assert.equal(run('current(filmFor(slate,champions(slate)[0]))'),'R00');
 assert.equal(run('champions(slate)[0].title'),'阅稿隐藏标题10');assert(!JSON.stringify(store).includes('THIS_IS_A_TEST_KEY'));
 await act('sl-resetgrades');run("globalThis.oldFetch=fetch;fetch=async()=>({ok:false,status:429})");await act('sl-judge-more');assert.match(run('storyDanger'),/429/);assert.equal(run('pending().length'),10);
 run("fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:'{}'},finish_reason:'length'}]})})");await act('sl-judge-more');assert.match(run('storyDanger'),/截断/);assert.equal(run('pending().length'),10);
 run("fetch=async()=>{controller.abort();throw Object.assign(new Error('stop'),{name:'AbortError'})}");await act('sl-judge-more');assert.match(run('storyDanger'),/停止/);assert.equal(run('pending().length'),10);
 run('fetch=oldFetch');await act('sl-judge-more');assert.equal(calls.length,30);assert.equal(run('pending().length'),0);
 console.log('Mocked 10 separate writing calls and 10 separate reviews; errors, abort and resume OK')
})().catch(e=>{console.error(String(e.stack).slice(-1250));process.exitCode=1})
