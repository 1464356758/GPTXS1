const vm=require('node:vm'),fs=require('node:fs'),test=require('node:assert/strict');
const sim=(name)=>{
 const store={},el={},listeners={};let calls=0;
 const ctx=vm.createContext({
  document:{getElementById:(k)=>el[k]??={id:k,innerHTML:'',value:'',textContent:''},querySelectorAll:()=>[],addEventListener:(k,f)=>listeners[k]=f},
  console,location:{origin:'null'},window:{scrollTo(){},addEventListener(){}},clearTimeout,setTimeout:(f,d)=>0,AbortController,confirm:()=>true,
  localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},
  fetch:async(url,x)=>{
    calls++;test.equal(url,'https://api.deepseek.com/chat/completions');test.equal(x.headers.Authorization,'Bearer fake1234TEST');
    const q=JSON.parse(x.body);
    test.equal(q.model,'deepseek-flash');test.equal(q.response_format.type,'json_object');
    const reply=[{brief:'立项',limits:'人物不改'},{spine:'危机',keep:'保留',cut:'删去',cost:'代价',change:'重复'}][calls-1];
    if(!reply)return {ok:false,status:429};
    return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(reply)},finish_reason:'stop'}],usage:{total_tokens:34}})}
  }
 });
 const html=fs.readFileSync('out/'+name+'.html','utf8');
 test.equal((html.match(/<script>/g)||[]).length,1);
 const script=html.split('<script>')[1].split('</script>')[0],run=s=>vm.runInContext(s,ctx);
 run(script);
 return {store,el,run,listeners,get calls(){return calls}}
};
(async()=>{
 for(const edition of ['deepseek','gpt']){
 const {run,el,store}=sim(edition);
 test.match(el.root.innerHTML,/写故事/);run('jump(0)');test.match(el.root.innerHTML,/把短篇拍成动画/);
 run('start(example())');test.equal(run('current(p)'),'R08');test.equal(run('shots(p).length'),108);
 test.equal(run('makeRows(p).at(-1).end'),600);
 test.equal(run('shots(p).filter(r=>r.pilot).length'),11);
 test.equal(run('shots(p).filter(r=>r.reuse).length'),6);
 test.equal(run('srt(shots(p))'),fs.readFileSync('out/demo/subtitles.srt','utf8'));
 for(let i=0;i<5;i++){run('jump('+i+')');test.ok(el.root.innerHTML.length>240)}
 run("jump(2);onlyPilot=true;shotN=10;draw()");test.match(el.root.innerHTML,/S108/);
 const raw=run('json(snapshot(p))');
 test.equal(run('current(restore(snapshot(p)))'),'R08');
 if(edition==='gpt')fs.writeFileSync('out/smoke.json',raw);
 test.throws(()=>run("accept(p,'R08',{})"));
 test.ok(!run("packet(p,'R11')").includes("林青"));
 run("const allData=clone(p.data);rollback(p,'R06-05','改镜')");
 test.equal(run('current(p)'),'R06-05');test.equal(run('makeRows(p).length'),33);
 test.throws(()=>run("const bad=clone(allData['R06-05']);bad.shots[0][0]++;accept(p,'R06-05',bad)"),/本场/);
 test.match(run("packet(p)"),/指定一场/);
 run("p=example();rollback(p,'R04','重审');accept(p,'R04',{verdict:'REVISE',evidence:'剧本未过',repair:'第三场重写'})");
 test.equal(run('current(p)'),'R03');test.match(run('p.change'),/第三场/);
 run("p=example();p.data['R06-L'].links[0].setup='S500'");
 test.throws(()=>run('restore(p)'),/伏笔/);
 run("p=create({title:'<img src=1 onerror=alert(1)>',note:'a',aspect:'9:16',source:'短篇'});jump(1)");
 test.ok(!el.root.innerHTML.includes('<img src=1'));
 test.equal(run("csv([['=1']]).includes(\"'=1\")"),true);
 test.ok(!Object.values(store).join('').includes('fake1234TEST'));
 console.log('Tested',edition,'demo roundtrip, shot coverage, rollback, roles, XSS, SRT');
 }
 const c=sim('deepseek');
 await c.run("form.title='试验';form.source='原文';action('new')");
 await c.run("token='fake1234TEST';budget=3;run()");
 test.equal(c.calls,3);test.equal(c.run('current(p)'),'R03');test.match(c.run('callInfo'),/429/);
 test.ok(!Object.values(c.store).join('').includes('fake1234TEST'));
 await c.run("ask({model,token,prompt:'test'},async()=>{throw Object.assign(new Error('stopped'),{name:'AbortError'})}).catch(e=>{if(e.name!=='AbortError')throw e})");
 await c.run("ask({model,token,prompt:'test'},async()=>({ok:true,json:async()=>({choices:[{message:{content:'['},finish_reason:'length'}]})})).then(x=>assert(x.incomplete,'truncated returned as OK'))");
 console.log('Tested DeepSeek request mock, limit, 429, abort, truncation, no API key in project');
})().catch(e=>{console.error(e.stack?.slice(-1100));process.exitCode=1})
