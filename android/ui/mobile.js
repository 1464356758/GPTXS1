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
 const flag=pref('run32',null);
 if(mode!=='deepseek'||!flag||flag.code!==slate.code||active||manual||page<5||page>9||flag.rev!==slate.rev)return '';
 return '<div class="notice">接力已暂停　'+E(flag.label)+'<div class="row">'+mbtn('resume','从断点继续','mini')+mbtn('cancelrun','结束本次','link')+'</div></div>'
}
function statusBox(){
 if(busyMsg&&activeJob4)return '<section class="running"><small>本次已入库 '+activeJob4.created.length+' 篇　·　请求 '+requests+' / '+activeJob4.cap+'</small><h3>'+E(busyMsg)+'</h3><p class="mut">已入围 '+desk4.queue.length+' 条灵感　·　保持前台</p><div class="progress"></div><div class="row">'+(page===7?mbtn('follow','看进度','mini'):btn('t7','看总榜','accept'))+btn('stop','暂停任务','mini')+'</div></section>';
 if(busyMsg)return '<section class="running"><b>'+E(busyMsg)+'</b><p class="mut">已发出 '+requests+' 次请求 · 保持在前台 · 逐篇保存</p><div class="progress"></div><div class="row">'+(page===7?mbtn('follow','看进度','mini'):btn('t7','看总榜','accept'))+btn('stop','停止接力','mini')+'</div></section>';
 return resumeBar()+(storyStatus?warning(storyStatus):'')+(storyDanger?'<div class="warn">'+E(storyDanger)+'</div>':'')+(storageWarning?warning(storageWarning):'')+(errored?'<div class="card">'+headerline('回件未采用',errored.step.label)+'<p>已完成的步骤不必重做。可修正回件后重交，或重新请求当前岗位。</p>'+mbtn('correct','检查并修正回件','mini')+'</div>':'')
}
function sourceBoard(){
 const src=activeSet(),b=studio(),all=allSources(),locked=false;
 const group=all.map((t,i)=>{
  const on=src.some(x=>x.id===t.id),hit=b.insights.find(r=>r.id===t.id);
  return '<article class="sample '+(on?'chosenbox':'')+'"><div class="spread"><small>'+E(t.metric)+'</small>'+mbtn('choose-'+i,on?'✓ 已选':'＋ 加入',on?'pill live':'pill',locked)+'</div><h3>'+E(t.title)+'</h3><p>'+E(t.note)+'</p>'+(hit?'<p class="jade">'+(hit.fit?totalOf(hit.fit)+'/15 · '+(sourcePass(hit)?'保留':'淘汰'):'旧版已选')+'　'+E(hit.heart)+'</p><p class="mut">避开　'+E(hit.avoid)+'</p>':t.heart?'<p class="mut">迁移方向　'+E(t.heart)+'</p>':'')+
   (t.url?mbtn('open-'+i,t.url.includes('douyin.com')?'去抖音看原作 ↗':'查看数据出处 ↗','link'):'')+'</article>'
 });
 return '<section class="card">'+headerline('R14　共情研究','从谁的生活里找灵感')+
 '<p>挑 1 到 10 条，研究观众为什么会在乎。只把情绪和创作限制交给下游。</p><div class="row">'+mbtn('feed','刷新抖音高点赞率榜','primary')+mbtn('write','返回写作','mini')+'</div><p class="mut">公开榜单来自 okdata，按榜单日期显示。高点赞率排名不代表单条点赞量。分析基于标题、摘要和你补充的观察，不能代替观看正片。</p>'+
 details('粘贴抖音分享与看片笔记','<label>抖音分享文字<textarea id="src-text" rows="3" maxlength="1200" placeholder="复制的抖音分享文案和链接">'+E(sourceDraft)+'</textarea></label><label>你看见的关键动作 / 评论里的共鸣<textarea rows="4" maxlength="1000" id="src-note" placeholder="只给链接时，请补充具体情节">'+E(extraDraft)+'</textarea></label>'+mbtn('addsource','加入素材库','accept'),!!sourceDraft)+'</section>'+ (b.insights.length?warning('已筛 '+b.insights.length+' 条，保留 '+usable(b).length+' 条。返回写作可继续预审。'):'')+
 '<div class="spread"><h3>当前已选 '+src.length+' / 10</h3>'+mbtn('analyze',mode==='gpt'?'复制分析任务':'提取共情点','mini',!src.length||locked||!!b.insights.length)+'</div>'+group.join('')
}
function inputHero(){
 const n=realStories().length,m=standings().ranked.length;
 return '<div class="hero hero32"><div class="light"></div><div class="spread"><h1>单篇创作</h1>'+bk('show-all','全库总榜 ›','link')+'</div><div class="counts"><div>作品 <b>'+n+'</b></div><div>已评分 <b>'+m+'</b></div><div>待评 <b>'+(n-m)+'</b></div></div></div>'
}
function ideaInput(){
 const b=studio(),done=b.readings.length>0,remain=candidatesFor(slate,b,true).length;
 const open=!!usable(b).length||!b.insights.length,n=done&&remain&&!b.exact?finalists(slate,b).length:b.limit;
 let html=writerTabs()+'<label>创作方向（可留空）<textarea id="sl-brief" rows="2" maxlength="2200" placeholder="例如，小镇上的陌生人。前半段让人笑，结尾一个动作让人鼻子一酸。">'+E(slate.brief)+'</textarea></label><small class="jade" hidden id="ideaChange">已更新方向。离开输入框后刷新提案区。</small>'+pitchView(b);
 if(!b.sources.length||!open)return html+mbtn('sources','去灵感库选素材','primary')+plansTable(b);
 if(mode==='gpt'){
  html+=mbtn('manualwrite','复制下一岗任务','primary',!!gateReason(b))+'<p class="mut">手动交接每次只写一篇，粘贴 JSON 后再领取下一岗。</p>'
 }else{
  const canFill=done&&remain&&!b.exact&&n<b.limit;
  html+='<div class="row">'+(n?mbtn('full',(b.exact?'按排名写 ':done&&remain?'写入围的 ':'筛选后写 ')+n+' 篇并逐篇审读','primary'):'')+'</div>'+
   (canFill?'<div class="row">'+mbtn('fill','按排名写 '+b.limit+' 篇并审读',n?'accept':'primary')+'</div>':'')+
   '<div class="row">'+(!done?mbtn('plan','只预审提案','mini'):'')+(n?mbtn('draft','只写一篇，不审稿','mini'):'')+mbtn('sources','选择灵感','mini')+'</div>'+
   '<p class="mut">每篇单独入库。四岗通过后独立评分，随时能在总榜查看。遇到退件最多返修一次。</p>'
 }
 if(done)html+='<div class="row">'+mbtn('replan','换新提案','link')+(mode==='gpt'?mbtn('sources','选择灵感','link'):'')+'</div>';
 if(!b.insights.length&&mode==='deepseek')html+='<label class="check"><input id="autofeed" type="checkbox" '+(b.autoFeed!==false?'checked':'')+'>启动时更新抖音灵感</label>';
 return html+plansTable(b)
}
function canReview(q,b){
 return !q.score&&(!!missing(q,b)||!issues(q,b).length||(b.auto&&!stateFor(q,b).attempt))
}
function whyReview(q){
 const b=studio(),r=stateFor(q,b);
 return reviewers.map(([k,title,note])=>{
 const v=r.checks[k];
 return '<div class="review"><div class="spread"><strong>'+E(title)+'</strong><span class="'+(v?.pass?'jade':'accent')+'">'+(v?v.pass?'通过':'退修':'待审')+'</span></div>'+(v?'<p class="quote">「'+E(v.quote)+'」'+(v.second?'<br>对照「'+E(v.second)+'」':'')+'</p><p>'+E(v.finding)+'</p><p class="mut">建议　'+E(v.fix)+'</p>':'<p class="mut">'+E(note)+'</p>')+'</div>'}).join('')+
 r.history.map(old=>details('返修前原稿 v'+old.version,pre(old.body)+Object.values(old.checks).map(v=>'<p>'+E(v.role+'　'+v.finding)+'</p>').join(''))).join('')
}
function reviewRoom(){
 const b=studio(),n=slate.items.length,need=pending().filter(q=>canReview(q,b)).sort(newest).slice(0,10),blocked=pending().filter(q=>!canReview(q,b));
 if(!n)return block('还没有稿件','<p>先创作一篇或批量导入已有小说。</p>'+btn('t5','进入写作','primary'));
 selectionIndex=Math.max(0,Math.min(n-1,selectionIndex));const q=slate.items[selectionIndex],r=stateFor(q,b);
 const step=reviewStep4(q),returned=issues(q,b).length&&!missing(q,b);
 const one=mode==='gpt'?'复制下一岗任务':'审读这篇';
 return '<section class="card">'+headerline('审稿室　/　单篇复核','先首读，再交叉评分')+'<p class="mut">每岗独立阅读全文，要求引用原文。任一岗位退件即暂缓打分。自动返修保留原稿，再回到首读。</p><label class="check"><input id="autofix" type="checkbox" '+(b.auto?'checked':'')+'>允许返修一版并保留原稿</label><div class="row">'+(mode==='deepseek'&&need.length?zb('auditall','审最近待办 · '+need.length+' 篇','primary'):'')+btn('t7','排行榜 · '+standings().ranked.length,'mini')+'</div>'+(blocked.length?warning(blocked.length+' 篇仍有退件，请逐篇修改后复审。'):'')+'</section>'+
 '<section class="card"><label>稿件与审核进度'+choose('reviewChoice',slate.items.map((s,i)=>[i,(i+1)+'　'+s.title+' · '+(s.score?scoreOf(s)+' 分':!missing(s,b)&&issues(s,b).length?'退修':Object.keys(stateFor(s,b).checks).length+'/4')]),selectionIndex)+'</label><h2>《'+E(q.title)+'》</h2><p class="mut">v'+q.version+' · '+countText(q.body)+' 字符 · '+E(q.source)+'</p><b class="jade">'+rankBadge(q)+'</b>'+
 (isTeaching(q)?warning('本篇为预填教学示例，仅供学习。'):'')+
 details('阅读本版原文',pre(q.body))+'<div class="row">'+(!q.score&&step?zb('audit',one, 'primary'):q.score&&!isTeaching(q)&&current4(q)?btn('sl-cleargrade-'+selectionIndex,'撤分重评','mini'):'')+btn('sl-edit-'+selectionIndex,'手动改稿','mini')+mbtn('auditlog','导出审读记录','mini')+'</div>'+
 (returned&&r.attempt?warning('本版复审仍有退件，请手动修改。不会继续扣费循环。'):'')+starButton(q)+scoreCard4(q)+whyReview(q)+(q.score?critique(q):'')+'</section>'+details('双评标准与限分',scoringGuide()+ruleCard4())
}
function reviewFile(){
 const q=slate.items[selectionIndex],r=stateFor(q,studio());
 download(q.tag+'-审读.txt',['《'+q.title+'》 v'+q.version,q.body,...reviewers.map(([k,n])=>{let v=r.checks[k];return k+'　'+n+'　'+(v?(v.pass?'通过':'退修')+'\n「'+v.quote+'」'+(v.second?'　对照「'+v.second+'」':'')+'\n'+v.finding+'\n'+v.fix:'待审')}),q.score?assessment(q):'暂未评分',...(current4(q)?[q.lab.cold?'开场首读　'+q.lab.cold.why:'待首读',...[q.lab.a,q.lab.b].filter(Boolean).map(v=>assessment({...q,score:v})+'\n中段「'+v.middle+'」'),...(q.lab.a&&q.lab.b?decision4(q).reasons:[]),q.lab.proof?'高分复核　'+q.lab.proof.case+'\n反证　'+q.lab.proof.against:'']:[]),...r.history.map(x=>'原稿 v'+x.version+'\n'+x.body)].join('\n\n'))
}
async function adopt(step,x,by){
 let changed;
 const b=studio(),k=step.key;
 if(k==='R14')acceptIdeas(b,x);
 else if(k==='R15')acceptPlans(b,x);
 else if(k==='R21')takeReadings(b,x);
 else if(k==='R02'){
  const q=addAI(slate,b,step.plan,x);changed=q;selectionIndex=slate.items.indexOf(q)
 }else{
  const q=slate.items.find(t=>t.tag===step.tag);assert(q,'稿件已变化，请复制新任务');
  changed=resolveStep(slate,b,q,k,x,by)
 }
 if(k==='R14'||k==='R15'||k==='R21')slate.rev++;
 if(changed){changed.updated=Date.now();await commitArticles([changed])}else saveSlate();
 assert(!storageWarning,'本机存储已满。请先导出故事存档。')
}
function resetPlan(){
 let b=studio();b.insights=[];b.plans=[];b.decisions={};b.readings=[];b.triedFeed=false;b.serial=nonce();slate.rev++;errored=null;manual=null;paper='';saveSlate()
}
async function handover(step){
 manual={...step,round:slate.code,rev:slate.rev};paper='';draw();window.scrollTo(0,0);await copy(step.prompt)
}
function manualPane(){
 return '<section class="card">'+headerline(manual.key+'　手动交接',manual.label)+'<p class="mut">交给未参与创作的新对话。只贴完整 JSON。通过后本步骤自动保存。</p>'+details('交接任务',pre(manual.prompt))+'<label>岗位回件<textarea id="hand" class="code" rows="7">'+E(paper)+'</textarea></label><div class="row">'+mbtn('apply','核对并采用','primary')+mbtn('recopy','复制任务','mini')+mbtn('quit','取消','mini')+'</div></section>'
}
