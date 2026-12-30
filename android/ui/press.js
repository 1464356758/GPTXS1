'use strict';
let activeJob4=null;
const job4=()=>pref('job4',null);
function saveJob4(j){remember('job4',j)}
function launch4(kind){
 const r=race4(),newWork=kind==='write'||kind==='hundred'||kind==='draft';
 const queued=realStories().filter(q=>current4(q)&&!finished4(q));
 const volume=kind==='hundred'?Math.max(0,100-r.pool.length-queued.length):kind==='write'?desk4.n:kind==='draft'?1:0;
 const ids=kind==='hundred'?queued.slice(0,Math.max(0,100-r.pool.length)).map(q=>q.id):
 kind==='audit'?[slate.items[selectionIndex]?.id].filter(Boolean):kind==='auditall'?pending().filter(q=>!!reviewStep4(q)).sort(newest).slice(0,10).map(q=>q.id):[];
 let cap=kind==='study'?1:kind==='jury'?4:kind==='ideas'?6:16*ids.length+(newWork?volume*(kind==='draft'?2:16)+6*Math.ceil(volume/10):0);
 if(!cap)throw Error(kind==='hundred'?'已完成百篇目标，请打开选片。':'没有可处理的稿件');
 const help=studio().autoHelp&&kind!=='study'?2:0;
 return {kind,volume,ids,created:[],batch:[],skip:[],done:[],scans:0,groups:0,cap:cap+help,help,used:0,calls:0,tokens:0,tried:[],stall:0,method:mode,label:'准备',line:desk4.line,brief:slate.brief}
}
function preview4(j){
 const left=Math.max(0,j.cap-j.calls);
 let s=j.kind==='jury'?'将三次分开评阅前十全文，再终审最多三篇。不会生成视频。':j.kind==='study'?'将把本次提供的短篇片段发给 DeepSeek，提炼结构技法。':
 j.kind==='ideas'?'只做灵感发现和预审，不写正文。':j.volume?'本次最多新增 '+j.volume+' 篇。先攒够每组需要的达标灵感，每条只写一篇。'+(j.kind==='draft'?'只写正文，不审读。':'逐篇审读，允许退修时最多改一版。'):'只审所选作品。';
 if(j.kind==='hundred')s+=' 到百篇目标即停。十强复选需另行确认。';
 if(j.kind!=='study')s+=' 仅发送相应步骤所需的线索、偏好、正文与评审材料。';
 return s+'已调用 '+j.calls+' 次，最多再调用 '+left+' 次，含剩余 '+(j.help-j.used)+' 次补救。按实际使用计费，停止后已发请求仍可能计费。请保持前台。继续？'
}
function reconcile4(){
 const used=used4();desk4.queue=desk4.queue.filter(t=>!used.has(t.src.id));
 if(desk4.focus&&used.has(desk4.focus))desk4.focus='';
 desk4.chosen=desk4.chosen.filter(id=>!used.has(id))
}
function next4(j){
 if(j.kind==='jury')return finalTask4();
 if(j.kind==='study')return j.done.length?null:studyTask4();
 reconcile4();
 // Recover an IDB commit even if Android killed the activity before the job cursor was saved.
 for(const seedId of j.batch){
  const ready=slate.items.find(q=>q.lab?.seed?.id===seedId);
  if(ready&&!j.created.includes(ready.id)){j.created.push(ready.id);if(j.kind!=='draft')j.ids.push(ready.id)}
 }
 for(const id of j.ids){
  if(j.done.includes(id)||j.skip.includes(id))continue;
  const q=byId(id),t=reviewStep4(q);
  if(!t){j.done.push(id);continue}
  selectionIndex=slate.items.indexOf(q);
  return {...t,label:'《'+q.title+'》 · '+t.label,qid:id}
 }
 if(j.kind==='audit'||j.kind==='auditall')return null;
 const remaining=j.volume-j.created.length;
 if(j.kind!=='ideas'&&remaining<=0)return null;
 if(j.kind==='hundred'&&race4().pool.length>=100)return null;
 const target=j.kind==='ideas'?10:Math.min(10,remaining);
 let seed=j.batch.map(id=>desk4.queue.find(x=>x.id===id)).find(Boolean);
 if(!seed){
  if(j.batch.length){
   assert(j.batch.every(id=>slate.items.some(q=>q.lab?.seed?.id===id)),'正在写的灵感有变动，请先结束任务，再重新选择。');
   j.batch=[];j.scans=0
  }
  if(desk4.pool.length)return screen4();
  let pool=desk4.queue;
  if(desk4.focus&&j.kind!=='hundred'&&j.kind!=='ideas')pool=pool.filter(s=>s.src.id===desk4.focus);
  if(pool.length<target){
   if(j.scans>=3||desk4.focus&&j.scans>0||desk4.focus&&desk4.past.some(x=>x.src.id===desk4.focus)){
    j.reason='本次保留 '+pool.length+' 条合格灵感，未达 '+target+' 条，停止扩写。可补充评论或另找新灵感。';return null
   }
   return discover4()
  }
  if(j.kind==='ideas')return null;
  j.batch=pool.slice(0,target).map(t=>t.id);j.groups++;
  seed=pool[0]
 }
 return seed.outline?author4(seed):plan4(seed)
}
function insert4(t,x){
 assert(Array.isArray(x.stories)&&x.stories.length===1,'每条灵感只收一篇');
 const seed=t.seed,s=x.stories[0],q=novel(s.title,s.body,'单篇创作 · '+seed.id);
 assert(!used4().has(seed.src.id),'这个灵感已经写过');
 assert(countText(q.body)>=1100,'正文过短，未采用。不自动重写');
 const like=collision(slate,q);assert(!like,'和《'+(like?.title||'')+'》正文重复，已阻止');
 Object.assign(q,{created:Date.now(),updated:Date.now(),aspect:slate.aspect,origin:null});
 q.lab=lab4(q,{...ideaText4(seed),outline:blueprint4(seed.outline)});
 replaceStories(slate,[...slate.items,q]);stateFor(q,studio());selectionIndex=slate.items.length-1;return q
}
async function accept4(t,x,j){
 assert(obj(x)&&!secretPattern.test(JSON.stringify(x)),'响应格式错误或含敏感字段');
 if(t.key==='R14'){desk4.pool=readIdeas4(t,x);j.scans++}
 else if(t.key==='R21'){saveReadings4(x)}
 else if(t.key==='R15'){
  const item=desk4.past.find(p=>p.id===t.seed.id);assert(item,'灵感有变动');const draft=blueprint4(x);
  item.outline=draft;desk4.queue.find(s=>s.id===item.id).outline=draft
 }else if(t.key==='R29'){
  const quote=tidy(x.quote,36);assert(quote.length>=4&&t.body.includes(quote),'拆解必须给出原作中的一处真实短引');
  const method=tidy(x.method,480),risk=tidy(x.risk,320),id=nonce();
  assert(!method.includes(quote)&&!t.body.includes(method),'仅保存可迁移的写法，不能照抄原句');
  desk4.lessons=[{id,method,risk},...desk4.lessons].slice(0,12);desk4.pin=id;study4='';j.done.push(id)
 }else if(t.tags)readFinal4(t,x);
 else{
  const before=t.tag?slate.items.find(x=>x.tag===t.tag):null;
  const saved=before?clone(before):null,record=before?clone(stateFor(before,studio())):null;
  const rev=slate.rev;
  let q;
  try{
   q=t.key==='R02'?insert4(t,x):reviewReply4(t,x);
   q.updated=Date.now();slate.rev++;await commitArticles([q])
  }catch(e){
   if(saved){slate.items[slate.items.findIndex(y=>y.id===saved.id)]=saved;studio().notes[saved.id]=record}
   else if(q){slate.items=slate.items.filter(y=>y.id!==q.id);delete studio().notes[q.id]}
   slate.rev=rev;throw e
  }
  if(t.key==='R02')reconcile4()
 }
 keep4()
}
function retire4(j){
 saveJob4(null);manual4=null;paper='';errored=null;
 const n=j.created.length;
 if(j.kind==='jury')jumpShelf('final');
 else if(j.kind==='study')jump(9);
 else if(j.kind==='ideas'||!n&&j.reason)jump(5);
 else if(!liveView())jumpShelf(j.kind==='draft'?'recent':'all');
 storyStatus=(j.kind==='jury'?'终审已完成。':j.kind==='study'?'已保存技法，未保存原作。':j.kind==='ideas'?'已入围 '+desk4.queue.length+' 条。':'新存 '+n+' 篇，完成双评 '+j.ids.filter(id=>byId(id)&&scored4(byId(id))).length+' 篇。')+(j.reason||'')+(j.skip.length?'另有 '+j.skip.length+' 篇暂停，可在待评中逐一处理。':'')+' 本次共 '+j.calls+' 次模型请求。';draw()
}
function pauseView4(){
 const j=job4();if(!j||active||manual4||manual||page<5||page>9)return '';
 return '<section class="card stop4"><b>进度已保存 · '+E(j.label)+'</b><p>'+E(j.error||'可以继续未完成的步骤。')+'</p><small>已用 '+j.calls+' / '+j.cap+' 次请求　补救 '+j.used+' / '+j.help+'</small><div class="row">'+zb('resume',mode==='gpt'?'继续手动交接':'从断点继续','accept')+zb('cancel','结束任务','mini')+'</div></section>'
}
async function model4(t,j,signal){
 const stop=()=>{if(signal.aborted)throw Error('用户已停止')};
 let prompt=t.prompt,verdict=null;
 for(let a=0;a<2;a++){
  stop();assert(j.calls<j.cap,'已达到本次请求上限');
  j.label=t.label;j.calls++;requests=j.calls;if(j.kind!=='study')saveJob4(j);
  busyMsg=t.key+'　'+j.label+(a?' · 最后一次补救':'');draw();
  let error=null,response=null,temporary=false;
  const timer=setTimeout(()=>controller.abort(),210000);
  try{response=await ask({model,prompt,signal});j.tokens+=response.tokens||0}
  catch(e){stop();error=e;temporary=/^HTTP (429|500|502|503|504)\b/.test(e.message);if(!temporary)throw e}
  finally{clearTimeout(timer)}
  stop();
  if(response){
   try{
    assert(!response.incomplete,'模型回件被截断');
    const x=readPacket(response.raw).x;
    if(/^R1[6-9]$/.test(t.key)&&x.code===t.tag&&typeof x.pass==='boolean'){
     assert(verdict===null||verdict===x.pass,'补救不得改变通过结论');verdict=x.pass
    }
    await accept4(t,x,j);return true
   }catch(e){
    if(storageWarning||e.name==='QuotaExceededError'||/空间不足|写入故事|存储已满/.test(e.message))throw e;
    error=e
   }
  }
  if(a||j.used>=j.help||j.tried.includes(t.id)||['R02','R20','R29'].includes(t.key)||secretPattern.test(response?.raw||'')){
   if(temporary||!t.qid)throw error;
   // A malformed review may not keep the remaining manuscripts waiting.
   j.skip.push(t.qid);j.lastError=error.message;return false
  }
  j.used++;j.tried.push(t.id);saveJob4(j);
  if(temporary)await delayOrStop(signal,3000);
  else prompt=repairPrompt(t,error.message,response.raw)
 }
}
async function press4(kind){
 if(active||loadingSlate)return;
 let j=job4();if(kind!=='resume'&&j)throw Error('请先继续或结束已保存的任务');
 if(['ideas','draft','write','hundred'].includes(kind)&&desk4.direction!==slate.brief){
  if(desk4.past.length||desk4.pool.length){
   if(!confirm('创作方向已变。清空之前的候选和预审记录，按新方向找灵感？已写文章、来源和收藏都会保留。'))return;
   desk4.queue=[];desk4.pool=[];desk4.past=[];desk4.serial++
  }
  desk4.direction=slate.brief;keep4()
 }
 if(kind==='jury')initFinal4();
 if(kind!=='resume')j=launch4(kind);
 assert(j,'没有待继续的任务');
 if(j.kind==='study')assert(study4.trim().length>=120,'请提供至少 120 字');
 if(kind==='resume')assert(j.line===desk4.line&&j.brief===slate.brief,'创作设置已经变化，请结束任务再重新启动');
 if(mode==='deepseek'&&!hasKey('deep')){lastMode=page;jump(11);tip('请先在本机填写 DeepSeek 密钥');return}
 if(mode==='deepseek'&&!confirm(preview4(j)))return;
 storyStatus=storyDanger='';j.error='';activeJob4=j;j.method=mode;requests=j.calls;
 const save=()=>{if(j.kind!=='study')saveJob4(j)};
 if(mode==='gpt'){
  try{
   const t=next4(j);if(!t)return retire4(j);
   j.label=t.label;save();manual4={t,j};paper='';draw();window.scrollTo(0,0);await copy(t.prompt)
  }finally{activeJob4=null}
  return
 }
 active=true;controller=new AbortController();const signal=controller.signal;
 window.scrollTo(0,0);
 try{
  let last='';
  for(let i=0;i<=j.cap+2;i++){
   if(signal.aborted)throw Error('用户已停止');
   const t=next4(j);
   if(!t){retire4(j);return}
   assert(t.id!==last,'上一步没有产生新进展，请先检查回件');
   last=t.id;
   if(t.qid&&!liveView())page=6;
   if(!await model4(t,j,signal)){
    if(++j.stall>=3){
     j.stall=0;
     throw Error('连续三篇出现回件异常，已停止新请求。请检查模型。待处理稿件仍在待评里。最近一次　'+j.lastError)
    }
   }else if(t.qid&&finished4(byId(t.qid)))j.stall=0;
   save()
  }
  throw Error('已达到安全步数上限')
 }catch(e){
  j.error=signal.aborted?'已停止或超时，不自动重发。':'暂停。'+e.message;
  if(j.kind==='study')storyDanger=j.error;
  else save()
 }finally{
  active=false;controller=null;busyMsg='';activeJob4=null;draw();if(!selectedItem)window.scrollTo(0,0)
 }
}
function hand4(){
 const t=manual4.t;
 return '<section class="card">'+headerline(t.key+'　GPT 手动交接',t.label)+details('查看本岗指令',pre(t.prompt))+'<label>只贴 JSON 回件<textarea rows="8" id="hand">'+E(paper)+'</textarea></label><div class="row">'+zb('apply','校验并继续','primary')+zb('recopy','复制','mini')+zb('quit','暂停','mini')+'</div></section>'
}
async function receive4(){
 const {t,j}=manual4;assert(j.kind==='study'||next4(j)?.id===t.id,'稿件或任务已改变');
 await lockBooks(()=>accept4(t,readPacket(paper).x,j));
 paper='';manual4=null;
 if(j.kind==='study')return retire4(j);
 saveJob4(j);await press4('resume')
}
