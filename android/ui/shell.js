'use strict';
function advice(){
 return block('从一句话到一部短片','<p>1　灵感页收集评论和生活观察，也可选择有出处的留言大意，或导入参考短篇提炼技法。</p><p>2　设定方向和门槛。每组最多补找三次。凑足合格灵感后，逐篇推演结局、写成小说、审读并独立评分。</p><p>3　百篇选片只比较新版作品。十强复选会重新读全文，可能选出旧榜首以外的故事，或全部暂缓。</p><p>4　确认选拍后生成动画工程。火山视频每镜单独确认并计费。更换设备前备份，密钥仅在本机保存。</p>'+ruleCard4())
}
function keyCard(key,label,host){
 const state=window.Reel?.keyState?.(key)||(hasKey(key)?'已配置':'未配置');
 return '<div class="keyline"><b>'+label+'</b><p class="mut">'+E(state)+'　'+host+'</p><div class="row">'+mbtn('key-'+key,hasKey(key)?'更换密钥':'填写密钥','mini')+(hasKey(key)?mbtn('remove-'+key,'清除','mini')+(key==='git'?'':mbtn('test-'+key,key==='ark'?'测试查询权限':'测试连接','mini')):'')+'</div></div>'
}
function settingsPage(){
 return '<div class="row">'+mbtn('return','‹ 返回','mini')+'</div><div class="card">'+headerline('本机设置','模型与密钥')+
 '<p>密钥在安卓原生窗口输入，默认用系统密钥库加密保存在本机。圆点是密码遮挡，可在输入时临时显示。选「仅本次」时退出后需要重填。不会随作品导出。</p>'+
 '<label>文字创作方式'+choose('workMode',[['deepseek','DeepSeek 自动接力'],['gpt','GPT 手动交接']],mode)+'</label><label>DeepSeek 模型'+choose('dsModel',[['deepseek-flash','deepseek-flash'],['deepseek-v4-pro','deepseek-v4-pro']],model)+'</label>'+
 keyCard('deep','DeepSeek · 故事','api.deepseek.com')+keyCard('ark','火山方舟 · 视频','ark.cn-beijing.volces.com')+
 '<label>火山模型 ID 或推理接入点 ID<input id="arkname" maxlength="100" value="'+E(vcfg.model)+'" placeholder="doubao-seedance-2-6-261215 或 ep-…"></label><p class="mut">使用方舟 API Key。测试只读取任务列表的响应状态，不创建视频。实际可用模型以方舟控制台授权为准。</p>'+mbtn('video','打开视频工作区','accept')+'</div>'+advice()+block('关于本机版','<p>十分钟放映室 · 4.0　数据默认保存在本机。联网刷新可获取公开榜单或社区评论。使用模型时仅把所需内容发送给对应提供方。教学示例分数为预填数据。</p>'+btn('rolesfile','导出全部岗位手册','mini'))
}
function liveView(){return active&&!!busyMsg&&page===7}
function liveAction(a){
 return busyMsg&&(a==='t7'||a==='m-follow'||liveView()&&/^bk-(show-|prev$|next$|open-|back$|clear$)/.test(a))
}
function draw(){
 const searching=liveView()&&document.activeElement?.id==='findBook';
 const caret=searching?$('findBook').selectionStart:0;
 window.Reel?.working?.(active);
 if(!document.getElementById('root'))return;
 const story=page>=5&&page<=9,settings=page===11;
 const tabs=story?[[5,'写作'],[9,'灵感'],[6,'审稿'],[7,'榜单'],[8,'存档']]:[[0,'项目'],[1,'制作'],[2,'镜头'],[10,'视频'],[3,'岗位']];
 $('edition').innerHTML=mbtn('settings',(mode==='gpt'?'GPT 手动':'DeepSeek')+' · 设置','link');
 $('divisions').innerHTML=btn('t5','故事创作',story?'selected':'')+btn('t0','动画制作',!story&&!settings?'selected':'');
 $('tabs').innerHTML=settings?'':tabs.map(([i,t])=>btn('t'+i,t,i===page?'on':'')).join('');
 $('tabs').hidden=settings;
 let main='';
 if(settings)main=settingsPage();
 else if(story&&!booksReady)main=block('打开作品库',bookProblem?warning(bookProblem):'<p>正在读取本机作品和审稿记录…</p>');
 else if(story)main=manual4?hand4():manual?manualPane():page===5?home4()+'<section class="card">'+(writer==='idea'?compose4():baseInput())+'</section>'+(slate.items.length?'<section class="card">'+storyList()+'</section>':''):page===9?source4():page===6?reviewRoom():page===7?shelfView():vault()+gitPane()+advice();
 else if(page===10)main=videoPage();
 else if(page===3)main=block('创作与制作 · 30 岗',teams.map(x=>details(x[0]+'　'+x[1],'<p>'+E(x[2])+'</p>')).join('')+KIT.roles.map(r=>details(r.role,pre(r.body))).join('')+btn('rolesfile','导出全部岗位手册','mini')+btn('t4','改编指南','mini'));
 else main=[home,work,board,null,docs][page]();
 if(booksReady&&story&&!manual&&!manual4&&!active&&(page===5||page===6))main+=help4();
 $('root').innerHTML=pauseView4()+statusBox()+'<div class="'+(story?'stories':'animation')+'">'+main+'</div>';
 for(const id of ['pick','story-pick','restore-books'])if($(id))$(id).disabled=active||loadingSlate;
 if(active||loadingSlate||!booksReady&&story)document.querySelectorAll('button:not([data-a="stop"]),textarea,select,input').forEach(el=>{
  if(active&&(liveAction(el.dataset.a||'')||liveView()&&el.id==='findBook'))return;
  el.disabled=true
 });
 if(searching&&$('findBook')){$('findBook').focus({preventScroll:true});$('findBook').setSelectionRange(caret,caret)}
}
async function handleMobile(a){
 let [,cmd,arg]=a.split('-'),b=studio();storyStatus=storyDanger='';
 if(cmd==='inspect'||cmd==='unlock')return manageStuck(cmd,Number(arg));
 if(cmd==='omit'||cmd==='pin')return decide(cmd,Number(arg));
 if(cmd==='resume'){const flag=pref('run32',null);assert(flag?.code===slate.code&&flag.rev===slate.rev,'稿箱有变，请重新选择任务');return runChain(flag.kind,flag)}
 if(cmd==='cancelrun'){remember('run32',null);draw();return}
 if(cmd==='settings'){if(page!==11)lastMode=page;jump(11);return}
 if(cmd==='return'){jump(lastMode);return}
 if(cmd==='video'){jump(10);return}
 if(cmd==='key'||cmd==='remove'){
  if(cmd==='remove'&&!confirm('清除本机中这一项密钥？'))return;
  const result=await nativeCall(cmd,{provider:arg});token=hasKey('deep')?'native-key-present':'';draw();tip(result.message);return
 }
 if(cmd==='test'){tip('正在连接…');const result=await nativeCall('test',{provider:arg});tip(result.message);return}
 if(cmd==='sources'){jump(9);return}
 if(cmd==='write'){jump(5);return}
 if(cmd==='open'){let url=safeLink(allSources()[Number(arg)]?.url);if(url)await nativeCall('open',{url});return}
 if(cmd==='feed'){
  if(hold)return;hold=true;
  try{tip('正在读取高点赞率榜…');const res=await nativeCall('feed');research=readFeed(res.html);remember('trend',research);storyStatus='已获取 '+research.length+' 条榜单线索。请选择适合的素材。';if(page===9)draw()}
  finally{hold=false}return
 }
 if(cmd==='addsource'){
  let t=(sourceDraft+' '+extraDraft).trim(),u=t.match(/https:\/\/(?:v\.|www\.|m\.)?douyin\.com\/[A-Za-z0-9/_-]+/)?.[0]||'';
  const note=tidy(t.replace(/https?:\/\/\S+/g,'').trim(),2350);
  assert(note.replace(/[\d\s\p{P}]/gu,'').length>=8,'请记录你看到的动作或共鸣点，不能只粘贴链接');
  let d={id:'U'+nonce(),url:safeLink(u),title:note.slice(0,22),metric:'自己摘录 · 未核点赞',note,heart:''};
  samples=[d,...samples].slice(0,24);remember('picks',samples);sourceDraft=extraDraft='';
  if(!b.insights.length&&b.sources.length<10){b.sources.push(d);b.autoFeed=false;resetPlan();storyStatus='已选入灵感库'}else storyStatus='已保存到素材库。';draw();return
 }
 if(cmd==='choose'){
  const t=allSources()[Number(arg)];assert(t,'素材已更新');
  let hit=b.sources.some(x=>x.id===t.id);assert(hit||b.sources.length<10,'最多十条，请先取消一条');
  if(b.insights.length&&!confirm('切换素材会撤下共情研究与未用策划，是否继续？'))return;
  b.autoFeed=false;b.sources=hit?b.sources.filter(x=>x.id!==t.id):[...b.sources,t];resetPlan();draw();return
 }
 if(cmd==='replan'){
  if(!confirm('清空未使用的提案？保留已写作品和素材初筛，下一次启动再做新提案。'))return;
  clearProposals();draw();return
 }
 if(cmd==='one'||cmd==='ten'){b.limit=cmd==='one'?1:10;b.exact=cmd==='ten';slate.rev++;saveSlate();refreshChoices();return}
 if(cmd==='analyze'&&mode==='gpt')return handover({key:'R14',label:'共情分析',prompt:sense(b)});
 if(cmd==='manualwrite'){const t=nextDraft();assert(t,gateReason(b)||'已完成筛选');return handover(t)}
 if(cmd==='recopy')return copy(manual.prompt);
 if(cmd==='correct'){
  assert(errored?.rev===slate.rev&&errored.code===slate.code,'内容已变更，请重新执行本岗');
  manual={...errored.step,rev:slate.rev,round:slate.code};paper=errored.raw;errored=null;draw();return
 }
 if(cmd==='quit'){manual=null;paper='';draw();return}
 if(cmd==='apply'){
  assert(manual?.round===slate.code&&manual.rev===slate.rev,'稿件有变化，重新复制本岗任务');
  const mid=stepId(manual);await lockBooks(()=>adopt(manual,readPacket(paper).x,'GPT 手动回件'));const g=readGuard();delete g.blocked[mid];saveGuard(g);storyStatus='已通过格式核对 · '+manual.label;paper='';manual=null;saveSlate();draw();return
 }
 if(cmd==='auditlog'){reviewFile();return}
 if(cmd==='audit'&&mode==='gpt'){
  let q=slate.items[selectionIndex],st=pendingAction(slate,b,q,b.auto);assert(st,'请先手动修改');return handover({...st,tag:q.tag})
 }
 if(['first','full','fill','draft','plan','analyze','audit','auditall'].includes(cmd))return runChain(cmd)
}
async function action(a){
 if((active||loadingSlate)&&a!=='stop'&&!liveAction(a))return;
 if(a.startsWith('z-')){try{await event4(a)}catch(e){storyError(e)}return}
 if(manual4&&a!=='stop'){if(paper&&!confirm('暂停当前交接？未采用的回件会清空。'))return;manual4=null;paper=''}
 if(job4()&&!active&&(/^(sl-(keep|cleargrade|batch|files|load|example)|bk-(drop|restore|pull))/.test(a))){tip('有任务暂停，请先继续或结束它');return}
 if(active&&a==='m-follow'){jump(slate.items.length?6:5);return}
 if(a.startsWith('bk-')){try{await bookAction(a)}catch(e){storyError(e)}return}
 if(a.startsWith('m-'))return handleMobile(a);
 if(a.startsWith('v-'))return videoAction(a);
 if(/^t\d+$/.test(a)){
  if(manual&&paper&&!confirm('未交回的文本会被清空，继续？'))return;
  manual=null;paper='';storyDanger=storyStatus='';if(a==='t7')return jumpShelf('all');jump(Number(a.slice(1)));return
 }
 return baseAction(a)
}
document.addEventListener('input',e=>{
 let {id,value}=e.target;
 if(id==='hand')paper=value;
 if(id==='src-text')sourceDraft=value;if(id==='src-note')extraDraft=value;
 if(id==='arkname'){vcfg.model=value.trim();saveVideo()}
 if(id.startsWith('vid-'))videoInput(id.slice(4),value)
});
document.addEventListener('change',e=>{
 let {id,value,checked}=e.target;
 if(id==='reviewChoice'){selectionIndex=Number(value);draw()}
 if(id==='workMode'){mode=value;remember('mode',mode);draw()}
 if(id==='dsModel'){model=value;remember('model',model);draw()}
 if(id==='autofeed'){studio().autoFeed=checked;saveSlate()}
 if(id==='exactCount'){studio().exact=value==='yes';slate.rev++;saveSlate();refreshChoices()}
 if(id==='sl-brief'&&$('ideaChange')&&!$('ideaChange').hidden)refreshChoices();
 if(id==='gateLimit'||id==='gateLine'){studio()[id==='gateLimit'?'limit':'line']=Number(value);slate.rev++;saveSlate();refreshChoices()}
 if(id==='autoHelp'){studio().autoHelp=checked;saveSlate();draw()}
 if(id==='autofix'){if(job4()){draw();return}studio().auto=checked;saveSlate();draw()}
 if(id==='vid-frames')frameFiles(e.target.files).catch(err=>tip(err.message,true));
 if(id==='vid-shot')fromShot(value);
 if(id==='vid-kind'){frames=[];videoInput('kind',value);draw()}
});
window.handleBack=()=>{
 if(liveView()){if(!shelfBack())jump(slate.items.length?6:5);return true}
 if(active){tip('正在接力，需要时可点停止');return true}
 if(manual4){manual4=null;paper='';draw();return true}
 if(manual){manual=null;paper='';draw();return true}
 if(loadingSlate)return true;
 if(shelfBack())return true;
 if(page===5)return false;
 jump(page===11?lastMode:page===0?5:page<5||page===10?0:5);return true
};
window.incomingShare=s=>{if(!s||secretPattern.test(s))return;note4=s.slice(0,1200);if(!active&&!manual4&&!manual)jump(9);else tip('分享已收到，请稍后打开灵感库')};
