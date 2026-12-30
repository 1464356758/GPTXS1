'use strict';
const inflight=new Map();
let seq=0;
function nativeCall(kind,data={},signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(new DOMException('已停止','AbortError'));
  if(!window.Reel)return reject(Error('请在安卓安装包内使用此功能'));
  const id=String(++seq),abort=()=>{inflight.delete(id);window.Reel.stop(id);reject(new DOMException('已停止','AbortError'))};
  inflight.set(id,r=>{signal?.removeEventListener('abort',abort);if(r.error)reject(Error(String(r.error)));else resolve(r)});
  signal?.addEventListener('abort',abort,{once:true});
  try{window.Reel.call(id,kind,JSON.stringify(data))}catch(e){inflight.delete(id);reject(e)}
 })
}
window.receiveNative=(id,result)=>{const fn=inflight.get(id);inflight.delete(id);if(fn)fn(result)};
function hasKey(which){return Boolean(window.Reel?.has(which))}
async function ask({model,prompt,signal}){
 assert(hasKey('deep'),'请到右上角「设置」填入 DeepSeek 密钥');
 assert(prompt.length<=148000,'内容过长，请拆开处理');
 const out=await nativeCall('chat',providerPayload(model,prompt),signal);
 let c=out.choices?.[0];assert(c?.message?.content?.trim(),'没有返回有效内容，请检查用量');
 return {raw:c.message.content,incomplete:c.finish_reason!=='stop',tokens:out.usage?.total_tokens}
}
function download(name,body,type='text/plain'){
 nativeCall('save',{name,text:String(body),type}).then(res=>tip(res.message)).catch(e=>tip(e.message,true))
}
async function copy(t){await nativeCall('copy',{text:t});tip('已复制到剪贴板')}
function pref(k,d){try{return JSON.parse(localStorage.getItem('v3.'+k))??d}catch{return d}}
function remember(k,v){localStorage.setItem('v3.'+k,JSON.stringify(v))}
const prefModel=pref('model','deepseek-flash'),prefsMode=pref('mode','deepseek');
function safeLink(s){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&['v.douyin.com','www.douyin.com','douyin.com','m.douyin.com','news.cctv.com','www.thepaper.cn','www.gutenberg.org','zh.wikisource.org','www.v2ex.com','www.newrank.cn','www.sohu.com','jinan.dzwww.com','okdata.online'].includes(u.hostname)?u.href:''}catch{return ''}
}
function readFeed(text){
 const match=text.match(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
 assert(match,'公开榜单未返回可读条目，已保留之前的素材');
 const meta=JSON.parse(match[1])['@graph'],date=meta.find(i=>i['@type']==='WebPage')?.dateModified?.slice(0,10);
 assert(/^\d{4}-\d{2}-\d{2}$/.test(date),'未找到榜单日期');
 const feed=[],seen=new Set();
 for(let t of meta.find(i=>i['@type']==='ItemList')?.itemListElement||[]){
  if(!/^https:\/\/www\.douyin\.com\/video\/\d{12,24}$/.test(t.url)||seen.has(t.url)||!Number.isInteger(t.position))continue;
  let note=t.name.trim().slice(0,190);if(note.length<4)continue;
  seen.add(t.url);feed.push({id:'D'+t.url.split('/').pop(),title:note.split('#')[0].slice(0,22)||note.slice(0,23),note,url:t.url,metric:'高点赞率榜第 '+t.position+' · '+date,heart:''})
 }
 assert(feed.length,'今日未取到可用条目，保留原素材');return feed.slice(0,20)
}
function validatedBank(raw,set){
 let b=snapshotBank();if(!raw)return b;
 assert(obj(raw)&&/^[A-Z0-9]{8}$/.test(raw.serial)&&Array.isArray(raw.sources)&&raw.sources.length<=10,'审读存档不正确');
 b.serial=raw.serial;b.sources=raw.sources.map(t=>{
  assert(/^[A-Z0-9]{2,26}$/.test(t.id),'无效素材编号');
  return {id:t.id,note:tidy(t.note,2400),title:tidy(t.title,120),metric:tidy(t.metric,120),url:safeLink(t.url),heart:safeStoryText(t.heart||'',280,'摘要')}
 });
 assert(new Set(b.sources.map(r=>r.id)).size===b.sources.length,'素材编号重复');
 if(raw.insights?.length)acceptIdeas(b,raw,true);
 if(raw.plans?.length)acceptPlans(b,raw);
 restoreGate(b,raw);
 b.autoFeed=raw.autoFeed!==false;b.triedFeed=!!raw.triedFeed;b.auto=raw.auto!==false;
 for(let q of set.items){
  const old=raw.notes?.[q.id];if(!old||old.tag!==q.tag)continue;
  const rec=stateFor(q,b);rec.plan=b.plans.find(x=>x.slot===old.plan?.slot)||null;rec.attempt=old.attempt===1?1:0;
  for(const r of reviewers)if(old.checks?.[r[0]])rec.checks[r[0]]=checkAudit(q,r,old.checks[r[0]]);
  rec.history=(old.history||[]).slice(-2).map(v=>({body:tidy(v.body,80000),version:Number(v.version),checks:Object.fromEntries(reviewers.filter(r=>v.checks?.[r[0]]).map(r=>[r[0],checkAudit({...q,tag:v.checks[r[0]].code,body:v.body},r,v.checks[r[0]])]))}))
 }
 return b
}
function isTeaching(q){return q.score?.reviewer?.includes('教学')&&KIT.school.some(a=>a[0]===q.title&&a[1]===q.body)}
function cleanWorkshop(raw,set){
 set.workshop=validatedBank(raw.workshop,set);
 for(let q of set.items){if(raw.items.find(i=>i.id===q.id)?.star===true)q.star=true}
 for(let q of set.items)if(q.score&&!isTeaching(q)&&!clearForScore(q,set.workshop))q.score=null;
 if(set.picked&&!set.items.find(q=>q.tag===set.picked.tag)?.score)set.picked=null;
 return set
}
