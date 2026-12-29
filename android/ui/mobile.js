'use strict';
let research=pref('trend',[]), samples=pref('picks',[]), lastMode=5, manual=null, paper='', errored=null, requests=0;
let selectionIndex=0, busyMsg='', hold=false, sourceDraft='', extraDraft='', searchTerm='';
const studio=()=>slate.workshop||(slate.workshop=snapshotBank());
const activeSet=()=>studio().sources;
const allSources=()=>[...new Map([...samples,...research,...librarySamples,...activeSet()].map(v=>[v.id,v])).values()];
const warning=m=>'<div class="notice">'+E(m)+'</div>';
const headerline=(a,b)=>'<div class="over">'+E(a)+'</div><h2>'+E(b)+'</h2>';
const mbtn=(a,label,c='',off=false)=>btn('m-'+a,label,c,off);
function keyOptions(){return mode==='gpt'?'':'<div class="row">'+mbtn('settings',hasKey('deep')?'已配置 · '+model:'设置 DeepSeek 密钥','mini')+'</div>'}
function api(){
 return '<section class="card api">'+keyOptions()+'<label>连续制作上限'+choose('budget',[[1,'本次 1 次'],[3,'最多 3 次'],[6,'最多 6 次'],[12,'最多 12 次'],[25,'最多 25 次']],budget)+'</label><p class="mut">提交时将向 DeepSeek 发送本岗所需材料。每步保存，遇到退件、错误或实物验收即停。</p></section>'
}
function resumeBar(){
 const flag=pref('checkpoint',null);
 if(mode!=='deepseek'||!flag||flag.code!==slate.code||active||manual||page<5||page>9||flag.rev!==slate.rev)return '';
 return '<div class="notice">接力已暂停　'+E(flag.label)+'<div class="row">'+mbtn('resume','从断点继续','mini')+mbtn('cancelrun','结束本次','link')+'</div></div>'
}
function statusBox(){
 if(busyMsg)return '<section class="running"><b>'+E(busyMsg)+'</b><p class="mut">已发出 '+requests+' 次请求 · 保持在前台 · 每步校验后保存</p><div class="progress"></div>'+btn('stop','停止接力','mini')+'</section>';
 return resumeBar()+(storyStatus?warning(storyStatus):'')+(storyDanger?'<div class="warn">'+E(storyDanger)+'</div>':'')+(storageWarning?warning(storageWarning):'')+(errored?'<div class="card">'+headerline('回件未采用',errored.step.label)+'<p>已完成的步骤不必重做。可修正回件后重交，或重新请求当前岗位。</p>'+mbtn('correct','检查并修正回件','mini')+'</div>':'')
}
function sourceBoard(){
 const src=activeSet(),b=studio(),all=allSources(),locked=Boolean(slate.items.length&&b.plans.length);
 const group=all.map((t,i)=>{
  const on=src.some(x=>x.id===t.id),hit=b.insights.find(r=>r.id===t.id);
  return '<article class="sample '+(on?'chosenbox':'')+'"><div class="spread"><small>'+E(t.metric)+'</small>'+mbtn('choose-'+i,on?'✓ 已选':'＋ 加入',on?'pill live':'pill',locked)+'</div><h3>'+E(t.title)+'</h3><p>'+E(t.note)+'</p>'+(hit?'<p class="jade">共情假设　'+E(hit.heart)+'</p><p class="mut">避开　'+E(hit.avoid)+'</p>':t.heart?'<p class="mut">迁移方向　'+E(t.heart)+'</p>':'')+
   (t.url?mbtn('open-'+i,t.url.includes('douyin.com')?'去抖音看原作 ↗':'查看数据出处 ↗','link'):'')+'</article>'
 });
 return '<section class="card">'+headerline('R14　共情研究','从谁的生活里找灵感')+
 '<p>挑 1 到 10 条，研究观众为什么会在乎。只把情绪和创作限制交给下游。</p><div class="row">'+mbtn('feed','刷新抖音高点赞率榜','primary')+mbtn('write','返回写作','mini')+'</div><p class="mut">公开榜单来自 okdata，按榜单日期显示。高点赞率排名不代表单条点赞量。分析基于标题、摘要和你补充的观察，不能代替观看正片。</p>'+
 details('粘贴抖音分享与看片笔记','<label>抖音分享文字<textarea id="src-text" rows="3" maxlength="1200" placeholder="复制的抖音分享文案和链接">'+E(sourceDraft)+'</textarea></label><label>你看见的关键动作 / 评论里的共鸣<textarea rows="4" maxlength="1000" id="src-note" placeholder="只给链接时，请补充具体情节">'+E(extraDraft)+'</textarea></label>'+mbtn('addsource','加入素材库','accept'),!!sourceDraft)+'</section>'+
 '<div class="spread"><h3>本轮已选 '+src.length+' / 10</h3>'+mbtn('analyze',mode==='gpt'?'复制分析任务':'提取共情点','mini',!src.length||locked)+'</div>'+(locked?warning('本轮已开始按策划写作。新素材可用于下一轮，旧稿的来源会保留。'):'')+group.join('')
}
function inputHero(){
 const n=slate.items.length,m=chart(slate).length,b=studio();
 return '<div class="hero"><div class="light"></div><div class="over">故事企划　 /　'+E(slate.title)+'</div><h1>'+(m&&n===m?'这一轮，选哪一篇？':n===10?'十篇已齐，开始审读':n?'下一篇，换个角度':'先写十篇，再选一篇')+'</h1><div class="counts"><div>已入稿 <b>'+n+'</b> / 10</div><div>已评分 <b>'+m+'</b></div><div>灵感 <b>'+b.sources.length+'</b></div></div><div class="filmstrip">'+Array.from({length:10},(_,i)=>'<i class="'+(i<m?'passed':i<n?'written':'')+'"></i>').join('')+'</div><div class="row">'+(n?btn(n===m?'t7':'t6',n===m?'看排行榜':'进入审稿室','primary'):btn('sl-example','体验十篇示例','mini'))+mbtn('sources','灵感库 ↗','link')+'</div></div>'
}
function plansTable(b){
 return (b.insights.length?details('共情研究 · '+b.insights.length+' 条',b.insights.map(x=>'<div class="rule"></div><b>'+E(b.sources.find(t=>t.id===x.id)?.title)+'</b><p>「'+E(x.quote)+'」</p><p>'+E(x.heart)+'</p><p class="mut">避开 '+E(x.avoid)+'</p>').join('')):'')+
 (b.plans.length?details('查看十份故事提案',b.plans.map((t,i)=>'<div class="rule"></div><span class="badge">'+n2(i+1)+'</span><b>'+E(pickOrder(b.serial)[i][0])+'</b><p>'+E(t.relation+' · '+t.place+' · '+t.object)+'</p><p>'+E(t.conflict)+'</p><p class="jade">收尾　'+E(t.ending)+'</p>').join('')):'')
}
function ideaInput(){
 const b=studio(),n=slate.items.length;
 let html='<div class="story-options">'+[['idea','AI 写故事'],['write','自己写'],['batch','批量导入']].map(([k,v])=>btn('sl-editor-'+k,v,writer===k?'chosen':'')).join('')+'</div>';
 if(n===10)return html+plansTable(b)+btn('t6','十篇已齐，去审稿','primary');
 html+='<label>这次想写什么？<textarea id="sl-brief" rows="3" maxlength="2200" placeholder="例如，小镇上的陌生人。前半段让人笑，最后一个动作让人鼻子一酸。" '+(b.plans.length&&n?'readonly':'')+'>'+E(slate.brief)+'</textarea></label>'+
 '<p class="mut">留空可自由发挥。先分析 '+b.sources.length+' 条素材，做十份提案，再按不同人物、冲突、物件和结尾逐篇写。</p>'+plansTable(b);
 if(!b.insights.length&&mode==='deepseek')html+='<label class="check"><input id="autofeed" type="checkbox" '+(b.autoFeed!==false?'checked':'')+'>启动时更新抖音灵感</label><p class="mut">更新会保留历史样本，再选入最多三条高点赞率榜线索。手动选材后默认关掉自动补充。</p>';
 if(!b.sources.length)return html+mbtn('sources','先选灵感','primary');
 if(mode==='gpt')return html+mbtn('manualwrite','复制下一岗任务','primary')+'<p class="mut">每次把任务发给 GPT，将完整 JSON 贴回。每篇使用独立提案。</p>';
 return html+'<div class="row">'+mbtn('first',n?'再写一篇并审读':'先做一篇并审读','primary')+mbtn('full','补齐十篇并审读','accept')+'</div><div class="row">'+(!b.plans.length?mbtn('plan','只做十份策划','mini'):'')+mbtn('draft','仅写下一篇','mini')+'</div><p class="mut">每次执行前显示调用上限。四岗独立审读，退件最多返修一次，复审后交独立评审。</p>'
}
function whyReview(q){
 const b=studio(),r=stateFor(q,b);
 return reviewers.map(([k,title,note])=>{
 const v=r.checks[k];
 return '<div class="review"><div class="spread"><strong>'+E(title)+'</strong><span class="'+(v?.pass?'jade':'accent')+'">'+(v?v.pass?'通过':'退修':'待审')+'</span></div>'+(v?'<p class="quote">「'+E(v.quote)+'」'+(v.second?'<br>对照「'+E(v.second)+'」':'')+'</p><p>'+E(v.finding)+'</p><p class="mut">建议　'+E(v.fix)+'</p>':'<p class="mut">'+E(note)+'</p>')+'</div>'}).join('')+
 r.history.map(old=>details('返修前原稿 v'+old.version,pre(old.body)+Object.values(old.checks).map(v=>'<p>'+E(v.role+'　'+v.finding)+'</p>').join(''))).join('')
}
function reviewRoom(){
 const b=studio(),n=slate.items.length,need=slate.items.filter(q=>!q.score&&pendingAction(slate,b,q,b.auto)),blocked=slate.items.filter(q=>!q.score&&!pendingAction(slate,b,q,b.auto));
 if(!n)return block('还没有稿件','<p>先创作一篇或批量导入已有小说。</p>'+btn('t5','进入写作','primary'));
 selectionIndex=Math.max(0,Math.min(n-1,selectionIndex));const q=slate.items[selectionIndex],r=stateFor(q,b);
 const step=pendingAction(slate,b,q,b.auto),returned=issues(q,b).length&&!missing(q,b);
 const one=mode==='gpt'?'复制下一岗任务':'审读这篇';
 return '<section class="card">'+headerline('审稿室　/　R16 – R20','四岗审读，独立盲评')+'<p class="mut">每岗独立阅读全文，要求引用原文。任一岗位退件即暂缓打分。自动返修保留原稿，再交四岗复核。</p><label class="check"><input id="autofix" type="checkbox" '+(b.auto?'checked':'')+'>允许返修一版并保留原稿</label><div class="row">'+(mode==='deepseek'&&need.length?mbtn('auditall','审完待办 · '+need.length+' 篇','primary'):'')+btn('t7','排行榜 · '+chart(slate).length,'mini')+'</div>'+(blocked.length?warning(blocked.length+' 篇仍有退件，请修改后复审或移出本轮。'):'')+'</section>'+
 '<section class="card"><label>稿件与审核进度'+choose('reviewChoice',slate.items.map((s,i)=>[i,(i+1)+'　'+s.title+' · '+(s.score?scoreOf(s)+' 分':!missing(s,b)&&issues(s,b).length?'退修':Object.keys(stateFor(s,b).checks).length+'/4')]),selectionIndex)+'</label><h2>《'+E(q.title)+'》</h2><p class="mut">v'+q.version+' · '+countText(q.body)+' 字符 · '+E(q.source)+'</p>'+
 (isTeaching(q)?warning('本篇为预填教学示例，撤分可进行真实审稿。'):'')+
 details('阅读本版原文',pre(q.body))+'<div class="row">'+(!q.score&&step?mbtn('audit',one, 'primary'):q.score?btn('sl-cleargrade-'+selectionIndex,'撤分重评','mini'):'')+btn('sl-edit-'+selectionIndex,'手动改稿','mini')+mbtn('auditlog','导出审读记录','mini')+'</div>'+
 (returned&&r.attempt?warning('本版复审仍有退件，请手动修改。不会继续扣费循环。'):'')+whyReview(q)+(q.score?critique(q):'')+'</section>'+details('R13 评分标准',scoringGuide())
}
function reviewFile(){
 const q=slate.items[selectionIndex],r=stateFor(q,studio());
 download(q.tag+'-审读.txt',['《'+q.title+'》 v'+q.version,q.body,...reviewers.map(([k,n])=>{let v=r.checks[k];return k+'　'+n+'　'+(v?(v.pass?'通过':'退修')+'\n「'+v.quote+'」'+(v.second?'　对照「'+v.second+'」':'')+'\n'+v.finding+'\n'+v.fix:'待审')}),q.score?assessment(q):'暂未评分',...r.history.map(x=>'原稿 v'+x.version+'\n'+x.body)].join('\n\n'))
}
function draftStep(target){
 const b=studio();
 if(!b.insights.length)return {key:'R14',label:'提取共情点',prompt:sense(b)};
 if(!b.plans.length)return {key:'R15',label:'设计十份独立提案',prompt:planBrief(b,slate)};
 const plan=freePlan(slate,b);assert(plan&&slate.items.length<10,'稿箱已满，先进入审读');
 return {key:'R02',label:'写作 · '+pickOrder(b.serial)[plan.slot-1][0],plan,prompt:author(b,slate,plan)}
}
function adopt(step,x,by){
 const b=studio(),k=step.key;
 if(k==='R14')acceptIdeas(b,x);
 else if(k==='R15')acceptPlans(b,x);
 else if(k==='R02'){
  const q=addAI(slate,b,step.plan,x);selectionIndex=slate.items.indexOf(q)
 }else{
  const q=slate.items.find(t=>t.tag===step.tag);assert(q,'稿件已变化，请复制新任务');
  resolveStep(slate,b,q,k,x,by)
 }
 if(k==='R14'||k==='R15')slate.rev++;
 saveSlate();assert(!storageWarning,'本机存储已满。请先导出故事存档。')
}
function resetPlan(){
 let b=studio();b.insights=[];b.plans=[];b.serial=nonce();errored=null;manual=null;paper='';saveSlate()
}
async function handover(step){
 manual={...step,round:slate.code,rev:slate.rev};paper='';draw();window.scrollTo(0,0);await copy(step.prompt)
}
function manualPane(){
 return '<section class="card">'+headerline(manual.key+'　手动交接',manual.label)+'<p class="mut">交给未参与创作的新对话。只贴完整 JSON。通过后本步骤自动保存。</p>'+details('交接任务',pre(manual.prompt))+'<label>岗位回件<textarea id="hand" class="code" rows="7">'+E(paper)+'</textarea></label><div class="row">'+mbtn('apply','核对并采用','primary')+mbtn('recopy','复制任务','mini')+mbtn('quit','取消','mini')+'</div></section>'
}
async function runChain(kind,resume=null){
 if(!hasKey('deep')){lastMode=page;jump(11);tip('请先在手机上配置 DeepSeek');return}
 const b=studio(),count=slate.items.length,one=kind==='audit',want=resume?resume.want:kind==='full'?10:kind==='draft'||kind==='first'?count+1:count;
 assert(want<=10,'单轮最多十篇');
 const review=['audit','auditall','full','first'].includes(kind);
 const left=(kind==='analyze'?1:(kind==='plan'||want>count?Number(!b.insights.length)+Number(!b.plans.length):0));
 let ids=resume?resume.ids.slice():one?[slate.items[selectionIndex].id]:kind==='first'?[]:slate.items.filter(q=>!q.score).map(q=>q.id);
 const fresh=kind!=='analyze'&&b.autoFeed!==false&&!b.insights.length&&!b.triedFeed&&left;
 const cap=2+left+want-count+(review?(ids.length+want-count)*(b.auto?10:5):0);
 assert(cap>0,'已完成本轮');
 if(!confirm((fresh?'将读取公开榜，加入最多三条新线索。':'')+'本次最多 '+cap+' 次 DeepSeek 请求，含最多 2 次格式纠正，按实际调用计费。发送选中的素材、题材与各岗所需原文。'+(review?'四个岗位逐篇审读，'+(b.auto?'退稿最多改一版并重审。':'退稿留给你修改。'):'')+'可随时停止，已提交的请求仍可能计费。继续？'))return;
 let cost=0,step,raw,repairs=0;errored=null;active=true;requests=0;controller=new AbortController();hold=false;
 const checkpoint=(label)=>remember('checkpoint',{kind,ids,want,code:slate.code,rev:slate.rev,label});
 async function next(t,again=false){
  step=t;raw='';if(controller.signal.aborted)throw Error('已停止接力');
  assert(requests<cap,'已到本次请求上限');requests++;
  checkpoint(t.label);busyMsg=t.key+'　'+t.label+'　·　'+slate.items.length+'/10';draw();
  let timeout=setTimeout(()=>controller.abort(),210000);
  try{
   const answer=await ask({model,prompt:t.prompt,signal:controller.signal});cost+=answer.tokens||0;
   if(controller.signal.aborted)throw Error('已停止');
   raw=answer.raw;assert(!answer.incomplete,'模型回件被截断，请检查回件');try{adopt(t,fromText(raw),model);raw='';if(t.key==='R02')ids.push(slate.items.at(-1).id);checkpoint('上一步已存档')}catch(e){
    if(!again&&repairs<2&&!storageWarning&&requests<cap&&t.key!=='R02'&&t.key!=='R20'){
     clearTimeout(timeout);repairs++;
     return await next({...t,label:t.label+' · 校正',prompt:repairTask(t.prompt,e.message)},true)
    }
    throw e
   }
  }finally{clearTimeout(timeout)}
 }
 try{
  window.scrollTo(0,0);
  if(fresh){
   busyMsg='更新抖音高点赞率榜';draw();
   try{
    const feed=await nativeCall('feed',{},controller.signal);
    research=readFeed(feed.html);remember('trend',research);
    const top=research.filter(a=>!b.sources.some(t=>t.url===a.url)&&a.note.replace(/[#@].*/g,'').length>=6);
    const start=parseInt(b.serial.slice(0,4),36)%Math.max(1,top.length);
    b.sources.push(...top.slice(start).concat(top.slice(0,start)).slice(0,Math.min(3,10-b.sources.length)));
   }catch(e){
    if(controller.signal.aborted)throw e;
    if(!confirm('本次没有读到最新榜单，仍保留已选素材。要用这些已选素材继续吗？'))return
   }
   b.triedFeed=true;saveSlate()
  }
  if(kind==='analyze')await next({key:'R14',label:'提取共情点',prompt:sense(b)});
  else{
   if(left)while(!b.plans.length)await next(draftStep());
   while(slate.items.length<want)await next(draftStep())
   if(review){
    for(const id of ids){
     selectionIndex=slate.items.findIndex(x=>x.id===id);page=6;
     for(;;){
      let q=slate.items[selectionIndex],t=pendingAction(slate,b,q,b.auto);
      if(!t||q.score)break;
      await next({...t,tag:q.tag,label:(selectionIndex+1)+' · '+t.label})
     }
    }
    page=pending().length?6:7
   }
  }
  remember('checkpoint',null);storyStatus='本次发出 '+requests+' 次调用，返回用量共 '+cost+' tokens。'+(review&&pending().length?'仍有待审或退修稿。':'')
 }catch(e){
  storyDanger=(controller.signal.aborted?'已停止或超时。之前发送的请求可能计费。':e.message)+' 已保存通过校验的步骤。';
  if(raw&&step)errored={step,raw,rev:slate.rev,code:slate.code}
 }finally{active=false;busyMsg='';controller=null;saveSlate();draw();window.scrollTo(0,0)}
}
