'use strict';
function lab4(q,seed=null){return {version:4,tag:q.tag,seed,levels:{},previous:null}}
const current4=q=>q.lab?.tag===q.tag&&q.lab?.version===4;
const scored4=q=>current4(q)&&!!q.score&&!!q.lab.a&&!!q.lab.b;
const retired4=q=>current4(q)&&!q.score&&!missing(q,studio())&&issues(q,studio()).length>0&&(stateFor(q,studio()).attempt||!studio().auto);
const finished4=q=>scored4(q)||!!retired4(q);
const caps4=[15,15,15,15,20,10,10];
function surface4(q){
 const out=[],s=q.body;
 if(/(?:用|以)[\u3400-\u9fff]{1,8}式的?(?:大白话|口吻|语气|风格|台词)|(?:作为|这是)(?:故事的|本篇的)?(?:伏笔|冲突点|泪点|反转点)|(?:镜头切换|特写镜头|情节设计|剧情需要|以下是我创作)/.test(s))out.push('正文出现写作说明或替角色概括口吻的标签');
 const stops=s.match(/(?:停了[一二三两几\d]+秒|停了停|愣了一下|没(?:有)?(?:吭声|接话|说话)|沉默了[一二三两几\d]+秒)/g)||[];
 if(stops.length>=6)out.push('多次用停顿代替情节变化，检查中段是否原地打转');
 if(countText(s)<950)out.push('正文很短，十分钟容量有待验证');
 return out
}
const coldText4=q=>anonymized(q).text.slice(0,Math.min(180,Math.floor(anonymized(q).text.length*.25)));
const r4Rules={
 R16:'从结尾最关键的信息倒查。持有者是怎么知道、什么时候知道的？查每个知情人的信息来源、规则例外和道具去向。陌生人无铺垫写出别人家中隐私、物件无交接却换人、材质与来源矛盾均需指出。无解且撑起结局必须退件。说明哪个细节能推翻你的判断。',
 R17:'逐字检查人物说话有没有私心或打岔。人物是在做会后悔的选择，还是排队讲故事、解释道理？去掉生死标签、颤抖与抒情后，还剩哪一次具体的付出？作者替人物解释语气、配角只带消息不造成后果必须扣分。',
 R18:'把对白静音，按顺序列出第一镜的问题、两次局势改变和最后可见的后果。报出最先想划走的一段。反复举起放下、换人规劝同一选择、空镜拖收尾都不算新事件。若观众看不出主角投下代价前后具体失去了什么，或只有一个短梗，必须退件。',
 R19:'把姓名、行业、魔法道具换掉，再看因果链还剩什么独有的细节。检查套用素材、冲突换皮、机械首尾对仗、像创作说明的句子。提出一个最像套话的原文位置。仅对可见材料负责，不声称全网查重。'
};
function readCold4(q,x){
 assert(x?.code===q.tag&&Number.isInteger(x.interest)&&x.interest>=0&&x.interest<=4,'开场首读缺少稿号或 0–4 档选择');
 const quote=tidy(x.quote,60),s=quote.replace(/\s/g,'');
 assert(s.length>=3&&coldText4(q).replace(/\s/g,'').includes(s),'首读依据没有出现在开头');
 return {code:q.tag,quote,interest:x.interest,why:tidy(x.why,640)}
}
function scorePrompt4(q,k){
 const lens=k==='R13'?'小说编辑。只以中文故事的具体质感、角色声音、弦外之音、可回读的因果和让人忍不住讲给别人的细节评审。':'动画导演。预算只够拍一部。逐镜默演，去掉音乐、内心独白、抒情收尾，再计有几个动作真的改变局面。指出哪场戏一删也毫无影响。';
 return k+' 独立匿名评审。'+lens+forbid4+
 '从零挣分。能看懂且写完仅5至6成，常见题材做得顺最多7成，8成要有不可移植、能指出位置的细节。9成要求关键行动意外但能倒推、首镜就想知道答案、末镜不用解释也能让观众改判。设定感人不能替代情节。例如一个学徒要夺冠，训练全靠几段劝说带过，结尾由路人宣布获胜，却没有比赛动作和输赢的后果。这种稿有点子但缺推进与兑现，中段、结尾各不得过半。文字流畅也不能抵消。反例不能直接当作本稿事实。'+
 '七项依次为开场15、新鲜15、人物代价15、中段推进15、结尾兑现20、分享动机10、可拍性10，独立整数。必须从证据表各选一个开头H、中段M、结尾T编号。fault为 none、logic（关键因果不通）、static（中段无推进）、payoff（结局代价无法看见）之一。有硬伤必须给对应标记。只返回 {"code":"稿号","marks":[0,0,0,0,0,0,0],"first":"H1","middle":"M1","last":"T1","fault":"none","why":"哪次行动值得看","risk":"最大反证和具体弃看位置","fix":"只改一处的具体动作"}。\n'+JSON.stringify({...anonymized(q),证据表:evidenceMap(q)})
}
function readGrade4(q,x,who){
 const key=x?.middle,ev=evidenceMap(q);
 assert(/^(H)\d+$/.test(x?.first)&&/^M\d+$/.test(key)&&ev[key]&&/^T\d+$/.test(x?.last),'需各选一个有效的 H、M、T 原文编号');
 assert(['none','logic','static','payoff'].includes(x.fault),'请明确有无关键硬伤');
 const v=inspectReview(q,{...x,first:ev[x.first],last:ev[x.last]},who);
 return {...v,middle:ev[key],fault:x.fault,anchors:[x.first,key,x.last]}
}
function readProof4(q,x){
 const ev=evidenceMap(q);
 assert(x?.code===q.tag&&['exceptional','ordinary','broken'].includes(x.verdict),'高分复核结论不完整');
 const keys=[x.first,x.middle,x.last];
 assert(keys.every((v,i)=>new RegExp('^'+'HMT'[i]+'[0-9]+$').test(v)&&ev[v])&&new Set(keys.map(v=>ev[v])).size===3,'高分复核缺少分段依据');
 return {code:q.tag,first:x.first,middle:x.middle,last:x.last,verdict:x.verdict,case:tidy(x.case,800),against:tidy(x.against,800)}
}
function decision4(q,d=q.lab){
 const a=d.a,b=d.b;
 const raw=a.marks.map((x,i)=>Math.floor((x+b.marks[i])/2));
 const reasons=[],limit=(n,s)=>{if(n<cap)cap=n;reasons.push(s+'（最高 '+n+'）')};
 let cap=100;
 const gap=Math.abs(totalOf(a.marks)-totalOf(b.marks));
 const faults=[a.fault,b.fault].filter(k=>k!=='none');
 if(faults.length){
  if(faults.includes('logic'))limit(59,'关键因果缺证');
  if(faults.includes('static')){raw[3]=Math.min(7,raw[3]);limit(65,'中段缺少推进')}
  if(faults.includes('payoff')){raw[4]=Math.min(10,raw[4]);limit(65,'结局没有可见后果')}
 }
 const weak=Math.min(...Object.values(d.levels));
 if(weak<3)limit(74,'至少一岗只达到基本完整');
 else if(weak<4)limit(89,'至少一岗未找到突出的原文证据');
 if(d.cold.interest<=1)limit(69,'首读不愿继续');
 else if(d.cold.interest===2)limit(79,'开场缺少追问');
 else if(d.cold.interest===3)limit(89,'开场可读但吸引力未到最高档');
 if(gap>=12)limit(79,'两评相差 '+gap+' 分');
 if(Math.min(totalOf(a.marks),totalOf(b.marks))<90)limit(89,'两名评委未同时给到 90');
 if(raw.some((x,i)=>x/caps4[i]<.8))limit(89,'存在低于八成的单项');
 for(const hint of surface4(q))limit(79,hint);
 const needsProof=Math.min(cap,totalOf(raw))>=90;
 if(needsProof&&d.proof?.verdict!=='exceptional')limit(d.proof?.verdict==='broken'?59:89,d.proof?'高分复核未通过':'等待反证复核');
 const base=totalOf(raw),target=Math.min(base,cap);
 // Largest remainder scaling keeps the sum of displayed subscores equal to the final grade.
 const scaled=raw.map(x=>x*target/Math.max(1,base)),marks=scaled.map(Math.floor);
 const order=scaled.map((v,i)=>[i,v-marks[i]]).sort((x,y)=>y[1]-x[1]||x[0]-y[0]);
 for(let i=0,n=target-totalOf(marks);i<n;i++)marks[order[i][0]]++;
 return {marks,needsProof,reasons,gap,eligible:!faults.length&&d.proof?.verdict!=='broken'&&target>=70&&d.cold.interest>=2}
}
function finalize4(q){
 const d=q.lab;if(!d.a||!d.b)return;
 const v=decision4(q);if(v.needsProof&&!d.proof)return;
 assert(clearForScore(q,studio()),'四岗未通过');
 const weaker=totalOf(d.a.marks)<totalOf(d.b.marks)?d.a:d.b;
 q.score=inspectReview(q,{...weaker,marks:v.marks},'V4 · 小说与动画双盲评')
}
function validateLab4(q,raw,record){
 if(!raw)return null;
 assert(raw.version===4&&q.tag===raw.tag,'评审档案与稿号不匹配');
 const d=lab4(q);
 if(raw.seed)d.seed={...ideaText4(raw.seed),outline:blueprint4(raw.seed.outline)};
 if(raw.previous)d.previous=inspectReview(q,raw.previous,raw.previous.reviewer);
 if(raw.cold)d.cold=readCold4(q,raw.cold);
 for(const [k] of reviewers){
  if(raw.levels?.[k]==null)continue;
  const n=raw.levels[k];assert(Number.isInteger(n)&&n>=0&&n<=4&&record.checks[k]&&record.checks[k].pass===(n>=2),'审读意见和档次不一致');d.levels[k]=n
 }
 for(const k of ['a','b'])if(raw[k]){
  const v=raw[k];assert(d.cold&&Object.keys(d.levels).length===4&&v.anchors?.length===3&&Object.values(record.checks).every(x=>x.pass),'缺少复核记录');
  d[k]=readGrade4(q,{...v,first:v.anchors[0],middle:v.anchors[1],last:v.anchors[2]},k==='a'?'文学编辑':'动画导演')
 }
 if(raw.proof)d.proof=readProof4(q,raw.proof);
 if(q.score){
  assert(d.a&&d.b,'缺少两份盲评');const v=decision4(q,d);
  assert((!v.needsProof||d.proof)&&q.score.marks.every((m,i)=>m===v.marks[i]),'作品分数与证据不一致')
 }
 return d
}
function reviewStep4(q){
 if(!q||q.score||isTeaching(q))return null;
 const b=studio(),d=current4(q)?q.lab:lab4(q),packet=(k,label,prompt)=>task4(k,q.tag,label,prompt,{tag:q.tag});
 if(!d.cold)return packet('R22','开头首读','R22 普通观众。'+forbid4+'你只能看到短片开头。读到哪一句你愿意留下，或第一次想划走？不要假想后文。interest 0直接跳过，1等不到事，2勉强跟，3明确想追问，4开头就有不可代替的角色难题。只给 {"code":"稿号","interest":0,"quote":"开头里连续3到20个原字","why":"用观众口吻直说你在等什么，不要给作者出主意"}。\n'+JSON.stringify({code:q.tag,text:coldText4(q)}));
 const r=reviewers.find(([k])=>d.levels[k]==null);
 if(r){
  const [k,name]=r,ev=evidenceMap(q);
  const spec=k==='R16'?'"before":"H1","after":"T1"':'"evidence":"M1"';
  const payload={...anonymized(q),证据表:ev};
  if(k==='R19')payload.避重材料={起点:d.seed?.src?.note?.slice(0,240)||q.origin?.idea?.avoid||'',同类构思:slate.items.filter(x=>x!==q&&x.lab?.seed).slice(-10).map(x=>[x.lab.seed.turn,x.lab.seed.ending]),本机提示仅供核实:surface4(q)};
  return packet(k,name,k+' '+name+'。'+forbid4+r4Rules[k]+' 只看负责项。因果岗前后引文分别用 H、T 编号。level 0不成立，1重大漏洞，2完整但普通，3细节有效，4删一处就改变观众理解的罕见强项。0或1必须pass=false，其余true。不要因文字顺就给4。必须引用给出的有效证据编号。退件必填fix。只输出 {"role":"'+k+'","code":"稿号","level":2,"pass":true,'+spec+',"finding":"证据与最有力的反例","fix":"具体可拍修改"}。\n'+JSON.stringify(payload))
 }
 if(issues(q,b).length){
  if(!b.auto||stateFor(q,b).attempt)return null;
  return packet('R20','保留原稿，返修一次',editPrompt(q,stateFor(q,b)))
 }
 if(!d.a)return packet('R13','匿名文学评审',scorePrompt4(q,'R13'));
 if(!d.b)return packet('R23','匿名动画评审',scorePrompt4(q,'R23'));
 if(decision4(q).needsProof&&!d.proof)return packet('R24','高分反证复核','R24 撤稿评审。'+forbid4+'设法证明这篇不值得拍。按最不利的解释从结局回查知情路径、物件位置、删掉中段是否丝毫无损、可否静音看出代价。broken=硬伤，ordinary=普通或离不开解释，exceptional=能举出三处相互支撑的实证且最强反例被原文推翻。只给 {"code":"稿号","verdict":"ordinary","first":"H1","middle":"M1","last":"T1","case":"三处证据如何共同起效","against":"最有力反例及能否被推翻"}。\n'+JSON.stringify({...anonymized(q),证据表:evidenceMap(q)}));
 return null
}
function reviewReply4(t,x){
 let q=slate.items.find(s=>s.tag===t.tag);assert(q&&!q.score&&reviewStep4(q)?.id===t.id,'当前稿件或岗位已改变');
 const k=t.key,b=studio(),d=current4(q)?q.lab:lab4(q),r=reviewers.find(v=>v[0]===k);
 if(k==='R22')d.cold=readCold4(q,x);
 else if(r){
  assert(Number.isInteger(x.level)&&x.level>=0&&x.level<=4&&x.pass===(x.level>=2),'审读档次与通过结论不一致');
  const check=checkAudit(q,r,x);
  stateFor(q,b).checks[k]=check;d.levels[k]=x.level
 }else if(k==='R20'){
  q=resolveStep(slate,b,q,k,x,'返修');q.lab=lab4(q,d.seed);return q
 }else if(k==='R13')d.a=readGrade4(q,x,'文学编辑');
 else if(k==='R23')d.b=readGrade4(q,x,'动画导演');
 else if(k==='R24')d.proof=readProof4(q,x);
 else throw Error('未知评审岗位');
 q.lab=d;finalize4(q);return q
}
function scoreCard4(q){
 if(!current4(q))return q.score&&!isTeaching(q)?warning('旧版 '+scoreOf(q)+' 分保留。新版复评后才进入百篇选拔。')+zb('recheck-'+q.id,'用新标准复评','mini'):'';
 const d=q.lab,g=d.a&&d.b?decision4(q):null;
 return '<section class="v4grade">'+(d.previous?'<small>原评分 '+totalOf(d.previous.marks)+' 分</small>':'')+
 (d.seed?details('一句话怎样写成这篇',seedCard4(d.seed,false)+['opening','motive','evidence','end','voice'].map((k,i)=>'<p>'+['首镜','动机','证据','落点','口吻'][i]+'　'+E(d.seed.outline[k])+'</p>').join('')):'')+
 (d.cold?details('只看开头 · 留下意愿 '+d.cold.interest+'/4','<p>「'+E(d.cold.quote)+'」</p><p>'+E(d.cold.why)+'</p>'):'')+
 (g?'<p class="jade">编辑 '+totalOf(d.a.marks)+'　导演 '+totalOf(d.b.marks)+'　'+(g.eligible?'可参选':'暂缓选拍')+'</p>'+g.reasons.map(v=>'<p class="mut">'+E(v)+'</p>').join(''):'')+
 [d.a,d.b].filter(Boolean).map(x=>details(x.reviewer+' · '+totalOf(x.marks)+' 分',critique({...q,score:x})+'<p>中段依据　「'+E(x.middle)+'」</p>')).join('')+
 (d.proof?details('高分反证复核','<p>'+E(d.proof.case)+'</p><p>'+E(d.proof.against)+'</p>'):'')+'</section>'
}
