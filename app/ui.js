'use strict';
const $=id=>document.getElementById(id);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,c='',disabled=false)=>'<button type="button" class="'+c+'" data-a="'+E(a)+'"'+(disabled?' disabled':'')+'>'+E(t)+'</button>';
const pre=(s,c='')=>'<pre class="'+c+'">'+E(s)+'</pre>';
const details=(title,body,open=false)=>'<details'+(open?' open':'')+'><summary>'+E(title)+'</summary>'+body+'</details>';
const block=(heading,body)=>'<section class="card"><h3>'+E(heading)+'</h3>'+body+'</section>';
const choose=(id,list,chosen)=>'<select aria-label="'+E(id)+'" id="'+id+'">'+list.map(([v,t])=>'<option value="'+E(v)+'"'+(v===chosen?' selected':'')+'>'+E(t)+'</option>').join('')+'</select>';
let mode=KIT.edition,page=5,p=null,focusId='',showSteps=false,stageFilter=0,onlyPilot=false,shotN=0;
let timer,controller,active=false,callInfo='',lastInvalid=false,modePick='',budget=1;
let form={title:'',source:'',aspect:'16:9',note:'忠于原作的人物、因果和结局。横屏或竖屏按项目设定。优先用可见动作讲清关系，先试开场和最难镜。'};
let token='',model='deepseek-flash';
const storeKey='reel-v1-'+KIT.edition;
const proxy=location.origin==='http://127.0.0.1:8765';
const report=()=>KIT.report.split(/\n/).map(t=>t.startsWith('#')?'<h3>'+E(t.replace(/^#+\s*/,''))+'</h3>':t.startsWith('|---')?'':t.startsWith('| ')?'<div class="notice"><strong class="accent">'+E(t.split('|')[1])+'</strong><p>'+E(t.split('|')[2])+'</p><span class="mut">'+E(t.split('|')[3])+'</span></div>':'<p>'+E(t.replace(/^- /,''))+'</p>').join('');
function tip(t,bad=false){clearTimeout(timer);$('toast').textContent=t;$('toast').className=bad?'warn':'';timer=setTimeout(()=>{$('toast').textContent=''},bad?7400:2800)}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify({p,form}));$('unpersist').textContent=''}
 catch{$('unpersist').textContent='浏览器不能保存此次修改。关闭前请导出工程 JSON。'}
}
try{
 const val=JSON.parse(localStorage.getItem(storeKey)||'null');
 if(val){if(val.p){p=restore(val.p);if(!slate.items.length&&!slate.brief&&!entry.body)page=0;}if(val.form?.note)form=val.form}
}catch{$('unpersist').textContent='没有读取到本地记录，请导入备份。'}
function download(name,body,type='text/plain'){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)
}
async function copy(t){
 try{await navigator.clipboard.writeText(t)}catch{
 const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.focus();a.select();a.setSelectionRange(0,a.value.length);
 let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();
 if(!ok){download('交接内容.txt',t);tip('无法复制，已改为下载文本');return}
 }tip('已复制')
}
function jump(i){page=i;draw();window.scrollTo(0,0)}
function start(newP){
 if(p&&!confirm('将切换当前项目。若要保留旧项目，请先取消并导出工程。'))return;
 p=newP;focusId='';callInfo='';lastInvalid=false;stageFilter=shotN=0;onlyPilot=false;save();jump(1)
}
function home(){
 const info=p?'<div class="card"><div class="over">当前工程 / '+E(p.code)+' · V'+p.rev+'</div><h2>'+E(p.title)+'</h2><p>'+E(label(current(p)))+'</p><div class="row">'+btn('t1','继续制作','accept')+btn('export','导出工程')+btn('t2','查看镜头')+'</div></div>':'';
 return (KIT.cloud?cloudPanel():'')+info+'<div class="split"><div class="card"><div class="over">故事立项　/　目标 10 分钟</div><h1>把短篇拍成动画</h1><p class="mut">导入小说，逐岗完成改编、剧本、分镜与声音设计。实际镜头制作和审片单独验收。</p><div class="row">'+btn('txt','导入小说 TXT','mini')+btn('load','读入项目 JSON','mini')+'</div><div class="duo"><label>新项目名称<input id="title" maxlength="80" placeholder="例如　兔子只点了一次头" value="'+E(form.title)+'"></label><label>画幅'+choose('aspect',[['16:9','16:9　横屏'],['9:16','9:16　竖屏']],form.aspect)+'</label></div><label>短篇小说　<small id="count">'+form.source.length+' 字符</small><textarea id="source" rows="7" placeholder="粘贴有权改编的原文。仅主动调用模型或保存到云端时发送。">'+E(form.source)+'</textarea></label>'+details('创作要求与禁改事实','<textarea id="note" rows="4">'+E(form.note)+'</textarea>')+'<div class="row">'+btn('new','创建新项目','primary wide')+btn('reset','清空表单','subtle')+'</div></div><div><div class="feature">'+(KIT.art?'<img alt="原创概念图，天台的两只兔子" src="'+KIT.art+'">':'')+'<div><div class="over">原创试制　/　10:00　·　108 镜</div><h2>兔子只点了一次头</h2><p>我关了最后一盏灯，我的影子却还在朝我点头。</p><p class="mut">跟着 12 场戏，找出为什么同一只兔子总少点一次头。内置可编辑样例，不发送模型请求。</p>'+btn('demo','打开完整示例','accept')+'</div></div>'+block('两种做法，随时换手','<p>DeepSeek 版可以逐岗生成，或限次接力。GPT 版可直接复制交接单，把回答贴回后校验。两版都能导出同一份工程。</p>'+btn('t4','查看操作指南','mini'))+'</div></div>'
}
function api(){
 return '<section class="card api"><div class="over">模型设置 · '+(KIT.cloud?'私有工作台转发 · 不保存密钥':proxy?'本机服务转发':'浏览器直连')+'</div><div class="duo"><label>API Key · 仅本页有效<input type="password" id="token" autocomplete="off" spellcheck="false" placeholder="在本机输入，不随工程保存"></label><label>模型 ID<input id="model" spellcheck="false" value="'+E(model)+'"></label></div><div class="row">'+btn('forget','清除密钥','mini')+choose('budget',[[1,'本次 1 次'],[3,'最多 3 次'],[6,'最多 6 次'],[12,'最多 12 次'],[25,'最多 25 次']],budget)+'</div><p class="mut">仅点击调用后将本岗输入发至 api.deepseek.com，可能产生费用。多次接力按格式校验采用草稿，遇到退件、错误或实物验收即停。详见下方交接单。</p></section>'
}
function work(){
 if(!p)return block('先导入一本小说','<p>也可用原创示例直接看分镜。</p><div class="row">'+btn('t0','去立项','primary')+btn('demo','打开示例')+'</div>');
 const all=stages(p),next=current(p),id=all.includes(focusId)?focusId:next,done=Object.keys(p.data).length,can=id===next;
 const steps='<aside class="card '+(showSteps?'full':'')+'"><div class="row"><strong>'+E(p.title)+'</strong>'+btn('steps',showSteps?'收起':'岗位列表','mini right')+'</div><small>V'+p.rev+'　已交接 '+done+' / '+all.length+' 项'+(!p.data.R03?' · 剧本后展开分场':'')+'</small><div class="line"><i style="width:'+100*done/all.length+'%"></i></div><div class="stage-list">'+all.map(k=>btn('job-'+k,(has(p.data,k)?'✓　':k===next?'▶　':'　　')+label(k),'stage '+(k===id?'active':has(p.data,k)?'done':''))).join('')+'</div><div class="row">'+(KIT.cloud?btn('cloudsave','存到云端','mini'):'')+btn('export','备份工程','mini')+btn('load','读入','mini')+(!can?btn('now','当前任务','mini'):'')+'</div></aside>';
 let content='';
 if(id==='END')content=block('发行方案已备','<p>这里保存了各岗位的采用记录。发布由你决定，软件不会上传成片。</p>'+pre(json(p.data.R12))+btn('export','导出完整工程','accept'));
 else{
  const job=role(id);
  content='<div class="card"><div class="over">'+(can?'当前任务':has(p.data,id)?'已采用 · 可回看':'尚未解锁')+'　/　'+id+'</div><h2>'+E(label(id))+'</h2><p>'+E(job.body.split('\n')[2])+'</p>'+details('本岗职责、输入与退件条件',pre(job.body))+'</div>';
  if(!can)content+=has(p.data,id)?block('采用的回件',pre(json(p.data[id]),'json')+'<div class="row">'+btn('copyold','复制结果')+btn('redo','从本岗返修')+btn('now','回到当前','accept')+'</div>'):block('尚需前序成果','<p>当前等待 '+E(label(next))+'</p>'+btn('now','去处理','accept'));
  else {
    const hand=human(id),ref=id==='R01',useApi=mode==='deepseek'&&!hand&&!ref;
    const pack=packet(p,id);
    content+='<div class="row">'+btn('switch',mode==='deepseek'?'切换到 GPT 手动交接':'切换到 DeepSeek 调用','mini')+btn('t2','查看镜头与导出','mini')+'</div>';
    if(p.change)content+='<div class="notice warn">'+E(p.change)+'</div>';
    if(hand)content+='<div class="notice">'+E(evidence[id])+'<br>只能人工签收。填写下方三项并确认。'+(id==='R08'?' 先去镜头页导出首帧和动画指令。':'')+'</div>';
    else if(ref)content+='<div class="notice">已预填本次参考片的观察。可修改迁移方法，或直接校验采用，不产生调用。</div>';
    if(useApi)content+=api();
    content+='<div class="card"><h3>'+(hand?'实物验收':ref?'拍法摘记':'本岗交接')+'</h3><div class="row">'+(useApi?btn('ask',budget===1?'调用本岗':'限次接力','primary'):'')+btn('copy',hand?'复制验收要求':'复制给 GPT',useApi?'':'primary')+btn('sendfile','导出交接单','mini')+'</div>'+
    (mode==='gpt'&&!hand&&!ref?'<p class="mut">在 GPT 中粘贴交接单，复制返回的整个 JSON 到下面，再校验。换对话无需重贴原文。</p>':'')+
    details('预览发送内容 · '+pack.length+' 字符',pre(pack))+'<div class="rule"></div><label>'+(hand?'签收记录（可直接贴 JSON，或使用下方填写按钮）':'岗位回件')+'<textarea id="draft" rows="9" class="code" spellcheck="false" placeholder="粘贴完整的 JSON 结果，也可直接修改">'+E(p.draft||prefill(p,id))+'</textarea></label><div class="row">'+(hand?btn('sign','填写签收信息','primary'):'')+btn('accept',hand?'登记实物验收':'校验并交下岗','accept')+btn('clear','重填','mini')+(lastInvalid?btn('repair','附上错误与原稿','mini'):'')+'</div></div>';
  }
 }
 const activity='<div id="activity" class="notice" '+(!callInfo&&!active?'hidden':'')+'><span id="msg">'+E(callInfo)+'</span> '+(active?btn('stop','停止','mini'):'')+'</div>';
 return '<div class="task">'+steps+'<div>'+activity+content+details('交接记录',pre(p.log.map(l=>'V'+l.rev+'　'+l.task+'　'+l.action+'　'+(l.note||l.by||'')).join('\n')||'尚未交接'))+'</div></div>'
}
function board(){
 if(!p?.data.R03)return block('分场表尚未建立','<p>编剧完成后这里显示分场时长，分镜按场追加。</p><div class="row">'+btn('t1','进入制作','primary')+btn('demo','使用示例')+'</div>');
 const rows=shots(p),d=p.data,plan=d.R03,full=!!d['R06-L'];
 const seconds=scenes(p).reduce((a,s)=>a+s.seconds,0);
 const visible=rows.filter(r=>(!stageFilter||r.scene===stageFilter)&&(!onlyPilot||r.pilot));
 shotN=Math.max(0,Math.min(shotN,visible.length-1));
 const r=visible[shotN];
 let html='<div class="card"><div class="over">'+E(p.aspect)+'　/　'+scenes(p).length+' 场　·　剧本 '+time(seconds)+'</div><h2>'+E(plan.title)+'</h2><p>'+E(plan.promise)+'</p><span class="badge">'+rows.length+' 镜　'+time(rows.at(-1)?.end||0)+'</span><small>'+(full?'已核对片长 · '+d['R06-L'].proofs.length+' 镜先试制':'当前草稿 · 还有分镜或线索待处理')+'</small><div class="row">'+btn('csv','镜表 CSV','mini',!rows.length)+btn('srt','字幕 SRT','mini',!rows.length)+btn('prompts','全片制作指令','mini',!rows.length)+btn('export','导出工程','mini')+'</div>'+
 details('逐场剧本与时长',scenes(p).map((s,i)=>'<div class="rule"></div><h3>'+n2(i+1)+'　'+E(s.name)+' · '+s.seconds+'秒</h3><p class="mut">'+E(s.turn)+'</p>'+pre(s.script)).join(''))+'</div>';
 if(!rows.length)return html+btn('t1','继续分镜','primary');
 html+='<div class="row">'+choose('scene',[[0,'全部场次'],...scenes(p).map((s,i)=>[i+1,n2(i+1)+'　'+s.name])],stageFilter)+btn('pilot',onlyPilot?'显示全部镜头':'只看试镜','mini',!full)+btn('t1','继续制作','mini')+'</div>';
 if(!r)return html+'<p>该场没有符合条件的镜头。调整上方筛选。</p>';
 return html+'<div class="card"><div class="row">'+btn('prev','上一镜','mini',shotN===0)+choose('shot',visible.map((q,i)=>[i,q.id+'　'+time(q.start)]),shotN)+btn('next','下一镜','mini',shotN===visible.length-1)+'</div><div class="rule"></div><div class="over">'+r.id+'　/　'+time(r.start)+' — '+time(r.end)+'　·　'+r.duration+' 秒　'+(r.pilot?'先试制':'')+'</div><h2>'+E(r.frame)+'　'+E(r.action)+'</h2><p>'+E(r.move)+'</p><p class="notice">'+E(r.line?r.speaker+'　「'+r.line+'」':'无台词')+'<br><small>'+E(r.sound)+'</small></p><div class="duo">'+['still','motion'].map((k,i)=>'<div class="shotprompt"><p>'+E(r[k])+'</p>'+btn('c-'+k,i?'复制动态指令':'复制首帧指令','mini')+'</div>').join('')+'</div><p class="mut">前镜　'+E(r.prev)+'<br>后镜　'+E(r.next)+'</p></div>'
}
function docs(){
 return block('两个版本 · 使用说明','<p>先在「故事创作与评选」写成一批短篇，或多选导入。到评分页用 R13 盲评，检查榜单、决定选拍，再创建独立动画工程。已有确定原作也可直接在下方流程立项。</p><p>一篇小说建一个工程。选择「项目」导入 UTF-8 小说，填片名和不可改事实。创建后会进入总制片岗。要换书，先备份旧工程。</p><p>DeepSeek 版先填本人的 API Key。单次生成要检查后采用，多次接力会自动采用通过结构检查的草案。停止后已发送的请求可能仍计费。直连如被浏览器限制，请在电脑运行源码包内的 python3 serve.py 打开本机版，或者切换到手动。</p><p>GPT 版直接复制交接单，发到任意新对话，贴回 JSON。遇到报错按提示纠正，或用「附上错误与原稿」再交本岗。R04 要求返修时，退到 R03。已采用的工作若返修，会撤下其后成果，先导出工程保留旧版。</p><p>R06 每次只画一场文字分镜。分场后做一次线索核对。R08 起要有实际制图、动画、录音和剪辑工具。审片交给未见剧本的观众，人工回填证据。最终 R12 只出方案。全程不自动外发。</p><p>软件默认在当前浏览器保存最近一个工程、表单和草稿，清浏览器数据会丢失。导出的 JSON 包含原文和记录，放在私有位置。换设备或版本时选「读入项目 JSON」。</p>')+details('参考片方法与验证',report())+details('原作 · 兔子只点了一次头',pre(KIT.demo.source))
}
function draw(){
 $('edition').textContent=mode==='deepseek'?'DeepSeek 版':'GPT 手动版';
 const writing=page>=5;
 $('divisions').innerHTML=btn('t5','故事创作与评选',writing?'selected':'')+btn('t0','动画制作',writing?'':'selected');
 const nav=writing?['写故事','评分','排行榜','存档']:['项目','制作','镜头','岗位','指南'];
 $('tabs').innerHTML=nav.map((t,i)=>btn('t'+(i+(writing?5:0)),t,i+(writing?5:0)===page?'on':'')).join('');
 $('root').innerHTML=writing?storyPage():[home,work,board,()=>'<h2>十四个岗位</h2><p class="mut">第一部分由 R02 写作、R13 选片评审，第二部分由 R00 调度原有十三岗。角色代表工作分工，实际执行者可兼岗，冷看须独立进行。</p>'+btn('rolesfile','下载岗位清单','mini')+'<div class="rule"></div>'+KIT.roles.map(r=>details(r.role,pre(r.body))).join(''),docs][page]();
 if($('token'))$('token').value=token;
 $('pick').disabled=active;
 if(active||loadingSlate)document.querySelectorAll('button:not([data-a="stop"]),textarea,select,input').forEach(el=>el.disabled=true)
}
function stillHere(){focusId='';lastInvalid=false;showSteps=false;callInfo='';save();jump(1)}
function markError(e){lastInvalid=true;callInfo=e.message||String(e);save();draw();tip(callInfo,true)}
async function run(){
 const limit=budget;
 const id=current(p);
 assert(!human(id)&&id!=='END'&&id!=='R01','这一岗由人工处理');
 assert(token,'请填写 API Key。无需发到聊天中。');
 const warning='将把'+(limit>1?'当前和后续岗位需要的原文或项目材料':'本岗预览中的材料')+(KIT.cloud?'与本次密钥交由私有工作台转发至 DeepSeek，密钥不保存在工程中，最多 ':'发送到 DeepSeek，最多 ')+limit+' 次请求，可能扣费。'+(limit>1?'通过格式检查的草稿会自动交给下一岗。':'')+(p.draft?'返回成功后会更新当前草稿。':'')+'继续吗？';
 if(!confirm(warning))return;
 active=true;controller=new AbortController();lastInvalid=false;
 let total=0,count=0,complete=false,fullusage=true;
 try{
   while(count<limit){
     const k=current(p);
     if(k==='END'||human(k))break;
     if(k==='R01'){accept(p,k,method,'内置看片记录');save();continue}
     callInfo='正在请求 '+label(k)+'　'+(count+1)+' / '+limit;draw();
     const timeout=setTimeout(()=>controller.abort(),210000);
     let res;try{res=await ask({model,token,prompt:packet(p,k),signal:controller.signal,proxy})}finally{clearTimeout(timeout)}
     count++;total+=res.tokens||0;fullusage&&=Number.isFinite(res.tokens);p.draft=res.raw;save();
     assert(!res.incomplete,'回答未正常收尾，保留原稿，请检查用量并缩短输入');
     const val=fromText(res.raw);check(p,k,val);
     if(limit===1){complete=true;break}
     if(!accept(p,k,val,'DeepSeek 自动草案'))break;
     save()
   }
   callInfo=(complete?'已生成，请检查并采用。':'已停止接力，当前为 '+label(current(p))+'。')+' 本轮 '+count+' 次返回'+(fullusage?'，合计 '+total+' tokens。':'。');
 }catch(e){
   lastInvalid=!!p.draft;
   callInfo=e.name==='AbortError'?'已停止或超时。已发出的请求可能仍计费。':e instanceof TypeError?'连接失败。请核对网络或浏览器跨域限制，可用本机服务或手动交接。':e.message;
 }finally{active=false;controller=null;save();draw();tip(callInfo,lastInvalid)}
}

