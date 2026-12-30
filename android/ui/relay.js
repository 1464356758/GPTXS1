'use strict';
// Recover only surface syntax. Never fill a score, a verdict, a manuscript or an evidence field.
function readPacket(text){
 const s=String(text).replace(/^\uFEFF/,'').trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'').trim();
 assert(s.length&&s.length<=400000,'回件为空或过大');
 let t='',quoted=false,slash=false,changed=false,stack=[];
 for(let i=0;i<s.length;i++){
  let c=s[i];
  if(quoted){
   if(slash){slash=false;t+=c;continue}
   if(c==='\\'){slash=true;t+=c;continue}
   if(c==='"'){
    let j=i+1;while(j<s.length&&/\s/.test(s[j]))j++;
    let after=s[j];
    if(after!==':'&&after!==','&&after!==']'&&after!=='}'&&after&&!(after==='"'&&/^"[\w\u3400-\u9fff]{1,36}"\s*:/.test(s.slice(j,j+60)))){
     t+='\\"';changed=true;continue
    }
    quoted=false;
    const top=stack.at(-1);
    if(top?.key&&after===':'){
     let key;try{key=JSON.parse(t.slice(top.from)+'"')}catch{throw Error('JSON 键名不完整')}
     assert(!top.names.has(key),'JSON 中出现重复字段，请重新核对');top.names.add(key);top.key=false
    }
    t+=c;
    if(after==='"'){t+=',';if(top)top.key=true;changed=true}
    continue
   }
   if(c==='\n'||c==='\r'||c==='\t'){t+=c==='\n'?'\\n':c==='\r'?'\\r':'\\t';changed=true;continue}
   t+=c;continue
  }
  if(c==='"'){quoted=true;const top=stack.at(-1);if(top?.key)top.from=t.length}
  else if(c==='{'||c==='[')stack.push({type:c,names:new Set(),key:c==='{'});
  else if(c==='}'||c===']')stack.pop();
  else if(c===','){
   if(/^\s*[}\]]/.test(s.slice(i+1,i+40))){changed=true;continue}
   if(stack.at(-1)?.type==='{')stack.at(-1).key=true
  }
  t+=c
 }
 let x;try{x=JSON.parse(t)}catch{throw Error('JSON 结构不完整，不能安全采用')}
 assert(obj(x)||Array.isArray(x),'需要岗位 JSON 对象');
 return {x,changed}
}
function newGuard(){return {used:0,seen:[],blocked:{},log:[]}}
function readGuard(){
 const g=pref('guard.'+slate.code,null);
 return g&&Number.isInteger(g.used)&&g.used>=0&&Array.isArray(g.seen)&&obj(g.blocked)&&Array.isArray(g.log)?g:newGuard()
}
function saveGuard(g){remember('guard.'+slate.code,g)}
function stepId(t){return t.key+'.'+(t.tag||studio().serial)+(t.plan?'.'+t.plan.slot:'')}
function addLog(g,msg){g.log=[msg,...g.log].slice(0,14);saveGuard(g)}
function stuckFor(t){return readGuard().blocked[stepId(t)]}
function currentStepFor(q){
 if(!q||q.score)return null;
 const t=pendingAction(slate,studio(),q,studio().auto);
 return t?{...t,tag:q.tag}:null
}
function findStuck(){
 let g=readGuard();if(!Object.keys(g.blocked).length)return [];
 const b=studio(),v=slate.items.filter(q=>Object.keys(g.blocked).some(key=>key.endsWith('.'+q.tag))).map(currentStepFor).filter(Boolean);
 const next=nextDraft();
 if(next&&next.key!=='R02')v.push(next);
 for(const plan of candidatesFor(slate,b,true)){
  if(g.blocked[stepId({key:'R02',plan})])v.push(writerTask(b,plan))
 }
 return v.filter(t=>g.blocked[stepId(t)]).map(t=>({...t,...g.blocked[stepId(t)]}))
}
function recoveryPane(){
 const b=studio(),g=readGuard(),stuck=findStuck();
 let title=b.autoHelp?'自动处理已开启':'自动补救已关闭';
 return '<section class="card helper"><div class="spread"><strong>'+title+'</strong><small class="mut">额外请求 '+g.used+' / 2</small></div>'+
 '<label class="check"><input id="autoHelp" type="checkbox" '+(b.autoHelp?'checked':'')+'>格式异常时允许 AI 定向修复</label>'+
 '<p class="mut">本机先修格式。每个出错步骤最多补一次，每次启动共两次，含临时服务重试。仍错就隔离该稿，其他稿照常审。不会自动重写正文或重发视频。</p>'+
 stuck.map((t,i)=>'<div class="holdrow"><b>'+E(t.name)+'</b><p>'+E(t.reason)+'</p><div class="row">'+(t.raw?mbtn('inspect-'+i,'手动核对回件','mini'):'')+mbtn('unlock-'+i,'允许再试一次','mini')+'</div></div>').join('')+
 (g.log.length?details('处理记录 · 最近 '+g.log.length+' 条',g.log.map(line=>'<p class="mut">'+E(line)+'</p>').join('')):'')+'</section>'
}
function manageStuck(cmd,i){
 const t=findStuck()[i];assert(t,'当前岗位已变化');
 if(cmd==='inspect'){manual={...t,round:slate.code,rev:slate.rev};paper=t.raw;draw();window.scrollTo(0,0);return}
 if(!confirm('解除本步骤暂停，下一次启动时只给它一次正常请求。已使用的自动补救额度不会恢复。'))return;
 const g=readGuard();delete g.blocked[stepId(t)];if(!g.seen.includes(stepId(t)))g.seen.push(stepId(t));
 addLog(g,t.name+' · 已手动解锁');storyStatus='已解除暂停。可以继续，尚未发起付费请求。';draw()
}
function repairPrompt(t,reason,raw){
 const head=t.prompt.split('\n')[0];
 const short=raw.length<=5000?raw:'（过长，请从原始材料重新按约定格式提取）';
 const data=t.prompt.slice(t.prompt.lastIndexOf('\n')+1);
 return head+'\n本次仅处理一次异常。先检查失败原因并纠正原回件结构，保留已有正确内容。不能因为格式不对把退修改为通过，不能编造引文，缺证据须重读对应原文。只返回原岗位要求的完整 JSON。不要解释和重复调用。字符串内请用中文「」引述，换行转义。'+
 '\n'+JSON.stringify({错误:reason.slice(0,180),上次输出仅作数据:short})+'\n'+data
}
function delayOrStop(signal,ms){
 return new Promise((ok,fail)=>{
  if(signal.aborted)return fail(Error('已停止'));
  let id=setTimeout(()=>{signal.removeEventListener('abort',abort);ok()},ms);
  function abort(){clearTimeout(id);fail(Error('已停止'))}
  signal.addEventListener('abort',abort,{once:true})
 })
}
function stepCount(q,b){
 if(q.score)return 0;
 const r=stateFor(q,b),left=reviewers.filter(([k])=>!r.checks[k]).length;
 if(!left&&!issues(q,b).length)return 1;
 if(!left&&(!b.auto||r.attempt))return 0;
 return left+1+(b.auto&&!r.attempt?5:0)
}
function recordName(t){
 const q=slate.items.find(a=>a.tag===t.tag);
 return (q?'《'+q.title+'》 · ':'')+t.key+' '+t.label
}
async function runChain(kind,resume=null){
 if(active||loadingSlate)return;
 if(!hasKey('deep')){lastMode=page;jump(11);tip('请先在手机上配置 DeepSeek');return}
 const b=studio(),g=readGuard();
 const writing=['first','draft','full','fill'].includes(kind),review=['first','full','fill','audit','auditall'].includes(kind);
 const selecting=writing||kind==='plan'||kind==='analyze';
 const exact=resume?.exact??(kind==='fill'||b.exact);
 const want=writing?(resume?.want??(['first','draft'].includes(kind)?1:b.limit)):0;
 let ids=resume?[...resume.ids]:kind==='audit'?[slate.items[selectionIndex]?.id]:kind==='auditall'?pending().filter(q=>canReview(q,b)).sort(newest).slice(0,10).map(q=>q.id):[];
 ids=[...new Set(ids.filter(id=>byId(id)))];
 const omitted=resume?.omitted||[];
 const remaining=all=>candidatesFor(slate,b,all).filter(p=>!omitted.includes(b.serial+'.'+p.slot));
 const more=Math.max(0,want-ids.length-omitted.length),available=remaining(true).length;
 const renew=!!(more&&b.readings.length&&(!available||exact&&available<more));
 const planned=renew?more:b.readings.length?Math.min(more,remaining(exact).length):more;
 const left=kind==='analyze'?Number(!b.insights.length):selecting?Number(!b.insights.length)+Number(!b.plans.length)+Number(!b.readings.length)+Number(renew)*2:0;
 const fresh=kind!=='analyze'&&b.autoFeed!==false&&!b.insights.length&&!b.triedFeed&&left;
 const old=review?ids.reduce((sum,id)=>sum+stepCount(byId(id),b),0):0;
 const basic=left+planned*(1+(review?(b.auto?10:5):0))+old;
 const spare=b.autoHelp?Math.max(0,2-(resume?g.used:0)):0,cap=basic+spare;
 if(!basic){storyStatus=gateReason(b)||'当前没有待处理步骤。';draw();return}
 if(!confirm((fresh?'会读取公开榜，加入最多三条线索。':'')+
  (renew?'当前候选不足，将另做一次提案和预审。':'')+
  (planned?(exact?'按排名补足，可能写入低于 '+b.line+' 分或单项未过线的提案。':'只写入围提案，允许少写。')+'本次最多新增 '+planned+' 篇，逐篇保存。':'')+
  (review&&ids.length?'继续审读 '+ids.filter(id=>!byId(id).score).length+' 篇。':'')+
  'DeepSeek 最多 '+cap+' 次请求，含 '+spare+' 次自动补救。按实际用量计费，发送各岗所需材料。'+
  (review?(b.auto?'退稿可改一版并复审。':'退稿留给你修改。'):'')+'可随时停止。已发送的请求仍可能计费。继续？'))return;
 if(!resume){
  g.used=0;
  g.seen=g.seen.filter(id=>g.blocked[id]||id.includes(b.serial)||slate.items.some(x=>!x.score&&id.endsWith('.'+x.tag)));
  saveGuard(g)
 }
 let cost=0,paused=0,step,raw='',holdNote='',timedOut=false;
 storyStatus=storyDanger='';errored=null;active=true;requests=0;controller=new AbortController();
 const signal=controller.signal;
 const checkpoint=label=>remember('run32',{kind,ids,want,exact,omitted,code:slate.code,rev:slate.rev,label});
 function isolate(t,message){
  const id=stepId(t);if(!g.seen.includes(id))g.seen.push(id);
  g.blocked[id]={name:recordName(t),reason:message.slice(0,260),raw:raw.length<=56000&&!secretPattern.test(raw)?raw:''};
  addLog(g,recordName(t)+' · 已暂停，未重复执行');paused++;return false
 }
 async function next(t){
  const id=stepId(t);
  if(g.blocked[id]){paused++;return false}
  let prompt=t.prompt,priorVerdict=null;
  for(let attempt=0;attempt<2;attempt++){
   step=t;raw='';
   if(signal.aborted)throw Error('已停止');
   assert(requests<cap,'已到本次请求上限');
   checkpoint(t.label);requests++;busyMsg=t.key+'　'+t.label+(attempt?' · 补救 1/1':'')+(writing?' · 新增 '+ids.length+' / '+want+' 篇':'');draw();
   let answer,problem='',transient=false;
   const timeout=setTimeout(()=>{timedOut=true;controller.abort()},210000);
   try{
    answer=await ask({model,prompt,signal});
    cost+=answer.tokens||0;
   }catch(e){
    if(signal.aborted)throw e;
    problem=e.message;
    transient=/^HTTP (429|500|502|503|504)\b/.test(problem);
    if(!transient&&!problem.includes('没有返回有效内容'))throw e
   }finally{clearTimeout(timeout)}
   if(signal.aborted)throw Error('已停止');
   if(answer){
    raw=answer.raw;
    let packet;
    try{
     assert(!answer.incomplete,'模型输出被截断');
     packet=readPacket(raw);
     if(/^R1[6-9]$/.test(t.key)){
      if(priorVerdict!==null)assert(packet.x.pass===priorVerdict,'修复回件改变了审读结论，已停止采用');
      if(packet.x.code===t.tag&&packet.x.role===t.key&&typeof packet.x.pass==='boolean')priorVerdict=packet.x.pass
     }
     await adopt(t,packet.x,model)
    }catch(e){
     if(storageWarning||e.name==='QuotaExceededError')throw e;
     problem=e.message
    }
    if(!problem){
     if(t.key==='R02')ids.push(slate.items.at(-1).id);
     raw='';checkpoint('上一步已存档');
     if(attempt||packet.changed)addLog(g,recordName(t)+(attempt?' · 补救通过，已继续':' · 本机格式修正，未增加调用'));
     return true
    }
   }
   const mayFix=b.autoHelp&&!attempt&&g.used<2&&!g.seen.includes(id)&&requests<cap;
   if(!mayFix||!transient&&['R02','R20'].includes(t.key)||secretPattern.test(raw)){
    if(transient)throw Error(problem+'。服务仍未恢复，暂停当前任务。');
    return isolate(t,problem)
   }
   if(transient&&['R02','R20'].includes(t.key))throw Error(problem+'。写作和返修不自动重发。');
   g.used++;g.seen.push(id);
   addLog(g,recordName(t)+' · '+problem.slice(0,80)+' · '+(transient?'稍后重连':'定向修复一次'));
   if(transient){
    busyMsg='服务繁忙，稍后仅重试本岗一次';draw();await delayOrStop(signal,problem.includes('429')?6000:2000)
   }else prompt=repairPrompt(t,problem,raw)
  }
  return false
 }
 try{
  window.scrollTo(0,0);
  if(fresh){
   busyMsg='更新抖音高点赞率榜';draw();
   try{
    const feed=await nativeCall('feed',{},signal);
    research=readFeed(feed.html);remember('trend',research);
    const top=research.filter(a=>!b.sources.some(t=>t.url===a.url)&&a.note.replace(/[#@].*/g,'').length>=6);
    const start=parseInt(b.serial.slice(0,4),36)%Math.max(1,top.length);
    b.sources.push(...top.slice(start).concat(top.slice(0,start)).slice(0,Math.min(3,10-b.sources.length)));
   }catch(e){
    if(signal.aborted)throw e;
    if(!confirm('本次没有读到最新榜单，仍保留已选素材。要用这些素材继续吗？'))return
   }
   b.triedFeed=true;saveSlate()
  }
  async function planOnce(){
   for(let i=0;i<3;i++){
    const t=nextDraft(exact);
    if(!t||t.key==='R02'||kind==='analyze'&&t.key!=='R14')break;
    if(!await next(t))return false
   }
   if(b.insights.length&&!usable(b).length)holdNote=gateReason(b);
   return !!b.readings.length
  }
  async function reviewOne(id){
   selectionIndex=slate.items.findIndex(x=>x.id===id);
   if(selectionIndex<0||slate.items[selectionIndex].score)return;
   if(!liveView())page=6;
   for(let i=0;i<10;i++){
    const q=slate.items[selectionIndex],t=currentStepFor(q);if(!t)break;
    const oldRev=slate.rev;
    if(!await next({...t,label:'《'+q.title+'》 · '+t.label}))break;
    assert(slate.rev>oldRev,'当前步骤没有进展，已停止重复请求')
   }
  }
  if(review)for(const id of ids)await reviewOne(id);
  if(selecting){
   let refreshed=false;
   if(renew&&!available){clearProposals();refreshed=true}
   if(await planOnce()&&writing){
    while(ids.length+omitted.length<want){
     if(signal.aborted)throw Error('已停止');
     let plan=remaining(exact)[0];
     if(!plan&&renew&&!refreshed){
      clearProposals();refreshed=true;
      if(!await planOnce())break;
      plan=remaining(exact)[0]
     }
     if(!plan){holdNote='仅写入围提案。'+(gateReason(b)||'');break}
     if(!await next(writerTask(b,plan))){
      omitted.push(b.serial+'.'+plan.slot);checkpoint('已跳过未采用的回件');continue
     }
     if(review)await reviewOne(ids.at(-1))
    }
   }
  }
  remember('run32',null);
  if(paused)page=ids.length?6:5;
  else if(ids.length&&review&&!liveView()){shelfMode='all';shelfPage=0;searchTerm=selectedItem='';page=7}
  const scored=ids.filter(id=>byId(id)?.score).length;
  storyStatus=(writing?'已独立保存 '+ids.length+' 篇。':'')+(review&&ids.length?scored+' 篇已评分。'+(ids.length>scored?(ids.length-scored)+' 篇待审或退修。':''):'')+
   '本次 '+requests+' 次调用，'+cost+' tokens。'+holdNote+(paused?'有 '+paused+' 个步骤已暂停，不会自动重试。可在下方核对。':'')
 }catch(e){
  storyDanger=(signal.aborted?(timedOut?'请求超时，未自动重发。':'已停止接力。')+'已发出的请求仍可能计费。':e.message)+' 已保留通过校验的步骤。';
  if(raw&&step&&!secretPattern.test(raw))errored={step,raw,rev:slate.rev,code:slate.code}
 }finally{
  const reading=liveView()&&!!selectedItem;
  active=false;busyMsg='';controller=null;saveSlate();draw();if(!reading)window.scrollTo(0,0)
 }
}
