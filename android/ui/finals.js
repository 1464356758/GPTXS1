'use strict';
const panels4=[
 ['R25','第一次观看','按最容易一直看到最后的顺序选。第一镜有没有事发生？最先想划走是什么时候？观众后来等的东西有没有兑现？'],
 ['R26','情感与分享','按看完最想转给一个具体的人的顺序选。检验代价与选择。去掉煽情对白、重病、去世等标签后还剩什么？'],
 ['R27','动画制片','按适合拍成十分钟原创动画的顺序选。静音是否成立、场面调度、可见的两次转折和不可替代的末镜。压低重复性高和因果含混的稿。']
];
function race4(){
 const pool=realStories().filter(finished4),scores=pool.filter(scored4).sort((x,y)=>cmpScore(x,y)||newest(x,y));
 const eligible=scores.filter(q=>decision4(q).eligible);
 const ten=eligible.slice(0,10);
 return {pool,scores,eligible,ten,ready:pool.length>=100&&ten.length===10,key:ten.map(q=>q.tag).join('.')}
}
function standings4(f){
 const points=Object.fromEntries(f.tags.map(k=>[k,{tag:k,points:0,vetos:0,votes:[],first:0}]));
 for(const vote of f.votes)vote.forEach((row,i)=>{
  const v=points[row.tag];v.points+=10-i;v.votes.push(row);if(row.veto)v.vetos++;if(!i)v.first++
 });
 return Object.values(points).sort((a,b)=>a.vetos-b.vetos||b.points-a.points||b.first-a.first||a.tag.localeCompare(b.tag))
}
function currentFinal4(r=race4()){const f=desk4.shortlist;return r.ready&&f?.key===r.key?f:null}
function initFinal4(){
 const r=race4();assert(r.ready,'需完成 100 篇且有 10 篇满足选拍条件');
 if(currentFinal4(r))return;
 const tags=r.ten.map(q=>q.tag);
 for(let i=tags.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tags[i],tags[j]]=[tags[j],tags[i]]}
 desk4.shortlist={key:r.key,tags,votes:[],id:nonce()};keep4()
}
function candidate4(tag){return slate.items.find(q=>q.tag===tag)}
function finalTask4(){
 const f=currentFinal4();if(!f||f.result)return null;
 const n=f.votes.length,isLast=n===3;
 const [key,name,job]=panels4[n]||['R28','终审选片','只选一篇经得起小样验证的原创短片。允许全部暂缓。比较最强对手，哪段行动是只有赢家才能拍出来的？'];
 const tags=isLast?standings4(f).filter(v=>!v.vetos).slice(0,3).map(x=>x.tag):
 Array.from({length:10},(_,i)=>f.tags[[(i+3)%10,(19-i)%10,(i*3+4)%10][n]]);
 if(!tags.length)return null;
 const rows=tags.map((tag,i)=>{const q=candidate4(tag);return {code:'P'+(i+1),text:anonymized(q).text,证据:evidenceMap(q)}});
 const instructions=isLast?
 '依次说明每篇的独有动作及另一篇赢过它的理由，给每篇一个真实证据编号。若都无法成片，winner填NONE，trial填空数组。选定时为赢家写连续三个能实拍的开场试镜。只返回 {"winner":"P1","compare":[{"code":"P1","evidence":"M1","why":"具体对比"}],"why":"决定性优势或全退理由","risk":"拍前必须验证的最大风险","trial":["第一镜","第二镜","第三镜"]}。':
 '只看全文，不补剧情。不采用输入顺序当排名。十篇从最值得拍到最弱依次交齐，每篇一个支持选择的证据编号、一个独有优点与一个弃看风险。存在关键漏洞、无可视结局或无法撑起十分钟时 veto=true 并写明原因。只给 {"order":[{"code":"P1","evidence":"M1","why":"具体优势","risk":"具体风险","veto":false}]}。';
 const prompt=key+' '+name+'。'+forbid4+job+instructions+'\n'+JSON.stringify(rows);
 assert(prompt.length<=147000,'入围稿总长超过单次全文评审容量，未发送也未截断。请先精修长稿。');
 return task4(key,f.id,name+' · '+rows.length+' 篇全文',prompt,{tags})
}
function readFinal4(t,x){
 const f=currentFinal4();assert(f&&t.id===finalTask4()?.id,'入围版本已变化，需重开决选');
 const last=t.key==='R28',items=last?x.compare:x.order;
 assert(Array.isArray(items)&&items.length===t.tags.length&&new Set(items.map(v=>v.code)).size===items.length,'必须逐篇给出不同稿号');
 const table=new Map(t.tags.map((tag,i)=>['P'+(i+1),tag]));
 const rows=items.map(v=>{
  const tag=table.get(v.code),q=candidate4(tag);assert(q&&/^[HMT]\d+$/.test(v.evidence),'决选稿号或证据无效');
  const quote=evidenceMap(q)[v.evidence];assert(quote,'决选证据与稿号不符');
  const out={tag,quote,why:tidy(v.why,620)};
  if(!last){assert(typeof v.veto==='boolean','需给出能否选拍的明确意见');out.veto=v.veto;out.risk=tidy(v.risk,620)}
  return out
 });
 if(!last){f.votes.push(rows);if(f.votes.length===3&&standings4(f).every(v=>v.vetos))f.result={winner:null,why:'十篇均被指出硬伤，先改稿。',risk:'复核各篇反对意见',trial:[],compare:[]};return}
 const win=table.get(x.winner)||null;
 assert(win||x.winner==='NONE','只能选择本次终审稿或全部暂缓');
 if(win)assert(Array.isArray(x.trial)&&x.trial.length===3,'请给出三个试镜');
 f.result={winner:win,why:tidy(x.why,900),risk:tidy(x.risk,620),trial:win?x.trial.map(y=>tidy(y,420)):[],compare:rows}
}
function finalText4(){
 const r=race4(),f=currentFinal4(r),out=['十分钟放映室 · 百篇选片','已评审 '+r.pool.length+' 篇 / 可参选 '+r.eligible.length+' 篇'];
 assert(f?.result,'尚未完成终审');
 const res=f.result;out.push('终审　'+(res.winner?candidate4(res.winner).title:'本次暂缓'),res.why,res.risk,...res.trial);
 for(const [i,q] of r.ten.entries()){
  const v=standings4(f).find(x=>x.tag===q.tag);
  out.push('初选第 '+(i+1)+' 名　《'+q.title+'》　'+scoreOf(q)+' 分　复选 '+v.points+'/30');
  v.votes.forEach((row,i)=>out.push(panels4[i][1]+(row.veto?' · 暂缓':'')+'　「'+row.quote+'」'+row.why+'　风险 '+row.risk));
  const c=res.compare.find(x=>x.tag===q.tag);if(c)out.push('终审　'+c.why)
 }
 return out.join('\n\n')
}
function raceBar4(){
 const r=race4();return '<section class="target4"><div class="spread"><b>百篇选片</b>'+zb('finals','看前十 ›','link')+'</div>'+
 '<div class="spread"><span><strong>'+r.pool.length+'</strong> / 100 篇完成审读</span><small>'+r.eligible.length+' 篇可参选</small></div>'+
 '<div class="meter4"><i style="width:'+Math.min(100,r.pool.length)+'%"></i></div></section>'
}
function finalView4(){
 const r=race4(),f=currentFinal4(r),res=f?.result,win=res?.winner&&candidate4(res.winner);
 const lines=f?standings4(f):[];
 return '<section class="card top4">'+headerline('100　→　10　→　1','百篇选片')+
 '<p>已审读 '+r.pool.length+' 篇，完成双评 '+r.scores.length+' 篇，符合选拍条件 '+r.eligible.length+' 篇。</p>'+
 '<p class="mut">累计独立作品，退修完仍不合格的记入已审读。旧版分数与教学稿不参选。七项综合至少 70 分，开头至少 2 档，且盲评无硬伤才有资格。名次随新稿更新。</p>'+
 (!r.ready?warning(r.pool.length<100?'还差 '+(100-r.pool.length)+' 篇完成审读。先看暂列前十。':'可选作品不足十篇。请先改稿或补写。')+'<div class="row">'+btn('t5','回写作','primary')+btn('t6','看审读','mini')+'</div>':
 !res?'<p>三位评委分别按观看意愿、情感、可拍性独立通读十篇。顺序打乱，隐藏篇名和旧分。每票从 10 到 1 分，有硬伤异议的先搁置。最高三篇重新读全文，可全部暂缓。</p>'+zb('jury',mode==='gpt'?'复制下一份决选任务':(f?.votes.length?'继续决选':'开始十强决选'),'primary'):'')+
 (f?'<p class="jade">独立复选 '+f.votes.length+'/3　·　终审'+(res?'已完成':'待完成')+'</p>':'')+'</section>'+
 (res?'<section class="card winner4">'+headerline('终审意见',win?'首选《'+win.title+'》':'本次暂缓')+'<p>'+E(res.why)+'</p><p class="mut">风险　'+E(res.risk)+'</p>'+
 (win?details('开场三个试镜',res.trial.map((v,i)=>'<p>0'+(i+1)+'　'+E(v)+'</p>').join(''),true)+bk('open-'+win.id,'阅读全文并确认选拍','primary'):'')+
 '<div class="row">'+zb('report','导出决选意见','mini')+'</div></section>':'')+
 '<h3>'+(r.ready?'初选前十':'暂列前十')+'</h3>'+r.ten.map((q,i)=>{
  const row=lines.find(v=>v.tag===q.tag),c=res?.compare.find(z=>z.tag===q.tag);
  const summary=row?.votes.length?details('复选 '+row.points+' / 30　'+(row.vetos?'有异议':'看理由'),row.votes.map((v,i)=>'<h3>'+panels4[i][1]+(v.veto?' · 暂缓':'')+'</h3><p>「'+E(v.quote)+'」</p><p>'+E(v.why)+'</p><p class="mut">'+E(v.risk)+'</p>').join('')+(c?'<p>终审　'+E(c.why)+'</p>':'')):'';
  return '<article class="book32"><div class="spread"><b class="accent">'+(i+1)+'　'+E(q.title)+'</b><strong>'+scoreOf(q)+' 分</strong></div>'+summary+bk('open-'+q.id,'看这篇 ›','link')+'</article>'
 }).join('')
}
