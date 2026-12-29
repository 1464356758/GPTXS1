'use strict';
// Independent personal shortlist and two workspaces; use the same model settings as production.
const slateKey='shortlist-1-'+KIT.edition;
let slate=newSlate(),entry={title:'',body:'',id:''},reply='',storyDanger='',storyStatus='',archives=null,moreArchives='',storageWarning='',loadingSlate=false;
let writer='idea';
try{
 const seed=JSON.parse(localStorage.getItem(slateKey)||'null');
 if(seed){slate=recoverSlate(seed.slate);if(typeof seed.entry?.body==='string'&&typeof seed.entry.title==='string'&&(!seed.entry.id||slate.items.some(i=>i.id===seed.entry.id)))entry=seed.entry;
  if(entry.body||entry.title||entry.id)writer='write';if(entry.batch)writer='batch';if(typeof seed.reply==='string')reply=seed.reply}
}catch{storageWarning='上次故事记录读取失败，请从存档恢复。'}
function saveSlate(){
 try{localStorage.setItem(slateKey,JSON.stringify({slate,entry,reply}));storageWarning=''}
 catch{storageWarning='本机存储空间不足。请及时导出故事存档。'}
 if($('story-warning'))$('story-warning').textContent=storageWarning
}
const emptyEntry=()=>({title:'',body:'',id:''});
const pending=()=>slate.items.filter(x=>!x.score);
function storyMode(){
 return '<div class="row pick-mode">'+btn('switch',mode==='gpt'?'切换到 DeepSeek 调用':'切换到 GPT 手动交接','mini')+btn('rolesfile','下载岗位清单','mini')+'</div>'
}
function keyOptions(){
 if(mode==='gpt')return '';
 return '<div class="story-api"><div class="duo"><label>DeepSeek API Key<input type="password" id="token" spellcheck="false" autocomplete="off" placeholder="仅本页使用"></label><label>模型 ID<input id="model" spellcheck="false" autocomplete="off" value="'+E(model)+'"></label></div><div class="row"><span class="mut">按次调用，可能产生费用</span>'+btn('forget','清除密钥','mini right')+'</div></div>'
}
function storyHeader(){
 const n=slate.items.length,done=n-pending().length;
 return '<div class="story-head"><div><strong>'+E(slate.title||'我的选片轮次')+'</strong><span class="mut">　'+n+' / 10 篇　·　已评 '+done+' 篇</span></div>'+(!n&&page===5?btn('sl-example','体验十篇示例','mini'):'')+'<div class="roll" aria-hidden="true">'+Array.from({length:10},(_,i)=>'<i class="'+(i<done?'rated':i<n?'written':'')+'"></i>').join('')+'</div></div><div id="story-warning" role="status" class="warn">'+E(storageWarning)+'</div>'
 +((storyStatus||storyDanger)?'<div role="status" class="notice '+(storyDanger?'warn':'')+'">'+E(storyDanger||storyStatus)+(active?'　'+btn('stop','停止','mini'):'')+'</div>':'')
}
function storyInput(){
 const busy=slate.items.length>=10;
 const list=[['idea','AI 写故事'],['write','自己写'],['batch','批量导入']];
 let body='<div class="story-options">'+list.map(([k,v])=>btn('sl-editor-'+k,v,writer===k?'chosen':'')).join('')+'</div>';
 if(writer==='idea'){
  body+='<label>想写什么？<textarea rows="4" id="sl-brief" maxlength="3000" placeholder="例如，县城里的轻喜剧。两个互相看不顺眼的人，最后做了一件让人鼻子一酸的小事。">'+E(slate.brief)+'</textarea></label>'+
  '<p class="mut">可以留空。每篇写完整故事，主动避开本轮已有的开头。确认选拍前不拆镜。</p>';
  if(busy)return body+'<p>十篇已齐，可以开始评审。</p>'+btn('t6','去评分','primary');
  body+=storyMode()+keyOptions();
  if(mode==='deepseek')body+='<div class="row">'+btn('sl-make-one','先写 1 篇','primary')+(slate.items.length<9?btn('sl-make-more','补齐 10 篇 · '+(10-slate.items.length)+' 次调用'):'')+'</div>';
  body+='<div class="row">'+btn('sl-copy-one','复制单篇写作任务',mode==='gpt'?'primary':'mini')+(slate.items.length<9?btn('sl-copy-all','复制整批写作任务','mini'):'')+'</div>'+
  '<p class="mut">交给 GPT 后，在「批量导入」粘贴完整回件。长文可分次写。</p>'+details('查看下一篇的写作要求',pre(writeTask(slate)))+
  (mode==='gpt'?'':details('查看最近的写作回件',entry.body?pre(entry.body):'<p>出错时会在批量导入栏保留需要检查的回件。</p>'))
 }else if(writer==='write'){
  body+='<label>篇名<input id="sl-name" maxlength="90" placeholder="这一篇叫什么" value="'+E(entry.title)+'"></label>'+
  '<label>完整正文　<span id="sl-wordcount" class="mut">'+countText(entry.body)+' 字</span><textarea id="sl-text" rows="11" maxlength="80000" placeholder="从第一句写到结尾。草稿会暂存在这台设备。">'+E(entry.body)+'</textarea></label><div class="row">'+
  btn('sl-keep',entry.id?'保存修改':'加入本轮','primary',!entry.id&&busy)+btn('sl-clear',entry.id?'取消修改':'清空草稿','mini')+'</div>'+(entry.id?'<p class="mut">改稿会撤下该篇旧评分，已创建的动画工程保持原样。</p>':'')
 }else{
  body+='<div class="row">'+btn('sl-files','多选 TXT / MD 文件','primary',busy)+'</div><p class="mut">每个文件一篇，文件名为篇名。也可粘贴 GPT 写作回件，或按下方格式合并多篇。</p>'+
  '<label>批量稿件<textarea id="sl-import" rows="9" placeholder="篇名一&#10;第一篇完整正文&#10;===&#10;篇名二&#10;第二篇完整正文">'+E(entry.batch||'')+'</textarea></label>'+
  '<div class="row">'+btn('sl-batch','识别并加入本轮','accept',busy)+'</div><p class="mut">一次最多十篇。超量、同名或重复正文会提示，不会覆盖已有稿件。</p>'
 }
 return body
}
function storyList(){
 const rows=slate.items;
 let b='<div class="spread"><h2>本轮稿箱</h2>'+btn('t8','存档与恢复','mini')+'</div>';
 if(!rows.length)return b+'<div class="story-welcome"><span class="over">新一轮 · 10 选 1</span><h3>从一篇完整的故事开始</h3><p>写完再评，只有选中的一篇进入动画制作。想先试试，可以载入十篇教学短故事。</p><p class="mut">示例自带教学评分，不调用模型。</p></div>';
 b+=rows.map((q,i)=>'<details class="story-file"><summary><span class="sl-no">'+n2(i+1)+'</span>'+E(q.title)+' <small>　'+(q.score?scoreOf(q)+' 分':'未评')+(q.tag===slate.picked?.tag?' · 已选拍':'')+'</small></summary>'+
  '<p class="mut">'+countText(q.body)+' 字 · '+E(q.source)+' · v'+q.version+'</p>'+pre(q.body)+'<div class="row">'+btn('sl-edit-'+i,'修改','mini')+btn('sl-text-'+i,'下载原文','mini')+btn('sl-drop-'+i,'移出','mini')+'</div></details>').join('');
 return b+'<div class="row">'+(pending().length?btn('t6','开始评分','primary'):btn('t7','看排行榜','primary'))+btn('sl-alltxt','导出全部正文','mini')+'</div>'
}
function authorPage(){
 return '<section class="split"><div class="card"><div class="over">R02　原创短篇</div><h1>写故事</h1>'+storyInput()+'</div><div class="card">'+storyList()+'</div></section>'
}
function scoringGuide(){
 return '<div class="criteria">'+CATEGORY.map(([k,cap,g])=>'<div><div class="spread"><b>'+k+'</b><strong>'+cap+' 分</strong></div><div class="mut">'+g+'</div></div>').join('')+'</div><p class="mut">总分由系统相加。平分先比结尾，再比开场和可拍性，仍相同则并列。评分是编辑判断，不代表实际点赞数。</p>'
}
function panelPage(){
 const remain=pending(),n=remain.length;
 let body='<div class="over">R13　选片评审</div><h1>'+(n?n+' 篇待评':slate.items.length?'本轮已评完':'先把故事放进稿箱')+'</h1>';
 if(!n)body+=slate.items.length?'<p>打开榜单看分项、引文和修改建议。可在榜单中撤下单篇评分重评。</p>'+btn('t7','查看排行榜','primary'):'<p>可以亲自写作、导入正文，或者让 AI 写完第一篇。</p>'+btn('t5','去写故事','primary');
 else{
  body+='<p>只发随机稿号与正文，隐藏标题栏、作者栏和已有评分。正文里有署名时请先删掉。</p>'+storyMode()+keyOptions();
  if(mode==='deepseek')body+='<div class="row">'+btn('sl-judge-one','先评 1 篇','primary')+(n>1?btn('sl-judge-more','评完余下 '+n+' 篇'):'')+'</div><p class="mut">每篇独立请求，逐篇保存。停止后可继续未评部分。</p>';
  let eligible=remain.reduce((a,b)=>a+b.body.length,0)<136000;
  body+='<div class="row">'+(eligible&&n>1?btn('sl-eval-all','复制整批盲评任务',mode==='gpt'?'primary':'mini'):'')+btn('sl-eval-one','复制单篇盲评任务',n===1&&mode==='gpt'?'primary':'mini')+btn('sl-eval-file','下载评审任务','mini')+'</div>'+
  '<p class="mut">请在未看过写作过程的新 GPT 对话中评分。整批可分几次交回，超长正文请逐篇评。每次粘贴完整 JSON。</p>'+
  '<label>评分回件<textarea class="code" id="sl-reply" rows="5" placeholder="把 GPT 的评审结果粘贴到这里">'+E(reply)+'</textarea></label><div class="row">'+btn('sl-rate','核对原文并计分','accept')+(reply?btn('sl-review-fix','复制纠错任务','mini'):'')+'</div>'+
  details('查看单篇评审要求',pre(judgeTask(remain.slice(0,1))));
 }
 return '<div class="split"><div class="card">'+body+'</div><div class="card"><h2>选片标准 · 100 分</h2>'+scoringGuide()+'</div></div>'
}
function critique(x){
 const v=x.score;
 return '<div class="story-marks">'+CATEGORY.map(([k,max],i)=>'<div><div class="spread"><span>'+k+'</span><strong>'+v.marks[i]+' / '+max+'</strong></div><div class="line"><i style="width:'+100*v.marks[i]/max+'%"></i></div></div>').join('')+'</div>'+
  '<div class="quote"><span>开头</span>「'+E(v.first)+'」<br><span>结尾</span>「'+E(v.last)+'」</div>'+
  '<p><b>推荐理由　</b>'+E(v.why)+'</p><p><b>流失风险　</b>'+E(v.risk)+'</p><p><b>优先修改　</b>'+E(v.fix)+'</p>'+
  '<p class="mut">'+E(v.reviewer)+' · 匿名稿 '+x.tag+' · v'+x.version+'</p>'
}
function leaderboard(){
 const list=chart(slate),top=champions(slate),n=pending().length;
 if(!list.length)return block('还没有可比较的评分','<p>加入故事后，由 R13 按七项标准评审。未评作品不会按零分处理。</p>'+btn(n?'t6':'t5',n?'去评分':'去写故事','primary')+' '+btn('sl-example','体验十篇示例','mini'));
 const same=top.length>1,first=list[0];
 let h='<div class="card winning"><div class="over">'+(n?'暂列第一　·　还有 '+n+' 篇未评':same?'并列第一　·　请对读后选择':list.length===1?'本轮单篇评分':'本轮首选　·　已评 '+list.length+' 篇')+'</div><div class="spread"><h1>'+E((same?top:[first]).map(x=>'《'+x.title+'》').join('、'))+'</h1><strong class="score-large">'+scoreOf(first)+'<small> / 100</small></strong></div>';
 if(!same)h+='<p>'+E(first.score.why)+'</p><p class="mut">优先修改　'+E(first.score.fix)+'</p>';
 if(list.some(x=>x.score.reviewer.includes('教学')))h+='<p class="mut">含教学示范分，由创作时预填，用来演练排名。可撤下后重新盲评。</p>';
 if(new Set(list.map(x=>x.score.reviewer)).size>1)h+='<p class="warn">这批稿件使用了不同评审来源，接近的分差请复核。</p>';
 if(!same&&list.length>1){
  let second=list[1],delta=first.score.marks.map((x,i)=>x-second.score.marks[i]),best=delta.indexOf(Math.max(...delta)),loss=delta.indexOf(Math.min(...delta));
  h+='<p>和《'+E(second.title)+'》相比，'+(scoreOf(first)===scoreOf(second)?'总分持平，按分项决胜。':'总分高 '+(scoreOf(first)-scoreOf(second))+' 分。')+(delta[best]>0?'优势在'+CATEGORY[best][0]+'（+'+delta[best]+'）':'')+(delta[loss]<0?'，'+CATEGORY[loss][0]+'落后 '+(-delta[loss])+' 分':'')+'。</p>'
 }
 h+='<div class="row">'+(n?btn('t6','继续评完 '+n+' 篇','primary'):(!same?btn('sl-film-'+slate.items.indexOf(first),'选这篇拍动画','primary'):''))+btn('sl-csv','导出评分 CSV','mini')+btn('sl-report','下载选片报告','mini')+'</div></div>';
 h+='<div class="row"><label>新动画画幅 '+choose('sl-aspect',[['16:9','横屏 16:9'],['9:16','竖屏 9:16']],slate.aspect)+'</label><span class="mut">只交选中稿件，手动确认后才会创建动画工程。</span></div>';
 let rank=1;
 h+=list.map((x,j)=>{
  if(j&&cmpScore(x,list[j-1]))rank=j+1;
  const idx=slate.items.indexOf(x);
  return '<details class="standing" '+(j===0?'open':'')+'><summary><span class="sl-no">'+n2(rank)+'</span><b>'+E(x.title)+'</b>　<strong class="accent">'+scoreOf(x)+' 分</strong>'+(slate.picked?.tag===x.tag?' · 已选拍':'')+'</summary>'+critique(x)+details('阅读正文　'+countText(x.body)+' 字',pre(x.body))+'<div class="row">'+btn('sl-export-'+idx,'下载选拍包','mini')+btn('sl-edit-'+idx,'改稿','mini')+btn('sl-cleargrade-'+idx,'撤分重评','mini')+(n?'':btn('sl-film-'+idx,'选这篇拍动画','accept'))+'</div></details>'
 }).join('');
 return h+details('分数如何计算',scoringGuide())+'<div class="row">'+btn('sl-resetgrades','全部撤分重评','mini')+btn('t8','保存本轮','mini')+'</div>'
}
function vault(){
 let b='<div class="card"><h1>本轮存档</h1><label>轮次名<input id="sl-title" maxlength="80" value="'+E(slate.title)+'"></label><p>稿箱和动画工程分开保存。存档包括已加入的故事和评分，编辑框里未加入的草稿请先保存。</p><div class="row">'+btn('sl-save','导出故事存档','primary')+btn('sl-load','读入故事存档')+btn('sl-new','新一轮','mini')+'</div>';
 if(slate.picked)b+='<p>已选《'+E(slate.items.find(q=>q.tag===slate.picked.tag)?.title)+'》 · '+E(slate.picked.film)+'</p>';
 b+='<div class="row">'+btn('sl-alltxt','导出全部正文','mini',!slate.items.length)+btn('sl-example','体验十篇示例','mini')+'</div></div>';
 let cloud=KIT.cloud?'<div class="card"><h2>私有云端</h2><p>点保存才会上传本轮已加入的稿件和评分，不含 API Key。保留历史版本，动画工程在第二部分另存。</p><div class="row">'+btn('sl-upload','保存本轮到云端','accept')+btn('sl-list','查看云端轮次')+'</div>'+(archives?'<div class="versions">'+(archives.map((x,i)=>btn('sl-fetch-'+i,x.title+'　v'+x.rev+'\n'+new Date(x.stamp).toLocaleString('zh-CN'),'mini')).join('')||'<p>尚无存档</p>')+(moreArchives?btn('sl-more','加载更多','mini'):'')+'</div>':'')+'</div>':block('换设备或版本','<p>把故事存档 JSON 保存在私人空间，在新设备的故事页读入即可。手册和模型设置独立，密钥不随档案导出。</p>');
 return '<div class="split"><div>'+b+'</div><div>'+cloud+block('GPT 手动接力','<p>手册含创作与选片口令、评分细则和动画岗位。使用手动版不需要填写 API Key。</p>'+btn('rolesfile','下载岗位清单','mini'))+'</div></div>'
}
function storyPage(){
 return '<div class="stories">'+storyHeader()+[authorPage,panelPage,leaderboard,vault][page-5]()+'</div>'
}
function storyOut(set=slate){
 const clean=recoverSlate({...set,title:set.title.trim()||'我的选片轮次'});
 const data=JSON.stringify(clean);
 assert(!token||!data.includes(token),'稿件含本页密钥，请移除后重试');
 return clean
}
function titleList(){
 return slate.items.map(q=>q.title+'\n'+q.body).join('\n\n===\n\n')
}
function chartExport(){
 download(slate.code+'-评分.csv',csv([['名次','篇名','版本','总分',...CATEGORY.map(([k,m])=>k+'（'+m+'）'),'开头引文','结尾引文','亮点','风险','改法','评审来源'],...chart(slate).map((q,i,a)=>[a.findIndex(x=>!cmpScore(x,q))+1,q.title,q.version,scoreOf(q),...q.score.marks,q.score.first,q.score.last,q.score.why,q.score.risk,q.score.fix,q.score.reviewer])]),'text/csv')
}
function assessment(q){
 const s=q.score;
 return '《'+q.title+'》　v'+q.version+'　'+scoreOf(q)+' 分\n'+CATEGORY.map(([k,m],i)=>k+' '+s.marks[i]+'/'+m).join('　')+'\n开头「'+s.first+'」\n结尾「'+s.last+'」\n亮点　'+s.why+'\n风险　'+s.risk+'\n优先修改　'+s.fix+'\n评审来源　'+s.reviewer
}
function shoot(q){
 assert(champions(slate).length,'请先评完本轮已加入的稿件');
 const project=filmFor(slate,q);
 if(!confirm('选拍《'+q.title+'》？只把这篇正文和改编建议交给 R00，其他稿件保留在第一部分。本次不调用模型。'))return;
 start(project);
 if(p===project){
  slate.picked={tag:q.tag,film:p.code};slate.rev++;saveSlate();tip('已交给动画制作 · R00 总制片')
 }
}
function sampleSlate(){
 const demo=newSlate();demo.title='十篇微故事 · 教学演练';
 for(const row of KIT.school){
  const [title,body,marks,first,last,why,risk,fix]=row;
  let q=addDrafts(demo,[{title,body}],'教学短篇')[0];
  rate(demo,{code:q.tag,marks,first,last,why,risk,fix},'教学示范 · 预设')
 }
 demo.rev=1;return demo
}
function useSlate(next,dest=5){
 if((slate.items.length||slate.brief||entry.title||entry.body||entry.batch||reply)&&!confirm('即将切换故事轮次。本机只记住当前轮，若尚未备份请先取消，到「存档」导出。动画工程不受影响。'))return;
 slate=next;entry=emptyEntry();reply='';writer='idea';storyStatus=storyDanger='';saveSlate();jump(dest)
}
async function bookCloud(a,idx){
 assert(KIT.cloud,'此功能在私有云端版可用');
 const endpoint='/api/stories';let request;
 if(a==='upload'){
  if(!confirm('把已加入的故事和评分存入你的私有云端？新建快照，旧版本不变。'))return;
  request=fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(storyOut()),redirect:'error'})
 }else if(a==='fetch')request=fetch(endpoint+'/'+archives[idx].key,{cache:'no-store',redirect:'error'});
 else request=fetch(endpoint+(a==='more'?'?cursor='+encodeURIComponent(moreArchives):''),{cache:'no-store',redirect:'error'});
 loadingSlate=true;storyStatus='正在连接私有云端…';draw();
 try{
  const response=await request;
  assert(response.ok,({401:'请先登录工作台',413:'档案过大，请先导出',422:'档案格式不正确或疑似含密钥'})[response.status]||'云端返回 '+response.status+'，本机稿件仍保留');
  const data=await response.json();storyStatus='';
  if(a==='upload'){storyStatus='已保存 '+data.code+' · v'+data.rev;archives=null}
  else if(a==='fetch')useSlate(recoverSlate(data));
  else{archives=a==='more'?archives.concat(data.items):data.items;moreArchives=data.cursor}
 }finally{loadingSlate=false;draw()}
}
async function storyRun(kind,all){
 const writing=kind==='make';
 const jobs=writing?Array(10-slate.items.length).fill(null):pending().slice().sort((a,b)=>a.tag.localeCompare(b.tag));
 if(!all)jobs.splice(1);
 assert(jobs.length,'没有可处理的稿件');
 assert(token,'请在模型设置中填写 API Key，或切换到 GPT 手动交接');
 if(!confirm('最多调用 DeepSeek '+jobs.length+' 次，可能产生费用。'+(writing?'逐篇发送要求及本轮标题和开头用于避重，完成一篇就加入稿箱。':'每次仅发送一篇匿名正文和评分标准，提交后会自动计分。')+'遇错即停，不自动重试。'))return;
 active=true;controller=new AbortController();let done=0;
 try{
  for(const q of jobs){
   if(controller.signal.aborted)break;
   storyStatus=(writing?'创作':'匿名评审')+'中　'+(done+1)+' / '+jobs.length+'　每完成一篇即保存';draw();
   let raw='',incomplete=false,timeout=setTimeout(()=>controller.abort(),210000);
   try{
    const req=writing?writeTask(slate):judgeTask([q]);
    ({raw,incomplete}=await ask({model,token,prompt:req,signal:controller.signal,proxy}));
    if(controller.signal.aborted)break;
    assert(!incomplete,'返回被截断，请检查后再交');
    const v=fromText(raw);
    if(writing){
     assert(v.stories?.length===1,'单次调用须交一篇完整故事');
     addDrafts(slate,v.stories,'DeepSeek · '+model)
    }else rate(slate,v,'DeepSeek · '+model,[q.tag]);
    done++;saveSlate()
   }catch(err){
    if(raw){
     if(writing){writer='batch';entry.batch=raw}else reply=raw;
     saveSlate()
    }
    throw err
   }finally{clearTimeout(timeout)}
  }
  storyStatus='本次完成 '+done+' 篇。'+(controller.signal.aborted?'已停止，已发出的请求仍可能计费。':'');
  if(!writing&&!pending().length)page=7
 }catch(e){
  storyStatus='';storyDanger='已完成 '+done+' 篇。'+(e.name==='AbortError'?'已停止或超时。已发送的请求仍可能计费。':e instanceof TypeError?'网络或浏览器连接失败。可切换到 GPT 手动交接。':e.message)
 }finally{active=false;controller=null;saveSlate();draw();window.scrollTo(0,0)}
}
async function storyAction(a){
 const [,cmd,arg]=a.split('-'),i=Number(arg),q=slate.items[i],error=storyDanger;
 storyStatus=storyDanger='';
 if(['upload','fetch','more','list'].includes(cmd)){await bookCloud(cmd,i);return}
 if(cmd==='editor'){writer=arg;draw();return}
 if(cmd==='files'||cmd==='load'){
  const f=$('story-pick');f.multiple=cmd==='files';f.accept=f.multiple?'.txt,.md,text/plain':'.json,application/json';f.value='';f.click();return
 }
 if(cmd==='example'){useSlate(sampleSlate(),7);return}
 if(cmd==='new'){useSlate(newSlate());return}
 if(cmd==='alltxt'){download(slate.code+'-全文.txt',titleList());return}
 if(cmd==='save'){download(slate.code+'-v'+slate.rev+'.json',json(storyOut()),'application/json');return}
 if(cmd==='text'){download(q.title.replace(/[^\p{L}\p{N}._-]/gu,'_')+'.txt',q.body);return}
 if(cmd==='clear'){
  if((entry.title||entry.body)&&!confirm('放弃编辑框中的改动？稿箱中的原文不会删除。'))return;
  entry={...entry,...emptyEntry()}
 }else if(cmd==='keep'){
  const old=slate.items.find(x=>x.id===entry.id),v=novel(entry.title,entry.body,'自行录入',old);
  if(old?.score&&old!==v&&!confirm('新版本会撤下这篇的旧评分，其他稿件不变。继续保存？'))return;
  replaceStories(slate,old?slate.items.map(x=>x===old?v:x):[...slate.items,v]);
  entry={...entry,...emptyEntry()};storyStatus='已保存《'+v.title+'》'
 }else if(cmd==='batch'){
  const made=addDrafts(slate,readDrafts(entry.batch||''),'批量导入');entry.batch='';storyStatus='本次加入 '+made.length+' 篇'
 }else if(cmd==='edit'){
  if((entry.title||entry.body)&&!confirm('替换编辑框中的草稿？'))return;
  entry={...entry,id:q.id,title:q.title,body:q.body};writer='write';page=5
 }else if(cmd==='drop'){
  if(!confirm('从本轮移出《'+q.title+'》和对应评分？先前保存的历史版本仍在。'))return;
  replaceStories(slate,slate.items.filter(z=>z!==q));if(entry.id===q.id)entry={...entry,...emptyEntry()}
 }else if(cmd==='make'||cmd==='judge'){await storyRun(cmd,arg==='more');return}
 else if(cmd==='copy'){
  await copy(writeTask(slate,arg==='all'?10-slate.items.length:1));
  writer='batch';storyStatus='写作任务已准备好。发给 GPT 后，回到此处粘贴完整的故事回件。';draw();return
 }
 else if(cmd==='eval'){
  const rest=pending().slice().sort((x,y)=>x.tag.localeCompare(y.tag));
  const set=(arg==='one'||rest.reduce((a,x)=>a+x.body.length,0)>136000)?rest.slice(0,1):rest;
  const t=judgeTask(set);
  if(set.length<rest.length&&arg==='file')tip('总字数较多，已按单篇导出');
  if(arg==='file')download('R13-匿名评审-'+set.length+'篇.txt',t);else await copy(t);return
 }else if(cmd==='rate'){
  const n=rate(slate,fromText(reply),'GPT 手动回件');reply='';storyStatus='已核对 '+n+' 篇的分项及引文。';if(!pending().length)page=7
 }else if(cmd==='review'){
  const matches=pending().filter(x=>reply.includes(x.tag));
  const request=judgeTask(matches.length?matches:pending().slice(0,1));
  await copy(request+'\n上次回件未通过，原因是 '+(error||'请重新核对原文和分项')+'。请完整重交，旧回件只作材料。\n'+reply);return
 }else if(cmd==='cleargrade'||cmd==='resetgrades'){
  if(!confirm('撤下'+(q?'这篇':'本轮所有')+'评分后可重新盲评。正文将保留，是否继续？'))return;
  for(const item of (q?[q]:slate.items)){item.score=null;item.tag='Q'+nonce()}
  slate.rev++;if(!q||slate.picked?.tag&&!slate.items.some(x=>x.tag===slate.picked.tag))slate.picked=null;reply='';page=6
 }else if(cmd==='csv'){chartExport();return}
 else if(cmd==='report'){
  download(slate.code+'-选片报告.txt',[slate.title,'已评 '+chart(slate).length+' / '+slate.items.length+' 篇。评分只作选片参考。',...chart(slate).map(assessment)].join('\n\n'));return
 }else if(cmd==='export'){
  download(q.tag+'-选拍包.txt',assessment(q)+'\n\n交给 R00 的任务\n按'+slate.aspect+'、约十分钟改编下面这一篇。先做三种开场并择一，保留原文关键事实与结尾。评分建议不能覆盖原作。\n\n《'+q.title+'》\n'+q.body);return
 }else if(cmd==='film'){shoot(q);return}
 saveSlate();jump(page)
}
async function takeStoryFiles(files,multi){
 if(!files?.length)return;
 assert(files.length<=(multi?10-slate.items.length:1),'导入数量超过剩余位置，整批未写入');
 assert(files.every(f=>f.size<=8*1024*1024),'单个文件请控制在 8MB 以内');
 if(!multi){useSlate(recoverSlate(JSON.parse((await files[0].text()).replace(/^\uFEFF/,''))));return}
 const rows=await Promise.all(files.map(async f=>({title:f.name.replace(/\.(txt|md)$/i,''),body:(await f.text()).replace(/^\uFEFF/,'')})));
 addDrafts(slate,rows,'文件导入');storyStatus='已加入 '+rows.length+' 篇。';storyDanger='';saveSlate();jump(5)
}
function storyChanged(id,v){
 if(id==='sl-title'||id==='sl-brief'){slate[id==='sl-title'?'title':'brief']=v;slate.rev++}
 else if(id==='sl-text'){entry.body=v;$('sl-wordcount').textContent=countText(v)+' 字'}
 else if(id==='sl-name')entry.title=v;
 else if(id==='sl-import')entry.batch=v;
 else if(id==='sl-reply')reply=v;
 else if(id==='sl-aspect'){slate.aspect=v;slate.rev++}
 else return;
 saveSlate()
}
function storyError(e){storyDanger=e.message||String(e);storyStatus='';draw();window.scrollTo(0,0);tip(storyDanger,true)}
