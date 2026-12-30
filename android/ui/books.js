'use strict';
// Current round stays on the V3 key. Inactive rounds live in an IndexedDB transaction.
const secretPattern=/(?:\b(?:sk|ark)-[A-Za-z0-9_-]{16,}|github_pat_[\w]{15,}|gh[pousr]_[A-Za-z0-9]{20,})/;
let bookDb=null,oldBooks=[],booksReady=false,bookProblem='',shelfMode='now',shelfPage=0,roundFilter='',selectedBook='',selectedItem='',backupFiles=[];
const bk=(a,t,c='',off=false)=>btn('bk-'+a,t,c,off);
const hasRound=(x=slate)=>x.items.length||x.brief||x.workshop?.insights?.length||x.workshop?.plans?.length||x.workshop?.sources.some(t=>t.id[0]==='U');
function dbOpen(){
 if(bookDb)return bookDb;
 bookDb=new Promise((ok,fail)=>{
  if(!window.indexedDB){fail(Error('没有可用的历史存储，请先导出本轮'));return}
  const r=window.indexedDB.open('reel-story-history',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('rounds',{keyPath:'code'});
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();bookDb=null};ok(db)};
  r.onerror=r.onblocked=()=>fail(Error('无法打开历史，请检查手机空间，当前轮次未替换'))
 });return bookDb
}
async function txBooks(records){
 const db=await dbOpen();
 return new Promise((ok,fail)=>{
  const tx=db.transaction('rounds',records?'readwrite':'readonly'),store=tx.objectStore('rounds');
  let job;
  tx.oncomplete=()=>ok(job?.result);tx.onabort=tx.onerror=()=>fail(Error('本机历史读写失败，请检查剩余空间'));
  if(records){for(const row of records)store.put(row)}else job=store.getAll()
 })
}
function checkedBook(r){
 const set=recoverSlate(r.set);assert(r.code===set.code,'轮次信息损坏');
 return {code:r.code,set,stamp:r.stamp,draft:r.draft||null,checkpoint:r.checkpoint||null}
}
async function loadBooks(){
 if(booksReady)return;
 const list=await txBooks();
 const checked=list.map(checkedBook);
 oldBooks=checked.filter(r=>r.code!==slate.code).sort((a,b)=>b.stamp-a.stamp);
 booksReady=true;bookProblem=''
}
function primeBooks(){
 if(!window.indexedDB)return;
 loadBooks().then(()=>{if(page===7||page===8)draw()}).catch(e=>{bookProblem=e.message||'请检查本机存储';bookDb=null;if(page===7||page===8)draw()})
}
function currentBook(){
 const flag=pref('checkpoint',null);
 return {code:slate.code,set:slate,stamp:Date.now(),draft:entry,checkpoint:flag?.code===slate.code?flag:null}
}
const allBooks=()=>[currentBook(),...oldBooks.filter(r=>r.code!==slate.code)];
const wayName=r=>(r.set.title||'未命名')+' · '+r.code.slice(-5);
const stampLabel=n=>new Date(n).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric',year:'numeric'});
const getBook=code=>allBooks().find(r=>r.code===code);
async function lockBooks(fn){
 if(loadingSlate||active)return;
 loadingSlate=true;
 try{await loadBooks();return await fn()}
 catch(e){if(!booksReady)bookDb=null;throw e}
 finally{loadingSlate=false;draw()}
}
async function useSlate(next,dest=5,source=null){
 if(next===slate){shelfMode='now';jump(dest);return}
 const keep=!!(hasRound()||entry.body||entry.batch||entry.title||entry.id);
 if(storageWarning&& !keep)throw Error('旧版存档尚未读出，请先导出备份，避免覆盖。');
 if(keep&&!confirm('当前轮次将自动保留在「榜单 → 历届」。切换后可回来继续写。确定切换吗？'))return;
 return lockBooks(async()=>{
  let saveOld=null;
  if(keep){
   saveOld=checkedBook({...currentBook(),set:storyOut()});
   await txBooks([saveOld])
  }
  if(!source&&getBook(next.code))next={...next,code:freshBookCode()};
  const draft=source?.draft||emptyEntry(),prevCheckpoint=pref('checkpoint',null);
  try{
   remember('checkpoint',source?.checkpoint||null);
   localStorage.setItem(slateKey,JSON.stringify({slate:next,entry:draft,reply:''}))
  }catch(e){remember('checkpoint',prevCheckpoint);throw Error('当前轮次未切换，本机剩余空间不足')}
  oldBooks=[...(saveOld?[saveOld]:[]),...oldBooks].filter(r=>r.code!==next.code);
  slate=next;entry=draft;reply='';writer=entry.batch?'batch':entry.id||entry.body||entry.title?'write':'idea';
  selectionIndex=0;manual=errored=null;paper='';storyDanger=storyStatus=storageWarning='';
  shelfMode='now';roundFilter=searchTerm=selectedBook=selectedItem='';shelfPage=0;jump(dest)
 })
}
function freshBookCode(){let id;do{id='story'+nonce()}while(getBook(id));return id}
function starButton(q,code=slate.code){
 return bk('star-'+code+'-'+q.id,q.star?'★ 已收藏':'☆ 收藏',q.star?'mini starred':'mini')
}
function refreshOpen(){
 const open=Array.from(document.querySelectorAll('details')).map(d=>d.open);
 draw();document.querySelectorAll('details').forEach((d,i)=>{if(open[i])d.open=true})
}
async function toggleStar(code,id){
 const rec=getBook(code),q=rec?.set.items.find(t=>t.id===id);
 assert(q,'故事已变更，请返回榜单');
 const before=q.star;
 if(q.star)delete q.star;else q.star=true;
 try{
  if(code===slate.code){saveSlate();assert(!storageWarning,storageWarning)}
  else{loadingSlate=true;await txBooks([rec])}
 }catch(e){q.star=before;throw e}finally{loadingSlate=false}
 refreshOpen();tip(q.star?'已收藏，可在榜单跨轮查看':'已取消收藏')
}
function switchShelf(view){
 shelfMode=view;shelfPage=0;searchTerm=roundFilter=selectedBook=selectedItem='';storyStatus=storyDanger='';jump(7)
}
function shelfNav(){
 return '<div class="shelftabs">'+[['now','本轮'],['past','历届'],['all','总榜'],['star','★ 收藏']].map(([k,s])=>bk('show-'+k,s,shelfMode===k?'chosen':'')).join('')+'</div>'
}
function bookRows(view){
 let rows=[];
 const key=searchTerm.trim().toLocaleLowerCase();
 for(let rec of allBooks()){
  if(roundFilter&&rec.code!==roundFilter)continue;
  for(let q of rec.set.items){
   if(view==='star'&&!q.star)continue;
   if(view==='all'&&isTeaching(q))continue;
   if(key&&!(wayName(rec)+' '+q.title+' '+q.body).toLocaleLowerCase().includes(key))continue;
   rows.push({q,rec})
  }
 }
 return rows.sort((a,b)=>a.q.score&&b.q.score?cmpScore(a.q,b.q)||b.rec.stamp-a.rec.stamp:Number(!!b.q.score)-Number(!!a.q.score)||b.rec.stamp-a.rec.stamp)
}
function shelfItems(){
 const rows=bookRows(shelfMode);
 const chunk=12;
 shelfPage=Math.min(shelfPage,Math.max(0,Math.ceil(rows.length/chunk)-1));
 const i=shelfPage*chunk;
 let h='<div class="spread"><small>'+rows.length+' 篇 · 已评 '+rows.filter(r=>r.q.score).length+'</small><small>按评分排列</small></div>';
 if(!rows.length)return h+block(shelfMode==='star'?'未找到收藏':'没有符合条件的故事','<p>可在稿箱、审稿或榜单里点星号。未评分作品也会保留。</p>'+bk('show-past','查看历届','mini'));
 h+=rows.slice(i,i+chunk).map(({q,rec},j)=>'<section class="card bookitem"><div class="spread"><small>'+E(wayName(rec))+'</small><b class="accent">'+(q.score?scoreOf(q)+' 分':'未评')+'</b></div><h3>'+E(q.title)+'</h3><p>'+E(q.body.slice(0,66))+'…</p><div class="row">'+bk('open-'+rec.code+'-'+q.id,'读故事','accept')+starButton(q,rec.code)+'</div></section>').join('');
 if(rows.length>chunk)h+='<div class="row">'+bk('prev','上一页','mini',!i)+'<small>'+(shelfPage+1)+' / '+Math.ceil(rows.length/chunk)+'</small>'+bk('next','下一页','mini',i+chunk>=rows.length)+'</div>';
 return h
}
function roundList(){
 const rows=allBooks().filter(r=>r.code===slate.code||hasRound(r.set)||r.draft);
 return '<div class="spread"><h2>历届选片</h2>'+btn('sl-new','开新一轮','mini')+'</div><p class="mut">本机自动保存。可直接看历史榜单和原文，切回旧轮次再继续创作。</p>'+rows.map(r=>{
  const top=chart(r.set)[0],n=r.set.items.length;
  return '<section class="card"><small class="jade">'+(r.code===slate.code?'当前轮次':stampLabel(r.stamp))+' · '+r.code.slice(-5)+'</small><h3>'+E(r.set.title)+'</h3>'+
   '<p>'+n+' 篇 · 已评 '+chart(r.set).length+' · 收藏 '+r.set.items.filter(q=>q.star).length+'</p>'+
   '<p class="mut">'+(top?'领先　《'+E(top.title)+'》 '+scoreOf(top)+' 分':E(r.set.items[0]?.title||r.set.brief?.slice(0,50)||'尚未入稿'))+'</p>'+
   '<div class="row">'+bk('round-'+r.code,'看这轮榜单','accept')+bk('resume-'+r.code,'继续本轮','mini')+'</div></section>'
 }).join('')
}
function pastChart(rec){
 const ranked=chart(rec.set),rest=rec.set.items.filter(x=>!x.score);
 return '<div class="row">'+bk('back','‹ 历届','link')+bk('resume-'+rec.code,'切回这轮','mini')+'</div><h2>'+E(wayName(rec))+'</h2>'+
 (ranked.length||rest.length?[...ranked,...rest].map(q=>'<article class="card bookitem"><div class="spread"><b>'+(q.score?'#'+n2(ranked.findIndex(x=>!cmpScore(q,x))+1)+'　':'')+E(q.title)+'</b><span class="accent">'+(q.score?scoreOf(q)+' 分':'待审')+'</span></div><div class="row">'+bk('open-'+rec.code+'-'+q.id,'正文与审读','mini')+starButton(q,rec.code)+'</div></article>').join(''):'<p>这轮只有素材或草稿，切回这轮可继续。</p>')
}
function browseOne(rec,q){
 const r=rec.set.workshop?.notes[q.id],checks=r?.tag===q.tag?Object.values(r.checks):[];
 return '<div class="row">'+bk('back','‹ 返回列表','link')+starButton(q,rec.code)+'</div><section class="card"><small class="jade">'+E(wayName(rec))+' · v'+q.version+'</small><h2>'+E(q.title)+'</h2><p class="mut">'+countText(q.body)+' 字符 · '+(q.score?scoreOf(q)+' 分':'尚未评分')+'</p>'+
  (q.score?details('七项评分与选片建议',critique(q)):'')+
  (checks.length?details('查看审读 · '+checks.length+' 岗',checks.map(x=>'<h3>'+x.role+' · '+(x.pass?'通过':'退修')+'</h3><p>'+E(x.finding)+'</p><p class="mut">'+E(x.fix)+'</p>').join('')):'')+
  '<div class="reader">'+E(q.body)+'</div><div class="row">'+bk('down-'+rec.code+'-'+q.id,'导出正文','mini')+bk('resume-'+rec.code,'切回该轮','accept')+'</div></section>'
}
function shelfView(){
 const nav=shelfNav();
 if(shelfMode==='now')return nav+leaderboard()+'<div class="row">'+btn('sl-new','开新一轮','mini')+bk('show-past','历届榜单','mini')+'</div>';
 if(!booksReady)return nav+warning(bookProblem||'正在打开本机记录…');
 const rec=getBook(selectedBook),q=rec?.set.items.find(x=>x.id===selectedItem);
 if(q)return nav+browseOne(rec,q);
 if(shelfMode==='past')return nav+(rec?pastChart(rec):roundList());
 return nav+'<section class="card bookfilter"><h2>'+(shelfMode==='star'?'我的收藏':'跨轮总榜')+'</h2>'+
 '<input id="findBook" type="search" value="'+E(searchTerm)+'" placeholder="搜篇名、正文、轮次">'+choose('filterBook',[['','所有轮次'],...allBooks().map(r=>[r.code,wayName(r)])],roundFilter)+
 '<small>'+(shelfMode==='all'?'不混入教学示例。待审排在末尾。':'收藏跟随故事，改稿后显示最新版。')+'</small></section><div id="bookRows">'+shelfItems()+'</div>'
}
function shelfBack(){
 if(page!==7||shelfMode==='now')return false;
 if(selectedItem){selectedItem='';if(shelfMode!=='past')selectedBook=''}
 else if(selectedBook)selectedBook='';else shelfMode='now';
 jump(7);return true
}
function bookBundle(){
 const rounds=allBooks().filter(r=>hasRound(r.set)).map(r=>({code:r.code,stamp:r.stamp,set:storyOut(r.set)}));
 assert(rounds.length,'暂无可备份的故事或提案');
 const data=JSON.stringify({schema:'reel-books-v1',rounds});
 assert(!secretPattern.test(data),'作品可能含有密钥，请检查后再导出');
 assert(new Blob([data]).size<=12*1024*1024,'备份超过 12 MB，请分轮导出');return data
}
async function mergeBooks(text){
 const x=JSON.parse(text.replace(/^\uFEFF/,''));
 assert(x?.schema==='reel-books-v1'&&Array.isArray(x.rounds)&&x.rounds.length&&x.rounds.length<=2000,'请选择整库备份文件');
 const known=new Map(allBooks().map(r=>[r.code,JSON.stringify(storyOut(r.set))]));
 const pending=[];
 for(let a of x.rounds){
  const v=checkedBook({code:a.code,set:a.set,stamp:Number.isSafeInteger(a.stamp)&&a.stamp>0&&a.stamp<=Date.now()?a.stamp:Date.now()});
  const packed=JSON.stringify(v.set);
  if(known.get(v.code)===packed)continue;
  if(known.has(v.code)){
   const equal=[...known.values()].some(s=>s.replace(/^(\{"schema":"story-slate-1","code":")story[A-Z0-9]{8}/,'$1')===packed.replace(/^(\{"schema":"story-slate-1","code":")story[A-Z0-9]{8}/,'$1'));
   if(equal)continue;
   do{v.code=freshBookCode()}while(known.has(v.code));v.set.code=v.code
  }
  known.set(v.code,JSON.stringify(v.set));pending.push(v)
 }
 if(!pending.length){storyStatus='本机已包含这批轮次。';return}
 if(!confirm('将 '+pending.length+' 个轮次加入历届榜单。同名但有变动的轮次另存，当前稿箱保持原样。继续？'))return;
 await txBooks(pending);oldBooks=[...oldBooks,...pending].sort((a,b)=>b.stamp-a.stamp);
 switchShelf('past');storyStatus='已合并 '+pending.length+' 个轮次。'
}
function gitPane(){
 const repo=pref('repo','');
 return '<section class="card"><div class="over">整库备份</div><h2>历史与收藏</h2><p>切换轮次时自动存到本机。整库备份含已入稿故事、提案、选材、评审和收藏，不含密钥、编辑框草稿或动画工程。</p>'+
 '<div class="row">'+bk('show-past','历届榜单','accept')+bk('show-star','★ 收藏','mini')+'</div><div class="row">'+bk('backup','整库导出','mini')+bk('restore','合并备份','mini')+'</div>'+
 details('GitHub 私有仓库备份', '<p>只在点备份并确认时上传。每次新增独立快照，不覆盖旧文件。请用自己掌控、有初始提交的私人仓库。</p><label>仓库（用户名/仓库名）<input id="repo31" autocapitalize="none" spellcheck="false" maxlength="140" value="'+E(repo)+'" placeholder="owner/private-stories"></label>'+
 '<p class="mut">在 GitHub 创建只授权该仓库 Contents 读写的细粒度令牌，填入下方原生窗口。公开仓库会被拒绝。</p>'+keyCard('git','GitHub · 私人备份','api.github.com')+
 '<div class="row">'+bk('verify','验证私库','mini')+bk('push','备份全部','accept')+bk('list','查看备份','mini')+'</div>'+
 backupFiles.map((n,i)=>'<div class="row">'+bk('pull-'+i,'合并 '+n.slice(0,19).replace('T',' ')+' UTC','mini')+'</div>').join('')+
 '<p class="mut">网络中断后先查看备份。整库最多 12 MB，上传前会压缩。不会自动同步或删除远端记录。</p>',!!repo)+'</section>'
}
async function bookAction(a){
 const [,cmd,code,id]=a.split('-');storyDanger=storyStatus='';
 if(cmd==='show'){if(!booksReady&&code!=='now')await loadBooks();switchShelf(code);return}
 if(cmd==='back'){shelfBack();return}
 if(cmd==='star')return toggleStar(code,id);
 if(cmd==='round'||cmd==='open'){selectedBook=code;selectedItem=id||'';jump(7);return}
 if(cmd==='down'){const q=getBook(code).set.items.find(x=>x.id===id);download(q.title+'.txt',q.body);return}
 if(cmd==='resume'){const r=getBook(code);return useSlate(r.set,r.set.items.length?7:5,r)}
 if(cmd==='prev'||cmd==='next'){shelfPage=Math.max(0,shelfPage+(cmd==='next'?1:-1));jump(7);return}
 if(cmd==='restore'){const f=$('restore-books');f.value='';f.click();return}
 await lockBooks(async()=>{
  if(cmd==='backup'){download('十分钟放映室_全部轮次_'+new Date().toISOString().slice(0,10)+'.json',bookBundle(),'application/json');return}
  const repo=pref('repo','').trim();
  assert(/^[a-zA-Z0-9-]{1,39}\/[a-zA-Z0-9_.-]{1,100}$/.test(repo)&&!['.','..'].includes(repo.split('/')[1]),'请填写 用户名/私有仓库名');
  assert(hasKey('git'),'请先填写 GitHub 令牌');
  const packet={repo};
  if(cmd==='push'){
   packet.text=bookBundle();
   if(!confirm('把 '+JSON.parse(packet.text).rounds.length+' 轮的已入稿故事、选材、评审与收藏备份到 '+repo+'？有仓库权限的人均可阅读。将新增一个文件。'))return
  }
  if(cmd==='pull'){
   packet.file=backupFiles[Number(code)];assert(packet.file,'仓库已改变，请重新查看备份')
  }
  storyStatus='正在连接 '+repo+'…';draw();
  const out=await nativeCall('git-'+cmd,packet);
  if(cmd==='pull'){storyStatus='';return mergeBooks(out.text)}
  if(cmd==='list'||cmd==='push')backupFiles=out.files||[];
  storyStatus=out.message;window.scrollTo(0,0)
 })
}
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id==='repo31'){remember('repo',value.trim());backupFiles=[];document.querySelectorAll('button[data-a^="bk-pull-"]').forEach(x=>x.disabled=true)}
 if(id==='findBook'||id==='filterBook'){
  if(id==='findBook')searchTerm=value;else roundFilter=value;
  shelfPage=0;$('bookRows').innerHTML=shelfItems()
 }
});
document.addEventListener('change',e=>{
 if(e.target.id!=='restore-books')return;
 const f=e.target.files?.[0];if(!f)return;
 lockBooks(async()=>{assert(f.size<=12*1024*1024,'备份文件超过 12 MB');await mergeBooks(await f.text())}).catch(storyError)
});