async function action(a){
 if(loadingSlate)return;
 if(a.startsWith('sl-')&&!active){try{await storyAction(a)}catch(e){storyError(e)}return}
 if(a.startsWith('cloud')&&KIT.cloud&&!active){await clouds(a);return}
 if(a==='stop'){controller?.abort();return}
 if(active)return;
 if(/^t\d$/.test(a)){storyStatus=storyDanger='';jump(Number(a[1]));return}
 if(a==='switch'){mode=mode==='gpt'?'deepseek':'gpt';token='';budget=1;draw();tip(mode==='gpt'?'已切换为 GPT 手动交接':'已切换为 DeepSeek');return}
 if(a==='forget'){token='';draw();tip('本页密钥已清除');return}
 if(a==='txt'||a==='load'){modePick=a;$('pick').value='';$('pick').click();return}
 if(a==='reset'){
   if(!confirm('清空新项目表单？当前工程仍然保留。'))return;
   form={...form,title:'',source:''};save();draw();return
 }
 if(a==='new'){
   assert(form.title.trim()&&form.source.trim(),'请填写项目名称和小说原文');
   start(create(form));return
 }
 if(a==='demo'){start(example());return}
 if(a==='rolesfile'){download('GPT角色清单与交接手册.txt',KIT.manual);return}
 if(a==='steps'){showSteps=!showSteps;draw();return}
 if(a.startsWith('job-')){focusId=a.slice(4);showSteps=false;jump(1);return}
 if(a==='now'){focusId='';showSteps=false;jump(1);return}
 if(a==='export'){download(p.code+'-v'+p.rev+'.json',json(snapshot(p)),'application/json');return}
 if(a==='ask'){await run();return}
 if(a==='sign'&&human(current(p))){
  const version=prompt('实物文件名、版本或哈希');if(!version?.trim())return;
  const reviewer=prompt('实际核验人');if(!reviewer?.trim())return;
  const evidence=prompt('至少12字，填写镜号、时间码、核对结果和未解决问题。有未关闭的严重问题请先返修。');if(!evidence?.trim())return;
  p.draft=json({status:'PASS',version,reviewer,evidence});save();draw();tip('请核对记录，再点登记实物验收');return
 }
 const k=current(p);
 if(a==='copy'){await copy(packet(p));return}
 if(a==='copyold'){await copy(json(p.data[focusId]));return}
 if(a==='sendfile'){download(p.code+'-'+k+'.txt',packet(p));return}
 if(a==='clear'){p.draft='';p.change='';callInfo='';lastInvalid=false;save();draw();return}
 if(a==='accept'){
   try{
     const v=fromText($('draft').value);
     if(human(k)&&!confirm('确认已核对真实素材和记录？该签收属于人工声明。'))return;
     const ok=accept(p,k,v,human(k)?'人工签收':'人工采用');stillHere();tip(ok?'已采用，交给下一岗':'审读退件，已回到编剧',!ok)
   }catch(e){markError(e)}return
 }
 if(a==='repair'){
   p.change='原回件未通过，请按以下问题修正完整 JSON，不要只给差异。'+callInfo;
   lastInvalid=false;save();draw();tip('已更新交接单，可以重新复制或调用');return
 }
 if(a==='redo'){
   const reason=prompt('将撤下本岗之后的采用结果。请先导出保留旧版本。填写返修理由，取消可退出。');
   if(!reason?.trim())return;
   rollback(p,focusId,reason.trim());stageFilter=shotN=0;onlyPilot=false;stillHere();return
 }
 if(a==='prev'||a==='next'){shotN+=a==='prev'?-1:1;draw();return}
 if(a==='pilot'){onlyPilot=!onlyPilot;shotN=0;draw();return}
 const list=shots(p);
 if(a.startsWith('c-')){await copy(list.filter(r=>(!stageFilter||r.scene===stageFilter)&&(!onlyPilot||r.pilot))[shotN][a.slice(2)]);return}
 if(a==='csv')download(p.code+'-镜表.csv',csv([['镜号','场','开始','结束','秒','景别','动作','摄影','角色道具','说话人','台词','表演','声音','试镜','首帧','动态'],...list.map(r=>[r.id,r.scene,time(r.start),time(r.end),r.duration,r.frame,r.action,r.move,r.assets,r.speaker,r.line,p.data.R07.voices[r.speaker]||'',r.sound,r.pilot?'是':'',r.still,r.motion])]),'text/csv');
 if(a==='srt')download(p.code+'-字幕.srt',srt(list));
 if(a==='prompts')download(p.code+'-指令.txt',list.map(r=>[r.id+'　'+time(r.start)+'　'+(r.pilot?'先做样镜':''),r.still,r.motion,'前接 '+r.prev,'后接 '+r.next,'声音 '+r.sound+'　'+r.speaker+' '+r.line].join('\n')).join('\n\n'))
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b)action(b.dataset.a).catch(e=>tip(e.message,true))});
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id.startsWith('sl-'))storyChanged(id,value);
 if(['source','title','note'].includes(id)){form[id]=value;if(id==='source')$('count').textContent=value.length+' 字符';save()}
 if(id==='draft'){p.draft=value;save()}
 if(id==='token')token=value.trim();
 if(id==='model')model=value.trim()
});
document.addEventListener('change',async e=>{
 const {id,value,files}=e.target;
 if(id==='story-pick'&&files?.length){
   try{await takeStoryFiles(Array.from(files),e.target.multiple)}catch(err){storyError(err)}return
 }
 if(id==='sl-aspect'&&slate.aspect!==value)storyChanged(id,value);
 if(id==='aspect'){form.aspect=value;save()}
 if(id==='budget'){budget=Number(value);draw()}
 if(id==='scene'){stageFilter=Number(value);shotN=0;draw()}
 if(id==='shot'){shotN=Number(value);draw()}
 if(id==='pick'&&files?.[0]){
   try{
    assert(files[0].size<=8*1024*1024,'文本或工程请控制在8 MB内');
    const raw=(await files[0].text()).replace(/^\uFEFF/,'');
    if(modePick==='txt'){
     assert(raw.trim()&&!raw.includes('\ufffd')&&!raw.includes('\u0000')&&raw.length<=80000,'请导入不超过8万字符的 UTF-8 纯文本');
     form.source=raw;form.title=files[0].name.replace(/\.(txt|md)$/i,'').slice(0,80);save();jump(0)
    }else start(restore(JSON.parse(raw)));
   }catch(err){tip(err.message,true)}
 }
});
window.addEventListener('pagehide',()=>{token='';if($('token'))$('token').value='';controller?.abort()});
draw();
