'use strict';
const realStories=()=>slate.items.filter(q=>!isTeaching(q));
const newest=(a,b)=>b.created-a.created||b.updated-a.updated||a.id.localeCompare(b.id);
function standings(){
 const ranked=realStories().filter(x=>x.score).sort((a,b)=>Number(scored4(b))-Number(scored4(a))||cmpScore(a,b)||newest(a,b));
 const ranks=new Map();let rank=0;
 ranked.forEach((q,i)=>{if(!i||!!scored4(ranked[i-1])!==!!scored4(q)||cmpScore(ranked[i-1],q)!==0)rank=i+1;ranks.set(q.id,rank)});
 return {ranked,ranks}
}
function rankBadge(q,board=standings()){
 if(isTeaching(q))return '教学示例 · 不参榜';
 if(q.score&&!scored4(q))return '旧版评分 · 待复评';
 if(q.score)return '全库第 '+board.ranks.get(q.id)+' 名 / '+board.ranked.filter(scored4).length+' 篇已评分';
 const b=studio();
 return !missing(q,b)&&issues(q,b).length?'退修 · 暂未排名':'待评 · 已审 '+Object.keys(stateFor(q,b).checks).length+'/4'
}
const starButton=q=>bk('star-'+q.id,q.star?'★ 已收藏':'☆ 收藏',q.star?'pill live':'pill',!!active);
function jumpShelf(view='all'){
 shelfMode=view;selectedItem='';shelfPage=0;searchTerm='';restoreScroll=0;jump(7)
}
function shelfBack(){
 if(page!==7||!selectedItem)return false;
 selectedItem='';storyStatus=storyDanger='';draw();window.scrollTo(0,restoreScroll);return true
}
function articleRow(q,board){
 const rank=scored4(q)?board.ranks.get(q.id):null;
 return '<article class="book32"><div class="spread"><span class="place32 '+(rank&&rank<=3?'medal':'')+'">'+(rank?'第 '+rank+' 名':rankBadge(q,board))+'</span>'+starButton(q)+'</div>'+
 '<button class="read32" data-a="bk-open-'+q.id+'"><span class="spread"><b>'+E(q.title)+'</b>'+(q.score?'<strong>'+scoreOf(q)+' 分</strong>':'')+'</span><span class="excerpt">'+E(q.body.slice(0,100))+'</span><span class="spread"><small>'+E(stampLabel(q.created))+' · '+countText(q.body)+' 字符 · v'+q.version+'</small><small>读全文 ›</small></span></button></article>'
}
function shelfItems(){
 const board=standings(),all=realStories(),term=searchTerm.trim().toLowerCase();
 let list=shelfMode==='demo'?slate.items.filter(isTeaching).sort(cmpScore):shelfMode==='recent'?all.sort(newest):shelfMode==='pending'?pending().sort(newest):[...board.ranked,...pending().sort(newest)];
 if(shelfMode==='star')list=list.filter(x=>x.star);
 if(term)list=list.filter(x=>(x.title+'\n'+x.body).toLowerCase().includes(term));
 const pages=Math.ceil(list.length/10);shelfPage=Math.max(0,Math.min(shelfPage,pages-1));
 if(!list.length)return block(term?'没找到匹配的作品':shelfMode==='star'?'还没有收藏':shelfMode==='pending'?'没有待审稿':'这里还没有故事',term?bk('clear','清空搜索','mini'):shelfMode==='all'?btn('t5','去写第一篇','primary'):bk('show-all','查看全部','mini'));
 return '<p class="mut">'+(shelfMode==='demo'?'教学分数仅供演示':list.length+' 篇 · '+(shelfMode==='recent'?'按创建时间排列':'名次按全库计算'))+'</p>'+
 list.slice(10*shelfPage,10*shelfPage+10).map(q=>articleRow(q,board)).join('')+
 (pages>1?'<div class="spread pager32">'+bk('prev','上一页','mini',!shelfPage)+'<span>'+(shelfPage+1)+' / '+pages+'</span>'+bk('next','下一页','mini',shelfPage===pages-1)+'</div>':'')
}
function shelfView(){
 const q=byId(selectedItem);if(q)return browseOne(q);
 if(shelfMode==='final')return finalView4();
 const real=realStories(),scores=standings().ranked,stars=real.filter(x=>x.star).length,demos=slate.items.filter(isTeaching);
 return (shelfMode==='demo'?'':raceBar4())+'<section class="card chart32">'+headerline('作品库　/　'+real.length+' 篇',shelfMode==='demo'?'教学示例':'全库总榜')+
 '<div class="counts"><div>已评分 <b>'+scores.length+'</b></div><div>待评 <b>'+pending().length+'</b></div><div>收藏 <b>'+stars+'</b></div></div>'+
 '<div class="filters32">'+[['all','总榜'],['recent','最新'],['pending','待评'],['star','★ 收藏']].map(([k,t])=>bk('show-'+k,t,shelfMode===k?'chosen':'')).join('')+'</div>'+
 '<input type="search" id="findBook" aria-label="搜索作品" placeholder="搜索篇名或正文" value="'+E(searchTerm)+'">'+
 details('排名规则','<p>新版按作品最新分数排列。旧分单独标记，复评后才能参加百篇选片。同分依次比较结尾、开头、动画可拍性，仍相同则并列。筛选后保留总榜名次。待评稿排在末尾，教学示例单独展示。</p>')+
 (demos.length?bk('show-demo','教学示例 · '+demos.length,'link'):'')+'</section><div id="bookRows">'+shelfItems()+'</div>'
}
function browseOne(q){
 const i=slate.items.indexOf(q),o=q.origin,g=o?.plan;
 return '<div class="spread">'+bk('back',shelfMode==='final'?'‹ 返回选片':'‹ 返回榜单','mini')+starButton(q)+'</div><section class="card reader32">'+headerline(rankBadge(q),q.title)+
 '<div class="spread"><small>'+E(stampLabel(q.created))+' · v'+q.version+' · '+countText(q.body)+' 字符</small><b class="accent">'+(q.score?scoreOf(q)+' 分':'待评分')+'</b></div>'+
 (active?'<p class="mut">写作中可阅读全文，任务结束后可改稿和导出。</p>':'<div class="row">'+bk('review-'+q.id,q.score?'查看审稿':'去审这篇','mini')+btn('sl-edit-'+i,'改稿','mini')+bk('txt-'+q.id,'导出 TXT','mini')+'</div>')+
 scoreCard4(q)+(q.score?details('七项评分与改稿建议',critique(q)):'')+details('四岗审读与返修记录',whyReview(q))+
 (g?details('本篇灵感与提案','<p>'+E(o.source?.title||'')+'　'+E(o.idea?.heart||'')+'</p><p>'+E([g.place,g.object,g.relation,g.conflict,g.ending].join(' · '))+'</p>'+(o.reading?'<p>预审 '+totalOf(o.reading.marks)+' 分 · '+E(o.reading.why)+'</p>':'')):'')+
 (!active&&q.score&&(!current4(q)||decision4(q).eligible)?'<div class="row">'+choose('filmAspect',[['16:9','16:9 横屏'],['9:16','9:16 竖屏']],q.aspect)+btn('sl-film-'+i,'选这篇拍动画','primary')+'</div>':'')+
 '<div class="paper32">'+E(q.body)+'</div><div class="row">'+bk('back','‹ 返回榜单','mini')+bk('json-'+q.id,'导出单篇存档','mini')+'</div>'+details('作品管理',bk('drop-'+q.id,'删除这篇作品','link'))+'</section>'
}
function storyList(){
 const list=realStories().sort(newest).slice(0,3);if(!list.length)return bk('show-demo','查看教学示例','mini');
 const board=standings();
 return '<div class="spread"><h3>最近写的</h3>'+bk('show-recent','全部作品 ›','link')+'</div>'+list.map(q=>articleRow(q,board)).join('')
}
function vault(){
 return '<section class="card">'+headerline('本机存档','每篇独立保存')+'<p>共 '+realStories().length+' 篇作品。打开榜单，点篇名即可阅读全文、看名次或单独导出。导入旧版存档会逐篇合并。</p><div class="row">'+btn('sl-load','导入故事存档','primary')+bk('csv','导出总榜','mini')+'</div>'+
 (draftShelf.length?details('找回旧版编辑草稿 · '+draftShelf.length,draftShelf.map((d,i)=>bk('draft-'+i,d.title||'未命名草稿 '+(i+1),'mini')).join('')):'')+
 btn('sl-example','体验十篇示例','link')+'</section>'
}
async function bookAction(a){
 const [,cmd,id]=a.split('-'),q=byId(id);
 storyStatus=storyDanger='';
 if(cmd==='show')return jumpShelf(id);
 if(cmd==='prev'||cmd==='next'){shelfPage+=cmd==='next'?1:-1;return jump(7)}
 if(cmd==='clear'){searchTerm='';shelfPage=0;draw();return}
 if(cmd==='back')return shelfBack();
 if(cmd==='restore'){const f=$('restore-books');f.value='';f.click();return}
 if(cmd==='csv'){
  const {ranked,ranks}=standings();assert(ranked.length,'还没有已评分作品');
  return download('十分钟放映室_总榜.csv',csv([['名次','篇名','总分',...CATEGORY.map(x=>x[0]),'收藏','稿号'],...ranked.map(x=>[ranks.get(x.id),x.title,scoreOf(x),...x.score.marks,x.star?'是':'否',x.tag])]),'text/csv')
 }
 if(cmd==='draft'){
  const d=draftShelf[Number(id)];if(!d||!replaceEntry())return;entry={...emptyEntry(),...d,id:''};writer=d.batch?'batch':'write';saveSlate();jump(5);return
 }
 if(!['open','review','star','txt','json','drop'].includes(cmd))return gitAction(cmd,id);
 assert(q,'作品已变动，请重新选择');
 const index=slate.items.indexOf(q);
 if(cmd==='open'){restoreScroll=page===7?window.scrollY:0;if(page!==7)jumpShelf('recent');selectedItem=q.id;if(!active)selectionIndex=index;jump(7);return}
 if(cmd==='review'){selectionIndex=index;saveSlate();jump(6);return}
 if(cmd==='txt'||cmd==='json'){
  const data=cmd==='txt'?'《'+q.title+'》\n\n'+q.body:JSON.stringify(storyOut(q));
  assert(!secretPattern.test(data),'内容疑似包含密钥，已停止导出');
  return download(q.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,44)+'-'+q.id+'.'+cmd,data,cmd==='txt'?'text/plain':'application/json')
 }
 if(cmd==='star'){
  const open=Array.from(document.querySelectorAll('details[open]')).map(el=>el.querySelector('summary').textContent);
  await lockBooks(async()=>{q.star=!q.star;try{await commitArticles([q])}catch(e){q.star=!q.star;throw e}});
  document.querySelectorAll('details').forEach(el=>{if(open.includes(el.querySelector('summary').textContent))el.open=true});
  tip(q.star?'已收藏':'已取消收藏');return
 }
 if(!confirm('确认从本机删除《'+q.title+'》及本篇评分、收藏和审稿记录？其他稿件保留。'))return;
 await lockBooks(async()=>{
  await storeRows([],[q.id]);slate.items.splice(index,1);delete studio().notes[q.id];if(entry.id===q.id)entry.id='';
  slate.rev++;selectedItem='';selectionIndex=Math.max(0,index-1);saveSlate();jump(7)
 })
}
function writerTabs(){return '<div class="story-options">'+[['idea','AI 写故事'],['write','自己写'],['batch','批量导入']].map(([k,v])=>btn('sl-editor-'+k,v,writer===k?'chosen':'')).join('')+'</div>'}
function baseInput(){
 return writerTabs()+(writer==='batch'?'<label>粘贴一篇或多篇，每篇首行写标题，篇间单独一行写 ===<textarea id="sl-import" rows="9">'+E(entry.batch)+'</textarea></label><div class="row">'+btn('sl-batch','逐篇入库','primary')+btn('sl-files','选择 TXT / JSON','mini')+'</div>':
 '<label>'+(entry.id?'改稿 · 保存后仅本篇重新审读':'篇名')+'<input id="sl-name" maxlength="90" value="'+E(entry.title)+'"></label><label>正文<textarea id="sl-text" maxlength="80000" rows="11" placeholder="写下完整的故事">'+E(entry.body)+'</textarea></label><div class="row">'+btn('sl-keep',entry.id?'保存改稿':'保存这篇','primary')+btn('sl-clear',entry.id?'取消编辑':'清空','mini')+'</div>')
}
function storyChanged(id,value){
 if(id==='sl-name')entry.title=value;
 else if(id==='sl-text')entry.body=value;
 else if(id==='sl-import')entry.batch=value;
 else if(id==='sl-brief'){
  if(studio().plans.length){clearProposals();const note=$('ideaChange');if(note)note.hidden=false}
  slate.brief=value
 }else if(id==='sl-aspect')slate.aspect=value;else return;
 saveSlate()
}
function replaceEntry(){return !entry.title&&!entry.body&&!entry.batch||confirm('当前编辑框有内容，确定替换？已入库的作品保留。')}
async function addManual(rows,source,old=null){
 assert(rows.length>0&&rows.length<=100,'一次可导入 1 到 100 篇');
 const more=rows.map(t=>novel(t.title,t.body,source,old)),now=Date.now();
 if(more[0]===old){entry={...emptyEntry(),batch:entry.batch};saveSlate();jumpShelf('recent');return}
 if(old?.score&&!confirm('改稿后本篇原评分将失效，其他作品和排名记录保留。确认修改？'))return;
 const existing=slate.items.filter(t=>t!==old),bodies=new Set(existing.map(t=>uniqueText(t.body)));
 more.forEach((q,i)=>{
  const key=uniqueText(q.body);assert(!bodies.has(key),'《'+q.title+'》与已有正文重复，未写入');bodies.add(key);
  if(old?.lab)q.lab=lab4(q,old.lab.seed);
  Object.assign(q,{created:old?.created||now-more.length+i+1,updated:now,aspect:old?.aspect||slate.aspect,origin:old?.origin||null})
 });
 replaceStories(slate,old?slate.items.map(t=>t===old?more[0]:t):[...existing,...more]);
 more.forEach(q=>stateFor(q,studio()));selectionIndex=slate.items.indexOf(more[0]);
 await commitArticles(more);
 if(source==='粘贴导入')entry.batch='';
 if(old||source==='自行录入')entry={...emptyEntry(),batch:entry.batch};
 saveSlate();jumpShelf('recent');selectedItem=more.length===1?more[0].id:'';storyStatus='已独立保存 '+more.length+' 篇。'
}
async function takeStoryFiles(files,multiple){
 return lockBooks(async()=>{
  assert(files.length&&files.reduce((s,f)=>s+f.size,0)<=12*1024*1024,'文件总量不能超过 12 MB');
  if(!multiple)return importAll(JSON.parse((await files[0].text()).replace(/^\uFEFF/,'')));
  const rows=[];
  for(const f of files){
   const s=(await f.text()).replace(/^\uFEFF/,'');
   if(/\.json$/i.test(f.name))rows.push(...readDrafts(s));
   else rows.push({title:f.name.replace(/\.txt$/i,''),body:s})
  }
  await addManual(rows,'文件导入')
 })
}
async function storyAction(a){
 const [,cmd,id]=a.split('-'),q=slate.items[Number(id)];
 storyStatus=storyDanger='';
 if(cmd==='editor'){writer=id;saveSlate();draw();return}
 if(cmd==='load'||cmd==='files'){
  const f=$('story-pick');f.value='';f.multiple=cmd==='files';f.accept=f.multiple?'.txt,.json,text/plain,application/json':'.json,application/json';f.click();return
 }
 if(cmd==='edit'){
  if(!q||entry.id!==q.id&&(entry.title||entry.body)&&!confirm('要用这篇替换现有编辑框里的草稿吗？'))return;
  if(entry.id!==q.id)entry={id:q.id,title:q.title,body:q.body,batch:entry.batch};
  writer='write';saveSlate();jump(5);return
 }
 if(cmd==='clear'){if((entry.title||entry.body)&&!confirm('放弃当前编辑框内容？'))return;entry={...emptyEntry(),batch:entry.batch};saveSlate();draw();return}
 await lockBooks(async()=>{
  if(cmd==='example'){
   if(!slate.items.some(isTeaching)){const changed=mergeCandidates(splitLegacy(sampleSlate()));slate.rev++;await commitArticles(changed)}
   jumpShelf('demo');return
  }
  if(cmd==='batch')return addManual(readDrafts(entry.batch),'粘贴导入');
  if(cmd==='keep'){
   const old=byId(entry.id);assert(!entry.id||old,'请重新选择稿件');
   return addManual([entry],old?.source||'自行录入',old)
  }
  if(cmd==='cleargrade'&&q?.score&&confirm('撤下《'+q.title+'》的评分及本版审读，重评只影响这一篇。继续？')){
   q.score=null;q.tag='Q'+nonce();delete q.film;if(q.lab)q.lab=lab4(q,q.lab.seed);stateFor(q,studio());slate.rev++;await commitArticles([q]);return
  }
  if(cmd==='film'){
   assert(q?.score&&(clearForScore(q,studio())||isTeaching(q)),'请先通过本篇审读和评分');
   assert(!current4(q)||decision4(q).eligible,'这篇尚未通过可拍性门槛');
   const aspect=$('filmAspect')?.value||q.aspect,project=filmFor({...slate,aspect},q);
   const final=currentFinal4()?.result;
   if(final?.winner===q.tag)project.note+=[ '', '终审选拍建议　'+final.why,'试拍要验证　'+final.risk,...final.trial.map((v,i)=>'开场试镜 '+(i+1)+'　'+v)].join('\n');
   if(!confirm('将《'+q.title+'》交给动画制作，只发送本篇正文及改编建议。本次不调用模型。继续？'))return;
   start(project);if(p===project){q.film=project.code;q.aspect=aspect;await commitArticles([q])}
  }
 })
}
