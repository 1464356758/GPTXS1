'use strict';
const zb=(a,t,c='',off=false)=>btn('z-'+a,t,c,off);
function seedCard4(s,tools=true){
 const chosen=desk4.queue.some(v=>v.id===s.id);
 return '<article class="seed4"><div class="spread"><small class="jade">'+E(s.src.metric)+'</small><b class="accent">'+totalOf(s.marks)+' 分</b></div><h3>'+E(s.hook)+'</h3><p>'+E(s.want)+'</p><p class="mut">'+E(s.why)+'</p>'+
 details('来源、冲突和结尾','<p>原始线索　'+E(s.src.note)+'</p><p>升级　'+E(s.turn)+'</p><p>两难　'+E(s.choice)+'</p><p>最后一镜　'+E(s.ending)+'</p><p class="mut">'+s.marks.map((m,i)=>axes4[i]+' '+m).join(' · ')+'</p>')+
 (tools&&!active&&!job4()&&chosen?'<div class="row">'+zb('pick-'+s.id,'只写这条','mini')+zb('reject-'+s.id,'放弃','link')+'</div>':'')+'</article>'
}
function home4(){
 const r=race4(),done=r.pool.length,queued=desk4.queue.length;
 return '<div class="hero campaign4"><div class="light"></div><div class="spread"><span class="over">短片选拔　 /　V4</span>'+zb('finals','看前十 ›','link')+'</div>'+
 '<h1>百篇选片</h1><div class="spread"><div class="total4"><b>'+done+'</b> / 100 篇已审读</div><small>'+r.eligible.length+' 篇可参选</small></div><div class="meter4"><i style="width:'+Math.min(100,done)+'%"></i></div>'+
 '<div class="path4"><span>攒 '+Math.min(10,queued)+'/10 条灵感</span><i>›</i><span>一条一篇</span><i>›</i><span>十强决选</span></div></div>'
}
function compose4(){
 const n=desk4.n,r=race4(),need=Math.max(0,n-desk4.queue.length),focus=notes4().find(s=>s.id===desk4.focus);
 const frozen=active||!!job4();
 let body=writerTabs()+'<label>想写什么？<textarea id="sl-brief" rows="2" maxlength="2200" '+(frozen?'readonly':'')+' placeholder="例如，想看两个嘴硬的人，合力做一件很丢脸的事。">'+E(slate.brief)+'</textarea></label>'+
 (focus?'<div class="notice">指定线索　'+E(focus.note)+zb('unfocus','取消指定','link')+'</div>':'')+
 '<div class="pair"><label>这次写几篇'+choose('size4',Array.from({length:10},(_,i)=>[i+1,i+1+' 篇']),n)+'</label><label>灵感最低分'+choose('line4',[70,75,78,80,85,90].map(i=>[i,i+' 分']),desk4.line)+'</label></div>'+
 '<div class="spread"><b>已入围 '+desk4.queue.length+' 条</b>'+mbtn('sources','从一句评论开始 ›','link')+'</div>'+
 '<p class="mut">每项至少 12 分。'+(need?'缺 '+need+' 条时先找新灵感，最多找 3 次。':'已满足本次篇数。')+'不降分凑数。</p>'+
 '<div class="row">'+zb('write',mode==='gpt'?'复制下一岗指令':n===1?'筛选并写一篇':(need?'攒够 '+n+' 条再写 '+n+' 篇':'写 '+n+' 篇并逐篇审读'),'primary',frozen)+'</div>'+
 '<div class="row">'+zb('ideas','先攒 10 条灵感','mini',frozen||!!focus)+zb('draft','只写一篇，不审稿','mini',frozen)+'</div>'+
 (r.ready?'<div class="row">'+zb('finals','进入十强决选','accept')+'</div>':r.pool.length<100?'<div class="row">'+zb('hundred','连续创作至 100 篇','accept',frozen||!!focus)+'</div>':'')+
 '<p class="mut">按每组最多 10 篇接力，逐篇存档。整百篇会产生大量请求，先试一篇。退件最多返修一次，决选和视频另行确认。</p>';
 if(desk4.queue.length)body+=details('待写灵感 · '+desk4.queue.length,desk4.queue.slice(0,24).map(s=>seedCard4(s)).join(''));
 const misses=desk4.past.filter(x=>x.reason||x.removed).slice(-20);
 if(misses.length)body+=details('最近未选 · '+misses.length,misses.reverse().map(s=>'<small class="accent">'+E(s.removed?'手动放弃':s.reason)+'</small>'+seedCard4(s,false)).join(''));
 return body+details('评分办法与费用保护',ruleCard4())
}
function ruleCard4(){
 return '<p>灵感看开场、代价、升级、新意和无声结尾。灵感分不带入正文。首读者只看开头，再由四岗看全文，退件改一版后须重新审读。</p>'+
 '<p>编辑、导演各按七项独立给分。每项取两人均分向下取整。存在硬伤、评委分歧、开头弱或无效支线时会限分，降分按比例分配至各项。两人均给 90 以上且其余关卡达标，才送高分复核。分数不能预测点赞。</p>'+
 '<p>每次接力中，同一步最多自动补救一次，总计至多两次。连续三篇回件异常会暂停任务。正文、返修、视频不自动重发。所有调用前会列出本次上限。关闭应用后点击断点继续，已发出的请求仍可能计费。</p>'
}
function help4(){
 const j=activeJob4||job4();
 return '<section class="card helper"><div class="spread"><strong>审读和用量</strong><small class="jade">'+(j?j.calls+' / '+j.cap+' 次':'按任务确认')+'</small></div>'+
 '<label class="check"><input id="autoHelp" type="checkbox" '+(studio().autoHelp?'checked':'')+(j?' disabled':'')+'>回件错误时允许有限补救</label>'+
 '<label class="check"><input id="autofix4" type="checkbox" '+(studio().auto?'checked':'')+(j?' disabled':'')+'>允许返修一版并保留原稿</label>'+
 '<p class="mut">每个任务最多补救两次。不自动重发创作、返修或视频。</p></section>'
}
function source4(){
 const source=notes4(),used=used4(),picked=desk4.chosen,pre=reserved4();
 const filtered=source.filter(s=>tab4==='mix'||tab4==='chosen'&&picked.includes(s.id)||tab4==='comments'&&/^(CMT|VXC|USR)/.test(s.id)||tab4==='source'&&/^(S\d|D\d|U[^S])/.test(s.id));
 return '<section class="card"><div class="over">灵感收集</div><h2>一句话也能开戏</h2>'+
 '<label>粘贴评论、对话或观察，每行一条<textarea id="note4" maxlength="9000" rows="3" placeholder="例如，今天是我第一次见爸爸请假。他要来学校替我挨骂。">'+E(note4)+'</textarea></label>'+
 '<div class="row">'+zb('add','收进灵感库','primary')+zb('focus','就写这句话','accept')+'</div>'+
 '<p class="mut">粘贴前请去掉个人信息。一次最多 30 条。指定一句后先独立评估，过线才扩写。</p>'+
 '<div class="row">'+zb('topics','找社区评论','mini')+mbtn('feed','刷抖音榜','mini')+'</div><p class="mut">按需读取 V2EX 公开热议和回复。抖音使用公开高点赞率榜，只读标题线索。下方另有报道转述与原创起点。</p>'+
 (desk4.topics?.length?details('选话题查看公开回复',desk4.topics.map(t=>'<div class="spread"><p>'+E(t.title)+'</p>'+zb('replies-'+t.id,'读回复','mini')+'</div>').join(''),true):'')+'</section>'+
 learnPane4()+
 '<div class="spread"><h3>优先使用 '+picked.length+' 条</h3>'+mbtn('write','返回写作 ›','link')+'</div>'+
 '<div class="filters32">'+[['mix','全部'],['comments','评论'],['source','素材'],['chosen','已选']].map(([v,t])=>zb('filter-'+v,t,tab4===v?'chosen':'')).join('')+'</div>'+
 (filtered.slice(0,60).map(s=>{
  const on=picked.includes(s.id);
  return '<article class="sample '+(on?'chosenbox':'')+'"><div class="spread"><small>'+E(s.metric)+'</small>'+zb('select-'+s.id,used.has(s.id)?'已写':pre.has(s.id)?'已入围':on?'✓ 优先':'＋ 优先',on?'pill live':'pill',pre.has(s.id))+'</div><h3>'+E(s.title)+'</h3><p>'+E(s.note)+'</p><div class="row">'+(!pre.has(s.id)?zb('only-'+s.id,'只用这条','mini'):'')+(s.url?zb('link-'+s.id,'查看出处 ↗','link'):'')+'</div></article>'
 }).join('')||warning('暂无该类线索。'))
}
function learnPane4(){
 return '<section class="card">'+headerline('短篇阅读','学一招，换个故事')+
 details('看看三篇小说怎么写',lessons4.map(([name,method,url],i)=>'<h3>'+E(name)+'</h3><p>'+E(method)+'</p>'+zb('classic-'+i,'看原文 ↗','link')).join(''))+
 details('从自己的短篇样本提炼技法','<p class="mut">粘贴有权分享的短篇或片段。确认后仅用来分析写法，单独保存技法。不会把参考全文交给写作岗。</p><textarea id="study4" maxlength="26000" rows="5" placeholder="120 至 26000 字符">'+E(study4)+'</textarea><div class="row">'+zb('file','导入 TXT','mini')+zb('study','分析这篇','accept')+'</div>',!!study4)+
 desk4.lessons.map(l=>details((desk4.pin===l.id?'正在用 · ':'')+l.method.slice(0,21),'<p>'+E(l.method)+'</p><p class="mut">失效条件　'+E(l.risk)+'</p>'+zb('lesson-'+l.id,desk4.pin===l.id?'取消指定':'用于策划','mini')+zb('forget-'+l.id,'移除','link'))).join('')+'</section>'
}
function addInputs4(focus){
 const lines=note4.split(/\n+/g).map(v=>v.trim()).filter(Boolean);
 assert(lines.length&&lines.length<=(focus?1:30),focus?'请只填一条评论':'请粘贴 1 至 30 条线索');
 let fresh=[],first;
 for(let v of lines){
  const url=safeLink(v.match(/https:\/\/[^\s]+/)?.[0]||''),body=tidy(v.replace(/https?:\/\/\S+/g,'').trim(),1200,'评论');
  assert(identity4(body).length>=2,'只有链接时请补一句观察');
  const old=[...notes4(),...fresh].find(a=>identity4(a.note)===identity4(body));
  if(!old)fresh.push({id:'USR'+nonce(),metric:'自存一句话',note:body,title:body.slice(0,24),url});
  first=old||fresh.at(-1)
 }
 desk4.inbox=[...fresh,...desk4.inbox].slice(0,300);note4='';
 if(focus)return pickSource4(first.id);
 desk4.chosen=[...new Set([...fresh.map(x=>x.id),...desk4.chosen])].slice(0,30);
 storyStatus='新增 '+fresh.length+' 条，重复的已跳过。';tab4='chosen';keep4();draw();window.scrollTo(0,0)
}
function pickSource4(id){
 assert(!reserved4().has(id),'这条线索已用或已入围，请回写作页查看');
 desk4.focus=id;desk4.n=1;desk4.past=desk4.past.filter(t=>t.src.id!==id);
 keep4();writer='idea';saveSlate();jump(5)
}
async function fetchTalk4(id){
 if(hold)return;hold=true;
 try{
  tip('读取公开内容…');
  if(!id){
   const r=await nativeCall('topics');assert(r.topics?.length,'暂时没有话题');desk4.topics=r.topics;storyStatus='选一个话题再读取回复，不会发送创作材料。'
  }else{
   const t=desk4.topics.find(y=>String(y.id)===id);assert(t,'请重新选择话题');
   const r=await nativeCall('comments',{topic:id});
   const comments=r.comments.map(x=>({id:'VXC'+x.id,title:t.title.slice(0,48),metric:'社区公开评论 · V2EX',note:x.text,url:'https://www.v2ex.com/t/'+id})).filter(x=>!secretPattern.test(x.note));
   assert(comments.length,'该话题暂无合适短评');desk4.live=[...new Map([...comments,...desk4.live].map(x=>[x.id,x])).values()].slice(0,120);desk4.topics=[];tab4='comments';storyStatus='读取 '+comments.length+' 条公开回复。可优先选用，也可以只写一条。'
  }
  keep4()
 }catch{storyStatus='公开社区当前不可用，旧线索已保留。可直接选下方留言或粘贴评论。'}
 finally{hold=false;draw();window.scrollTo(0,0)}
}
async function recheck4(q){
 assert(q&&q.score&&!isTeaching(q),'请选择个人已评分作品');
 if(!confirm('《'+q.title+'》将退出原排名重新审读。原分保留在详情中，原文不改。确认？'))return;
 const old=q.score;
 q.tag='Q'+nonce();q.score=null;q.lab=lab4(q,q.lab?.seed);q.lab.previous={...old,code:q.tag};delete q.film;
 stateFor(q,studio());slate.rev++;selectionIndex=slate.items.indexOf(q);await commitArticles([q]);jump(6);
 storyStatus='旧分已保留。点「审读这篇」开始复评。';draw()
}
async function event4(a){
 const [,k,v]=a.split('-');storyStatus=storyDanger='';
 if(k==='quit'){paper='';manual4=null;draw();return}
 if(k==='recopy')return copy(manual4.t.prompt);
 if(k==='apply')return receive4();
 if(k==='resume')return press4(k);
 if(k==='cancel'){
  if(!confirm('结束当前任务？已入库作品、已通过的审读和已筛选灵感都会保留。'))return;
  saveJob4(null);manual4=null;paper='';draw();return
 }
 if(k==='finals')return jumpShelf('final');
 if(k==='report')return download('十强决选意见.txt',finalText4());
 if(k==='filter'){tab4=v;draw();return}
 if(k==='link'||k==='classic'){
  const url=safeLink(k==='link'?notes4().find(x=>x.id===v)?.url:lessons4[Number(v)]?.[2]);
  if(url)return nativeCall('open',{url});return
 }
 assert(!job4(),'有任务暂停中，先继续或结束它再换题。');
 if(['write','draft','hundred','ideas','jury','audit','auditall','study'].includes(k))return press4(k);
 if(k==='recheck')return lockBooks(()=>recheck4(byId(v)));
 if(k==='only')return pickSource4(v);
 if(k==='topics'||k==='replies')return fetchTalk4(v);
 if(k==='file'){$('ref4').value='';$('ref4').click();return}
 if(k==='focus'||k==='add')return addInputs4(k==='focus');
 if(k==='select'){
  const chosen=desk4.chosen;
  if(chosen.includes(v))desk4.chosen=chosen.filter(x=>x!==v);
  else{assert(chosen.length<30,'优先线索最多 30 条');chosen.unshift(v)}
 }
 if(k==='unfocus'){desk4.focus='';desk4.n=10}
 if(k==='lesson')desk4.pin=desk4.pin===v?'':v;
 if(k==='forget'){desk4.lessons=desk4.lessons.filter(l=>l.id!==v);if(desk4.pin===v)desk4.pin=''}
 if(k==='reject'){const item=desk4.past.find(x=>x.id===v);item.removed=true;if(desk4.focus===item.src.id)desk4.focus='';select4()}
 if(k==='pick'){
  const item=desk4.queue.find(x=>x.id===v);assert(item,'请重新选择');desk4.focus=item.src.id;desk4.n=1;keep4();return press4('write')
 }
 keep4();draw()
}
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id==='note4')note4=value;
 if(id==='study4')study4=value
});
document.addEventListener('change',async e=>{
 const {id,value,checked}=e.target;
 try{
  if(id==='ref4'&&e.target.files?.length){
   const f=e.target.files[0];assert(f.size<=160000,'样本文件过大，请选取短篇片段');study4=tidy((await f.text()).replace(/^\uFEFF/,''),26000,'样本');draw();return
  }
  if(id==='autofix4'){studio().auto=checked;saveSlate();draw();return}
  if(id==='line4'||id==='size4'){
   if(!job4()){
    if(id==='size4'){desk4.n=Number(value);if(desk4.n>1)desk4.focus=''}
    else{desk4.line=Number(value);select4()}
    keep4()
   }
   draw()
  }
 }catch(e){storyError(e)}
});
