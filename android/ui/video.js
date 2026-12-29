'use strict';
const blankTake={model:'doubao-seedance-2-6-261215',kind:'text',text:'',shot:'',film:'',title:'自由试镜',ratio:'9:16',duration:5,pixels:'720p',audio:'off'};
let vcfg={...blankTake,...pref('take',{})},frames=[],jobs=pref('jobs',[]),lockedVideo=false,refreshing=false,videoNote='',watchTimer=null;
const taskState={queued:'排队中',running:'生成中',succeeded:'已完成',failed:'任务失败',cancelled:'已取消',expired:'已过期',submitted:'已提交',uncertain:'提交结果待核实'};
function saveVideo(){remember('jobs',jobs);remember('take',vcfg)}
function videoInput(key,value){if(key in blankTake){vcfg[key]=value;saveVideo()}}
function makeContent(cfg,media=[]){
 const model=cfg.model.trim();assert(/^(doubao-seedance-|ep-)[a-zA-Z0-9._-]{2,85}$/.test(model),'请填写火山方舟 Seedance 模型或 ep- 接入点 ID');
 const text=tidy(cfg.text,4000,'镜头指令');
 const count=Number(cfg.duration),limit=/^doubao-seedance-2-[56]-/.test(model)?30:15;
 assert(Number.isInteger(count)&&count>=4&&count<=limit,'请设置 4 至 '+limit+' 秒。较长镜头可拆分。');
 const caps={text:[0,0],first:[1,1],pair:[2,2],ref:[1,4]}[cfg.kind];assert(caps&&media.length>=caps[0]&&media.length<=caps[1],'请核对图片数量或切换生成模式');
 assert(['16:9','9:16','1:1','4:3','3:4'].includes(cfg.ratio)&&['480p','720p','1080p'].includes(cfg.pixels),'请核对画幅和分辨率');
 const content=[{type:'text',text}];
 media.forEach((img,i)=>{
  assert(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+\/=]+$/.test(img),'参考图格式不符');
  content.push({type:'image_url',image_url:{url:img},role:cfg.kind==='ref'?'reference_image':i===0?'first_frame':'last_frame'})
 });
 return {model,content,duration:count,resolution:cfg.pixels,ratio:['first','pair'].includes(cfg.kind)?'adaptive':cfg.ratio,generate_audio:cfg.audio==='on',watermark:true}
}
function frameFiles(list){
 return (async()=>{
 const files=Array.from(list);if(!files.length)return;
 assert(files.length<=(vcfg.kind==='ref'?4:vcfg.kind==='pair'?2:1),'选择的参考图太多');
 assert(files.reduce((a,f)=>a+f.size,0)<=9*1024*1024,'原图合计请控制在 9 MB 以内');
 const result=[];
 for(let f of files){
  assert(/^image\/(jpeg|png|webp)$/.test(f.type),'仅支持 JPG、PNG 或 WebP');
  const data=await new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result);rd.onerror=()=>no(Error('读取图片失败'));rd.readAsDataURL(f)});
  const img=new Image();img.src=data;await img.decode();assert(img.width>=300&&img.height>=300,'图片短边请至少 300 像素');result.push(data)
 }
 frames=result;draw()
 })()
}
function pickShot(r){
 return {...vcfg,kind:'text',text:[r.still,r.motion.replace(/^[\d.]+秒/,(Math.max(4,Math.round(r.duration)))+'秒'),'声音设计：'+r.sound+'。无配乐，不烧录字幕。'].join('\n'),shot:r.id,film:p.code,title:p.title,ratio:p.aspect,duration:Math.max(4,Math.round(r.duration))}
}
function fromShot(id){
 if(!id){vcfg={...blankTake,model:vcfg.model};frames=[];saveVideo();draw();return}
 const r=shots(p).find(x=>x.id===id);assert(r,'找不到这条镜头');if(r.reuse){tip('该镜为同源剪辑，不重复生成');draw();return}
 vcfg=pickShot(r);frames=[];saveVideo();draw()
}
const vbtn=(k,t,c='',off=false)=>btn('v-'+k,t,c,off);
const liveVideo=j=>['queued','running','submitted'].includes(j.status);
const canWatch=()=>page===10&&hasKey('ark')&&!document.hidden;
function videoPage(){
 const list=p?.data.R03?shots(p).filter(t=>!t.reuse):[],ver=vcfg.kind,from=list.find(r=>p?.code===vcfg.film&&r.id===vcfg.shot);
 let h='<div class="card">'+headerline('火山方舟　/　Seedance','拍一条样镜')+'<p class="mut">先用单镜核对人物、运镜和时长。每次提交都要确认。结果链接有效期约 24 小时，请及时下载。</p>'+
 '<div class="row">'+mbtn('settings',hasKey('ark')?'模型设置':'配置火山密钥','mini')+vbtn('history','任务记录 · '+jobs.length,'mini')+'</div><p class="mut">'+E(vcfg.model)+'</p>'+
 (list.length?'<label>从当前分镜带入'+choose('vid-shot',[['','自由试镜'],...list.map(t=>[t.id,t.id+'　'+(t.pilot?'试镜 · ':'')+t.action.slice(0,16)])],from?.id||'')+'</label>':'<p>'+btn('t2','去镜头页','mini')+'　也可单独写指令试拍</p>')+
 (vcfg.shot?'<p class="jade">'+E(vcfg.title+' · '+vcfg.shot)+'　'+(from?from.duration+' 秒原镜':'已保留指令')+'</p>':'')+
 '<label>镜头指令<textarea id="vid-text" rows="5" maxlength="4000" placeholder="主体、动作、环境、光线、摄影和收尾状态">'+E(vcfg.text)+'</textarea></label>'+
 '<label>生成模式'+choose('vid-kind',[['text','文生视频'],['first','首帧生视频'],['pair','首帧与尾帧'],['ref','角色 / 场景参考图']],ver)+'</label>';
 if(ver!=='text')h+='<label>只选有权使用的原画 · '+({first:'1 张',pair:'2 张，按首尾顺序',ref:'1 至 4 张'}[ver])+'<input id="vid-frames" type="file" accept="image/jpeg,image/png,image/webp" '+(ver==='first'?'':'multiple')+'></label><p class="mut">合计 ≤ 9 MB。离开应用后可能需要重选。请勿上传未授权人脸。</p><div class="row">'+frames.map((img,i)=>'<div class="frame"><img alt="原画" src="'+img+'"><small>'+(ver==='ref'?'参考 '+(i+1):i?'尾帧':'首帧')+'</small></div>').join('')+(frames.length&&ver==='pair'?vbtn('swap','调换首尾','mini'):'')+'</div>';
 h+='<div class="pair"><label>时长（秒）<input type="number" id="vid-duration" min="4" max="30" value="'+E(vcfg.duration)+'"></label><label>画幅'+(['first','pair'].includes(ver)?'<input disabled value="跟随首帧">':choose('vid-ratio',['9:16','16:9','1:1','3:4','4:3'].map(x=>[x,x]),vcfg.ratio))+'</label><label>分辨率'+choose('vid-pixels',['480p','720p','1080p'].map(x=>[x,x]),vcfg.pixels)+'</label><label>同期声音'+choose('vid-audio',[['off','关闭'],['on','开启']],vcfg.audio)+'</label></div>'+
 '<p class="mut">以已开通模型的可用参数为准。短于 4 秒的镜头按 4 秒生成后剪短。首尾帧模式跟随首帧。</p><div class="row">'+vbtn('send',lockedVideo?'提交中…':'确认试拍一镜','primary',lockedVideo)+vbtn('preview','预览请求','mini')+'</div><div id="req-preview"></div></div>';
 h+='<section class="card" id="jobs">'+headerline('任务与下载','我的视频')+'<p class="mut">本页每 18 秒查询一个未完成任务，离开页面即暂停查询。已提交的任务仍在方舟执行。网络中断请先到控制台核对，避免重复计费。</p><div class="row">'+vbtn('sync','刷新进度','mini')+vbtn('track','按任务 ID 找回','mini')+vbtn('log','导出清单','mini')+'</div><div class="mut" id="monitor">'+E(videoNote)+'</div><div id="jobbox">'+jobList()+'</div></section>';
 return h
}
function jobList(){return jobs.map((j,i)=>'<div class="keyline"><div class="spread"><b>'+E(j.shot||'试镜')+'</b><span class="jade">'+E(taskState[j.status]||j.status)+'</span></div><div>'+E(j.title)+'</div><p class="mut">'+E(j.id||'请到方舟控制台核对')+'<br>'+E(j.date)+' · '+E(j.model)+'</p>'+(j.problem?warning(j.problem):'')+'<div class="row">'+(j.status==='succeeded'?vbtn('save'+i,'下载 MP4','accept'):j.id?vbtn('check'+i,'查询','mini'):'')+(j.id?vbtn('copy'+i,'复制 ID','mini'):'')+vbtn('clear'+i,'移除记录','link')+'</div></div>').join('')||'<p>尚未提交视频任务。</p>'}
function refreshView(){if($('jobbox')){$('jobbox').innerHTML=jobList();$('monitor').textContent=videoNote}}
async function checkJob(j){
 if(!j?.id||refreshing)return;
 refreshing=true;
 try{
  const reply=await nativeCall('poll',{id:j.id});
  assert(reply.id===j.id&&Object.hasOwn(taskState,reply.status),'任务返回格式无法识别');
  j.status=reply.status;j.problem=reply.problem||'';j.readAt=Date.now();videoNote='上次查询 '+new Date().toLocaleTimeString();saveVideo()
 }catch(e){videoNote=e.message;j.readAt=Date.now()}finally{refreshing=false;refreshView()}
}
async function submitVideo(){
 assert(!lockedVideo,'请等待任务创建结果');if(!hasKey('ark')){lastMode=10;jump(11);tip('请填写火山方舟密钥');return}
 const request=makeContent(vcfg,frames),hash=JSON.stringify([vcfg.film,vcfg.shot,vcfg.model,vcfg.duration,vcfg.text]);
 if(jobs.some(j=>j.hash===hash&&(liveVideo(j)||j.status==='uncertain'))){throw Error('这项任务尚在处理或结果未知。请先核对任务记录，勿重复计费。')}
 if(!confirm('提交 1 条付费视频任务？\n'+request.model+'\n'+request.duration+' 秒 · '+request.resolution+' · '+request.ratio+' · '+frames.length+' 张图\n将发送镜头指令和已选原画给火山方舟，按开通模型实际计费。'))return;
 lockedVideo=true;
 const job={hash,id:'',status:'uncertain',date:new Date().toLocaleString(),model:request.model,shot:vcfg.shot,title:vcfg.title,film:vcfg.film,seconds:request.duration};
 try{
  jobs.unshift(job);saveVideo();draw();
  const res=await nativeCall('create',request);
  assert(/^[-a-zA-Z0-9_]{5,140}$/.test(res.id),'未收到有效任务 ID，请先核对方舟任务列表');
  job.id=res.id;job.status='submitted';videoNote='已提交，正在查询。';saveVideo()
 }catch(e){
  if(/^HTTP 4/.test(e.message))job.status='failed';
  job.problem=e.message;saveVideo()
 }finally{lockedVideo=false;if(page===10){draw();$('jobs').scrollIntoView()}}
 if(job.id)await checkJob(job)
}
async function videoAction(a){
 const k=a.slice(2),i=Number(k.match(/\d+$/)?.[0]||0),j=jobs[i];
 if(k==='send')return submitVideo();
 if(k==='preview'){
  const r=makeContent(vcfg,frames);for(let obj of r.content)if(obj.image_url)obj.image_url.url='（仅提交时附带图片）';
  $('req-preview').innerHTML=pre(json(r),'json');return
 }
 if(k==='swap'){frames.reverse();draw();return}
 if(k==='history'){$('jobs').scrollIntoView();return}
 if(k==='track'){
  const id=prompt('粘贴方舟控制台中的视频任务 ID')?.trim();if(!id)return;
  assert(/^[-a-zA-Z0-9_]{5,140}$/.test(id),'任务编号格式不正确');if(!jobs.some(x=>x.id===id))jobs.unshift({id,status:'submitted',title:'手动找回',date:new Date().toLocaleString(),model:'方舟'});
  saveVideo();refreshView();return checkJob(jobs.find(x=>x.id===id))
 }
 if(k==='sync'){let queue=jobs.filter(liveVideo);if(!queue.length)tip('没有排队中的任务');for(let t of queue.slice(0,10))await checkJob(t);return}
 if(k==='log')return download('镜头任务清单.json',json(jobs.map(({hash,...o})=>o)),'application/json');
 if(k.startsWith('from')){const id=k.slice(4);jump(10);fromShot(id);return}
 if(k.startsWith('copy'))return copy(j.id);
 if(k.startsWith('check'))return checkJob(j);
 if(k.startsWith('save')){tip('正在准备下载，请选择保存位置');let r=await nativeCall('videoSave',{id:j.id,name:(j.shot||'试镜')+'-'+j.id+'.mp4'});tip(r.message);return}
 if(k.startsWith('clear')&&!lockedVideo&&confirm('只删除本机记录，不取消方舟任务。确定移除？')){jobs.splice(i,1);saveVideo();refreshView()}
}
function checkPending(){
 if(!canWatch()||lockedVideo||refreshing)return;
 const q=jobs.filter(liveVideo).sort((x,y)=>(x.readAt||0)-(y.readAt||0))[0];
 if(q&&Date.now()-(q.readAt||0)>15000)checkJob(q)
}
