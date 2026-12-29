'use strict';
// Pure project state shared by both front ends. Only accept() changes the active revision.
const json=x=>JSON.stringify(x,null,2), clone=x=>JSON.parse(JSON.stringify(x));
function assert(v,msg){if(!v)throw new Error(msg)}
const textOk=s=>typeof s==='string' && s.trim() && !/待补|待填写|TODO|同上|待生成|占位符/.test(s);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=o=>o!=null && typeof o==='object' && !Array.isArray(o);
const n2=n=>String(n).padStart(2,'0'), sid=i=>'S'+String(i).padStart(3,'0');
const time=(value,full=false)=>{
 const m=Math.round(value*1000);
 return (full?'00:':'')+n2(Math.floor(m/60000))+':'+n2(Math.floor(m/1000)%60)+(full?','+String(m%1000).padStart(3,'0'):'')
}
function fields(o,names,at){
 assert(obj(o),at+' 要用 JSON 对象');
 for(const k of names.split(' '))assert(has(o,k)&&textOk(o[k]),at+' 缺少文字字段 '+k)
}
function dictionary(d,k){
 assert(obj(d)&&Object.keys(d).length>0,k+' 不能为空');
 for(const [x,v] of Object.entries(d))assert(textOk(x)&&!/[|\r\n]/.test(x)&&x.trim()===x&&textOk(v),k+' 检查 '+x)
}
function fromText(raw){
 const v=raw.trim().replace(/^\x60{3}(json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
 try{return JSON.parse(v)}catch(e){throw Error('请只粘贴完整 JSON，勿带开场白。'+e.message)}
}
const rolesInOrder=['R00','R01','R02','R03','R04','R05','R07'];
const mediaIds=['R08','R09','R10','R11'];
function stages(p){
 const acts=p.data.R03?.scenes||[];
 return rolesInOrder.concat(acts.map((_,i)=>'R06-'+n2(i+1)),['R06-L'],mediaIds,['R12'])
}
const rid=id=>id.slice(0,3);
const current=p=>stages(p).find(k=>!has(p.data,k))||'END';
const human=id=>mediaIds.includes(id);
const role=id=>KIT.roles[Number(id.slice(1,3))];
const label=id=>id==='END'?'发行方案已备':role(id).role.replace('-',' · ')+(id==='R06-L'?' · 回收线索':id.startsWith('R06-')?' · 第'+Number(id.slice(4))+'场':'');
function create(meta){
 fields(meta,'title source aspect note','立项');
 assert(meta.source.length<=80000,'请把原文控制在八万字符内，超长篇先选定改编章节，不会自动截断');
 assert(['16:9','9:16'].includes(meta.aspect),'画幅无效');
 return {schema:'reel-v1',title:meta.title.trim(),source:meta.source.trim(),note:meta.note.trim(),aspect:meta.aspect,code:meta.code||'film'+Date.now(),rev:0,data:{},log:[],draft:'',change:''}
}
function scenes(p){return p.data.R03?.scenes||[]}
function makeRows(p){
 let t=0,rows=[];
 const d=p.data;
 scenes(p).forEach((s,i)=>{
   const a=d['R06-'+n2(i+1)];
   if(!a)return;
   for(const [seconds,frame,action,move,assets,speaker,line,sound] of a.shots){
     const id=sid(rows.length+1),duration=Number(seconds),place=d['R06-L']?.overrides?.[id]||s.place;
     const voiced=!['手语','字卡',''].includes(speaker);
     const chars=(line.match(/[\p{L}\p{N}_]/gu)||[]).length;
     const tin=t+Math.min(.32,duration*.07),tout=Math.min(t+duration-.1,tin+Math.max(1.35,chars/(voiced?3.6:4.5)+.52));
     rows.push({id,scene:i+1,start:t,end:t+duration,duration,frame,action,move,assets,speaker,line,sound,place,voiced,in:tin,out:tout});
     t+=duration;
   }
 });
 return rows
}
function shots(p){
 const rows=makeRows(p),d=p.data,cut=d['R06-L']||{},a=d.R05;
 return rows.map((r,i)=>{
   const s=scenes(p)[r.scene-1],reuse=cut.derive?.[r.id];
   const state=s.place===r.place?s.state:'插入镜按指定时空，衣着以本镜为准。';
   const still=[p.aspect,a.look,a.places[r.place],state,[...r.assets].map(k=>k+'='+a.assets[k]).join(' / '),r.frame,r.action,'画在动作将起时，给字幕留安全区，不生成图字。'].join(' ');
   const motion=reuse?'同源剪辑 '+reuse.join('，'):r.duration+'秒，'+r.action+'。摄影 '+r.move+'。保持身份、材质、左右手、接触点，先转移重心再发力，收势有余量，禁生成文字和音乐。'+(r.voiced&&!['旁白','画外','回忆'].includes(r.speaker)?'口型 '+r.line:'');
   return {...r,still,motion,reuse,pilot:cut.proofs?.includes(r.id),prev:rows[i-1]?.action||'入画',next:rows[i+1]?.action||'片尾留声'}
 })
}
function check(p,id,v){
 const d=p.data;
 assert(obj(v),'回件须为 JSON 对象');
 if(id==='R00') fields(v,'brief limits','立项');
 if(id==='R01') fields(v,'method avoid','参考片');
 if(id==='R02') fields(v,'spine keep cut cost change','改编');
 if(id==='R03'){
   fields(v,'title promise ending audience','剧本');
   assert(Array.isArray(v.hooks)&&v.hooks.length===3&&new Set(v.hooks.map(h=>h.image)).size===3&&[0,1,2].includes(v.choice),'须有3个不同开头，choice 为 0、1 或 2');
   v.hooks.forEach(h=>fields(h,'image line risk reason','开头'));
   assert(Array.isArray(v.scenes)&&v.scenes.length>=6&&v.scenes.length<=18,'请排 6 至 18 场');
   let total=0;
   v.scenes.forEach((s,i)=>{
     fields(s,'name place question turn state script','第'+(i+1)+'场');
     assert(Number.isInteger(s.seconds)&&s.seconds>=10&&s.seconds<=120,'场时长为 10 至 120 整秒');
     total+=s.seconds;
   });
   assert(new Set(v.scenes.map(s=>s.turn)).size===v.scenes.length,'重复的场次转折，请合并或改写');
   assert(total>=540&&total<=660,'全片 '+total+' 秒，目标600，允许540至660秒')
 }
 if(id==='R04'){
   fields(v,'verdict evidence repair','审读');
   assert(['PASS','REVISE'].includes(v.verdict),'verdict 只能为 PASS 或 REVISE')
 }
 if(id==='R05'){
   fields(v,'look','美术'); dictionary(v.assets,'资产'); dictionary(v.places,'空间');
   for(const key of Object.keys(v.assets))assert(/^[\u3400-\u9fffA-Za-z0-9]$/.test(key),'资产 ID 须为单个汉字、英文字母或数字，错误项 '+key);
   for(const s of scenes(p))assert(has(v.places,s.place),'地点表缺少 '+s.place)
 }
 if(id==='R07'){dictionary(v.voices,'声线');fields(v,'mix','声音')}
 if(id.startsWith('R06-')&&id!=='R06-L'){
   const idx=Number(id.slice(4))-1,s=scenes(p)[idx],history=makeRows(p),memo=new Set(history.map(r=>r.action));
   assert(Array.isArray(v.shots)&&v.shots.length,'缺 shots 数组');
   assert(history.length+v.shots.length<=999,'镜号超过999');
   let total=0;
   v.shots.forEach((a,i)=>{
     const pos='场内第'+(i+1)+'镜 ';
     assert(Array.isArray(a)&&a.length===8&&a.slice(1).every(x=>typeof x==='string'&&!/[|\r\n]/.test(x)&&x===x.trim()),pos+'需要秒数和七项单行文字，无竖线和首尾空格');
     const [n,f,act,m,keys,who,line,fx]=a;
     assert(Number.isInteger(n)&&n>=1&&n<=15,pos+'需要1至15整秒');
     assert([f,act,m,fx].every(textOk)&&!memo.has(act),pos+'核对景别、动作、运镜、声音，动作不可整句重复');
     memo.add(act);
     assert(new Set(keys).size===keys.length&&[...keys].every(k=>has(d.R05.assets,k)),pos+'资产重复或未登记 '+keys);
     assert(!!who===!!line&&(!who||['手语','字卡'].includes(who)||has(d.R07.voices,who)),pos+'台词或说话人未登记 '+who);
     assert([...line].length<=28&&(line.match(/[\p{L}\p{N}_]/gu)||[]).length<=n*(['手语','字卡'].includes(who)?7:5.1),pos+'台词过密，精简或拆镜');
     total+=n;
   });
   assert(total===s.seconds,'本场共 '+total+' 秒，应为 '+s.seconds+' 秒，需调整 '+(s.seconds-total)+' 秒')
 }
 if(id==='R06-L'){
   const rows=makeRows(p),ids=new Set(rows.map(r=>r.id));
   assert(Array.isArray(v.links)&&v.links.length>=2,'至少两组可定位的伏笔');
   v.links.forEach(l=>{fields(l,'setup payoff answer','伏笔');assert(ids.has(l.setup)&&ids.has(l.payoff)&&l.payoff>l.setup,'伏笔应先设后收 '+l.setup+'→'+l.payoff)});
   assert(Array.isArray(v.proofs)&&v.proofs.every(j=>ids.has(j))&&new Set(v.proofs).size===v.proofs.length&&rows.some(r=>r.start>rows.at(-1).end*.6&&v.proofs.includes(r.id)),'高难试镜须包含后40%中的一镜，镜号有效且无重复');
   for(const r of rows)if(r.start<Math.min(25,scenes(p)[0].seconds))assert(v.proofs.includes(r.id),'试镜须覆盖开头，缺 '+r.id);
   assert(obj(v.derive)&&obj(v.overrides),'derive 和 overrides 须为对象，允许 {}');
   for(const [k,x] of Object.entries(v.derive))assert(ids.has(k)&&Array.isArray(x)&&x.length===2&&textOk(x[1])&&ids.has(x[0])&&x[0]<k&&!has(v.derive,x[0]),'复用源应为先前原生镜头 '+k);
   for(const [k,x] of Object.entries(v.overrides))assert(ids.has(k)&&typeof x==='string'&&has(d.R05.places,x),'检查插入地点 '+k)
 }
 if(human(id)){
   fields(v,'version evidence reviewer','实物签收');
   assert(v.evidence.trim().length>=12&&!/未完成|待审|未看|示例|待素材/.test(v.evidence)&&v.status==='PASS','请先完成实物复核，写入时间码及证据，禁止未看片签收')
 }
 if(id==='R12'){
   fields(v,'cover caption experiment','发行');
   assert(Array.isArray(v.titles)&&v.titles.every(textOk)&&new Set(v.titles).size>=2,'至少两个不同标题')
 }
}
function rollback(p,id,reason){
 const list=stages(p);
 assert(list.includes(id)&&has(p.data,id),'只能退回已完成的岗位');
 const old=json(p.data[id]);
 for(const k of list.slice(list.indexOf(id)))delete p.data[k];
 p.draft=old;p.change=reason;p.log.push({rev:++p.rev,task:id,action:'返工',note:reason});
}
function accept(p,id,v,by='人工'){
 assert(id===current(p)&&id!=='END','旧任务已失效，请刷新');
 check(p,id,v);
 if(id==='R04'&&v.verdict==='REVISE'){
   rollback(p,'R03','R04 退件。'+v.evidence+'\n'+v.repair);
   return false
 }
 p.data[id]=clone(v);p.draft='';p.change='';
 p.log.push({rev:++p.rev,task:id,action:'采用',by});return true
}
function restore(raw){
 const p=create(raw);
 assert(raw.schema==='reel-v1'&&/^[A-Za-z][\w-]{0,47}$/.test(p.code)&&obj(raw.data),'不支持的项目文件');
 while(current(p)!=='END'&&has(raw.data,current(p))){
   const id=current(p);
   assert(accept(p,id,raw.data[id]),'退件不能作为已通过记录导入')
 }
 assert(Object.keys(p.data).length===Object.keys(raw.data).length,'交接次序断开，检查前序成果');
 if(Number.isSafeInteger(raw.rev)&&raw.rev>=p.rev&&Array.isArray(raw.log)){p.rev=raw.rev;p.log=raw.log}
 for(const k of ['draft','change'])if(typeof raw[k]==='string')p[k]=raw[k];
 return p
}
function production(p){
 const d=p.data;
 assert(d['R06-L'],'请先完成分镜与线索表');
 const plan={...d.R03,aspect:p.aspect,look:d.R05.look,assets:d.R05.assets,places:d.R05.places,voices:d.R07.voices,...Object.fromEntries(['links','proofs','derive','overrides'].map(k=>[k,d['R06-L'][k]])),package:d.R12||{titles:[d.R03.title,'工作题 · '+d.R03.promise],caption:d.R03.promise,cover:d.R03.hooks[d.R03.choice].image,experiment:'预案，等待实测再由 R12 制订发行方案'}};
 const boards=scenes(p).map((s,i)=>'# '+n2(i+1)+' '+s.name.replace(/[\r\n]/g,' ')+'\n'+d['R06-'+n2(i+1)].shots.map(a=>a.join('|')).join('\n')).join('\n');
 return {source:p.source,plan,boards}
}
function csv(rows){
 return '\ufeff'+rows.map(row=>row.map(x=>'"'+String(x??'').replace(/^(\s*[=+\-@])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
}
function srt(rows){
 const split=v=>{
   const c=[...v];if(c.length<=14)return v;
   let best=Infinity,at=14;
   for(let k=c.length-14;k<=14;k++){
     const rank=Math.abs(c.length/2-k)-5*Number('，。？！、：'.includes(c[k-1]))+10*Number('，。？！、：'.includes(c[k]));
     if(rank<best){best=rank;at=k}
   }return c.slice(0,at).join('')+'\n'+c.slice(at).join('')
 };
 return rows.filter(r=>r.line).map((r,i)=>(i+1)+'\n'+time(r.in,true)+' --> '+time(r.out,true)+'\n'+split(r.line)+'\n').join('\n')+'\n'
}
function snapshot(p){return {...p,production:p.data['R06-L']?production(p):null}}
