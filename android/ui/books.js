'use strict';
// One IndexedDB entry per manuscript. V3.0/3.1 stores are only read at migration.
const secretPattern=/(?:\b(?:sk|ark)-[A-Za-z0-9_-]{16,}|github_pat_[\w]{15,}|gh[pousr]_[A-Za-z0-9]{20,})/;
const emptyEntry=()=>({title:'',body:'',id:'',batch:''});
let slate=newSlate(),entry=emptyEntry(),writer='idea',storyDanger='',storyStatus='',storageWarning='',loadingSlate=false;
let booksReady=false,bookProblem='',bookDb=null,backupFiles=[],draftShelf=[];
let shelfMode='all',shelfPage=0,selectedItem='',shelfSort='rank',restoreScroll=0;
const bk=(a,t,c='',off=false)=>btn('bk-'+a,t,c,off);
const pending=()=>slate.items.filter(x=>!x.score&&!isTeaching(x));
const byId=id=>slate.items.find(q=>q.id===id);
function stampLabel(n){return new Date(n).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric',year:'numeric'})}
function saveSlate(){
 // No manuscript collection in localStorage. Keep the composer when a process dies.
 const {notes,...plan}=studio();
 try{
  remember('desk32',{brief:slate.brief,aspect:slate.aspect,code:slate.code,rev:slate.rev,plan,entry,draftShelf,writer,focus:slate.items[selectionIndex]?.id});
  storageWarning=''
 }catch{storageWarning='手机空间不足，未保存最新写作设置，请先备份。'}
}
function openDB(name,store){
 return new Promise((ok,fail)=>{
  const req=window.indexedDB.open(name,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(store,{keyPath:store==='rounds'?'code':'id'});
  req.onsuccess=()=>ok(req.result);
  req.onerror=req.onblocked=()=>fail(Error('无法打开本机故事库，请检查存储空间'))
 })
}
function records(db,store){
 return new Promise((ok,fail)=>{
  const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).getAll();
  tx.oncomplete=()=>ok(r.result);tx.onabort=tx.onerror=()=>fail(Error('无法读取本机故事，请保留原数据'))
 })
}
function storeRows(rows,remove=[],initial=false){
 if(!window.indexedDB&&typeof document.createElement!=='function')return Promise.resolve();
 assert(bookDb,'故事库未就绪，数据未改动');
 return new Promise((ok,fail)=>{
  const tx=bookDb.transaction('articles','readwrite'),table=tx.objectStore('articles');
  tx.oncomplete=()=>ok();tx.onabort=tx.onerror=()=>fail(Error('写入故事失败。请检查存储空间，先导出备份'));
  try{
   for(const r of rows)table.put(r);
   for(const id of remove)table.delete(id);
   if(initial)table.put({id:'!migrated',version:1})
  }catch(e){tx.abort();fail(e)}
 })
}
function normalizeOrigin(o){
 if(!o)return null;
 let out={brief:safeStoryText(o.brief||'',3000,'创作偏好'),serial:/^[A-Z0-9]{8}$/.test(o.serial)?o.serial:'',slot:0};
 if(o.plan&&Number.isInteger(o.plan.slot)&&o.plan.slot>=1&&o.plan.slot<=10){
  out.plan={slot:o.plan.slot,ref:safeStoryText(o.plan.ref||'',26,'提案编号')};
  for(let k of ['place','object','relation','conflict','ending'])out.plan[k]=tidy(o.plan[k],220,k);
  out.slot=out.plan.slot
 }
 if(o.idea)out.idea={heart:tidy(o.idea.heart,330),avoid:tidy(o.idea.avoid,230),quote:tidy(o.idea.quote,64)};
 if(o.source)out.source={title:tidy(o.source.title,120),note:tidy(o.source.note,2400),url:safeLink(o.source.url||''),metric:safeStoryText(o.source.metric||'',120,'素材')};
 if(o.reading)out.reading={marks:points(o.reading.marks,5,20),why:tidy(o.reading.why,480)};
 return out
}
function recordOrigin(b,plan,brief){
 if(!plan)return null;
 const ref=plan.ref;
 return normalizeOrigin({brief,serial:b.serial,plan,idea:b.insights.find(x=>x.id===ref),source:b.sources.find(x=>x.id===ref),reading:b.readings.find(x=>x.slot===plan.slot)})
}
// Single-story JSON keeps the old on-disk format. Each file contains only that manuscript's context.
function storyOut(q){
 assert(q&&byId(q.id)===q,'请选一篇故事');
 const rec=stateFor(q,studio()),origin=normalizeOrigin(q.origin);
 const single={schema:STORY_SCHEMA,code:'story'+q.id,title:q.title.slice(0,76),rev:q.version,brief:origin?.brief||'',aspect:q.aspect||'16:9',picked:q.film?{tag:q.tag,film:q.film}:null,
  items:[{id:q.id,tag:q.tag,source:q.source,version:q.version,title:q.title,body:q.body,score:q.score,star:!!q.star}],
  workshop:{serial:q.id,sources:[],insights:[],plans:[],notes:{[q.id]:{...rec,plan:null}},auto:studio().auto,autoFeed:false}};
 const checked=recoverSlate(single);
 assert(!q.score||checked.items[0].score,'评分依据不完整，未覆盖原分数');
 if(q.lab)checked.lab=validateLab4(q,q.lab,rec);
 checked.origin=origin;checked.created=q.created;checked.updated=q.updated;return checked
}
function asRow(q){return {id:q.id,set:storyOut(q)}}
async function commitArticles(changed,removed=[]){
 try{
  await storeRows(changed.map(asRow),removed);
  saveSlate();
  if(storageWarning)throw Error(storageWarning)
 }catch(e){
  storageWarning='上次更改未能完整保存，请先备份。'+e.message;
  throw Error(storageWarning)
 }
}
function splitLegacy(raw,stamp=Date.now()){
 const s=recoverSlate(raw),b=s.workshop;
 return s.items.map((q,i)=>{
  let record=stateFor(q,b);
  q.origin=s.items.length===1&&raw.origin?normalizeOrigin(raw.origin):recordOrigin(b,record.plan,s.brief);
  record.plan=q.origin?.plan||null;
  if(raw.lab&&s.items.length===1)q.lab=validateLab4(q,raw.lab,record);
  q.created=Number.isSafeInteger(raw.created)&&raw.created>0?raw.created:stamp-s.items.length+i;
  q.updated=Number.isSafeInteger(raw.updated)&&raw.updated>0?raw.updated:q.created;
  q.aspect=s.aspect;if(s.picked?.tag===q.tag)q.film=s.picked.film;
  return {q,record}
 })
}
function attachArticle(q,record){
 slate.items.push(q);studio().notes[q.id]=record
}
function mergeCandidates(candidates){
 const articles=[],used=new Set(slate.items.map(q=>q.id)),tags=new Set(slate.items.map(q=>q.tag));
 const byText=new Map(slate.items.map(q=>[q.title+'\u0000'+q.body,q]));
 for(const {q,record} of candidates){
  const key=q.title+'\u0000'+q.body,copy=byText.get(key);
  if(copy){
   if(q.star&&!copy.star){copy.star=true;if(!articles.includes(copy))articles.push(copy)}
   if(!copy.score&&q.score&&copy.tag===q.tag){copy.score=q.score;if(q.lab)copy.lab=q.lab;studio().notes[copy.id]=record;if(!articles.includes(copy))articles.push(copy)}
   continue
  }
  while(used.has(q.id))q.id=nonce();
  if(tags.has(q.tag)){
   do{q.tag='Q'+nonce()}while(tags.has(q.tag));
   if(q.score)q.score.code=q.tag;record.tag=q.tag;
   if(q.lab){q.lab.tag=q.tag;for(const k of ['cold','previous','a','b','proof'])if(q.lab[k])q.lab[k].code=q.tag}
   for(let check of Object.values(record.checks))check.code=q.tag
  }
  tags.add(q.tag);used.add(q.id);byText.set(key,q);
  attachArticle(q,record);articles.push(q)
 }
 return articles
}
async function importAll(raw){
 const arr=raw?.schema==='reel-books-v1'?raw.rounds:[{set:raw}];
 assert(Array.isArray(arr)&&arr.length&&arr.length<=5000,'请选择故事 JSON 或整库备份');
 const list=arr.flatMap(r=>splitLegacy(r.set,Number.isSafeInteger(r.stamp)?r.stamp:Date.now()));
 assert(list.length,'文件里没有已入稿故事');
 if(!confirm('读到 '+list.length+' 篇作品。将逐篇加入故事库，重复稿不另建，现有稿件保留。继续？'))return;
 const n=slate.items.length,changed=mergeCandidates(list);
 if(changed.length){slate.rev++;await commitArticles(changed)}
 jumpShelf(list.every(x=>isTeaching(x.q))?'demo':'all');
 storyStatus='已加入 '+(slate.items.length-n)+' 篇，合并重复记录 '+(list.length-(slate.items.length-n))+' 份。'
}
function restoreSettings(d){
 if(!d)return;
 if(d.plan)slate.workshop=validatedBank(d.plan,{items:[]});
 if(/^story[A-Z0-9]{8}$/.test(d.code))slate.code=d.code;
 if(Number.isSafeInteger(d.rev))slate.rev=d.rev;
 slate.brief=d.brief||'';slate.aspect=d.aspect==='9:16'?'9:16':'16:9';
 if(d.entry)entry={...emptyEntry(),...d.entry};
 if(['idea','write','batch'].includes(d.writer))writer=d.writer;
 if(Array.isArray(d.draftShelf))draftShelf=d.draftShelf
}
async function primeBooks(){
 if(!window.indexedDB&&typeof document.createElement!=='function'){booksReady=true;draw();return}
 loadingSlate=true;draw();
 try{
  bookDb=await openDB('reel-articles-32','articles');
  const rows=await records(bookDb,'articles');
  const init=rows.some(r=>r.id==='!migrated');
  const prior=pref('desk32',null);
  if(init){
   restoreSettings(prior);
   for(const row of rows){
    if(row.id==='!migrated')continue;
    const [a]=splitLegacy(row.set);
    assert(a&&a.q.id===row.id,'本地故事编号不一致');
    attachArticle(a.q,a.record)
   }
  }else{
   const seed=JSON.parse(localStorage.getItem('shortlist-1-'+KIT.edition)||'null');
   const previous=await openDB('reel-story-history','rounds');
   const old=await records(previous,'rounds');previous.close();
   let candidates=[];
   if(seed?.slate){
    const set=recoverSlate(seed.slate);
    const {notes,...plan}=set.workshop;
    restoreSettings({brief:set.brief,aspect:set.aspect,plan,entry:seed.entry,writer:seed.entry?.batch?'batch':seed.entry?.body||seed.entry?.title?'write':'idea'});
    studio().limit=1;studio().exact=false;
    candidates.push(...splitLegacy(seed.slate));
    const oldGuard=pref('guard.'+set.code,null);
    if(oldGuard)remember('guard.'+slate.code,oldGuard)
   }
   for(let r of old.sort((a,b)=>b.stamp-a.stamp)){
    if(r.code===seed?.slate?.code)continue;
    candidates.push(...splitLegacy(r.set,r.stamp));
    if(r.draft&&(r.draft.title||r.draft.body||r.draft.batch))draftShelf.push(r.draft)
   }
   const first=mergeCandidates(candidates);
   saveSlate();assert(!storageWarning,storageWarning);
   await storeRows(first.map(asRow),[],true);
   if(first.length)storyStatus='已将旧存档转成 '+first.length+' 篇独立作品，评分和收藏已保留。'
  }
  slate.items.sort((x,y)=>x.created-y.created);
  const focus=prior?.focus||slate.items.at(-1)?.id;
  selectionIndex=Math.max(0,slate.items.findIndex(q=>q.id===focus));
  if(page===0&&slate.items.length)page=5;
  reconcile4();booksReady=true
 }catch(e){
  bookProblem='故事库暂未打开，旧数据保留。'+e.message;
  storageWarning=bookProblem
 }finally{loadingSlate=false;draw()}
}
function bookBundle(){
 const rounds=slate.items.map(q=>({code:'story'+q.id,stamp:q.updated,set:storyOut(q)}));
 assert(rounds.length,'还没有可备份的作品');
 const data=JSON.stringify({schema:'reel-books-v1',rounds});
 assert(!secretPattern.test(data),'作品可能含有密钥，请检查后再导出');
 assert(new Blob([data]).size<=12*1024*1024,'整库超过 12 MB，请在故事详情中分别导出');
 return data
}
async function lockBooks(fn){
 if(loadingSlate||active)return;
 loadingSlate=true;
 try{return await fn()}finally{loadingSlate=false;draw()}
}
function storyError(e){storyDanger=e.message||String(e);storyStatus='';draw();window.scrollTo(0,0);tip(storyDanger,true)}
function gitPane(){
 const repo=pref('repo','');
 return '<section class="card"><div class="over">整库备份</div><h2>备份与恢复</h2><p>每篇独立保存在本机。整库备份含正文、对应素材、审读和收藏，不含密钥、编辑框草稿或动画工程。</p>'+
 '<div class="row">'+bk('show-all','全库排名','accept')+bk('show-star','★ 收藏','mini')+'</div><div class="row">'+bk('backup','导出整库','mini')+bk('restore','导入备份','mini')+'</div>'+
 details('GitHub 私有仓库备份', '<p>只在点备份并确认时上传。每次新增独立快照，不覆盖旧文件。请用自己掌控、有初始提交的私人仓库。</p><label>仓库（用户名/仓库名）<input id="repo31" autocapitalize="none" spellcheck="false" maxlength="140" value="'+E(repo)+'" placeholder="owner/private-stories"></label>'+
 '<p class="mut">在 GitHub 创建只授权该仓库 Contents 读写的细粒度令牌，填入下方原生窗口。公开仓库会被拒绝。</p>'+keyCard('git','GitHub · 私人备份','api.github.com')+
 '<div class="row">'+bk('verify','验证私库','mini')+bk('push','备份全部','accept')+bk('list','查看备份','mini')+'</div>'+
 backupFiles.map((n,i)=>'<div class="row">'+bk('pull-'+i,'合并 '+n.slice(0,19).replace('T',' ')+' UTC','mini')+'</div>').join('')+
 '<p class="mut">网络中断后先查看备份。整库最多 12 MB，上传前会压缩。不会自动同步或删除远端记录。</p>',!!repo)+'</section>'
}
async function gitAction(cmd,code){
 await lockBooks(async()=>{
  if(cmd==='backup'){download('十分钟放映室_我的故事_'+new Date().toISOString().slice(0,10)+'.json',bookBundle(),'application/json');return}
  const repo=pref('repo','').trim();
  assert(/^[a-zA-Z0-9-]{1,39}\/[a-zA-Z0-9_.-]{1,100}$/.test(repo)&&!['.','..'].includes(repo.split('/')[1]),'请填写 用户名/私有仓库名');
  assert(hasKey('git'),'请先填写 GitHub 令牌');
  const packet={repo};
  if(cmd==='push'){
   packet.text=bookBundle();
   if(!confirm('把 '+JSON.parse(packet.text).rounds.length+' 篇故事、选材、评审与收藏备份到 '+repo+'？有仓库权限的人均可阅读。将新增一个文件。'))return
  }
  if(cmd==='pull'){
   packet.file=backupFiles[Number(code)];assert(packet.file,'仓库已改变，请重新查看备份')
  }
  storyStatus='正在连接 '+repo+'…';draw();
  const out=await nativeCall('git-'+cmd,packet);
  if(cmd==='pull'){storyStatus='';return importAll(JSON.parse(out.text))}
  if(cmd==='list'||cmd==='push')backupFiles=out.files||[];
  storyStatus=out.message;window.scrollTo(0,0)
 })
}
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id==='repo31'){remember('repo',value.trim());backupFiles=[];document.querySelectorAll('button[data-a^="bk-pull-"]').forEach(x=>x.disabled=true)}
 if(id==='findBook'){searchTerm=value;shelfPage=0;$('bookRows').innerHTML=shelfItems()}
});
document.addEventListener('change',e=>{
 if(e.target.id!=='restore-books')return;
 const f=e.target.files?.[0];if(!f)return;
 lockBooks(async()=>{assert(f.size<=12*1024*1024,'备份文件超过 12 MB');await importAll(JSON.parse((await f.text()).replace(/^\uFEFF/,'')))}).catch(storyError)
});
