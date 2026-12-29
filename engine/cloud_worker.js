// Server entry for a private installation. Native identity is provided by the hosting gateway.
const front=null/*REEL_HTML*/;
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const err=n=>json({error:n},n);
async function complete(req){
 const input=await req.json();
 if(typeof input?.access!=='string'||!/^[!-~]{8,240}$/.test(input.access))return err(401);
 const model=input.payload?.model,m=input.payload?.messages;
 if(typeof model!=='string'||!/^[\w.-]{2,80}$/.test(model)||!Array.isArray(m)||m.length!==2||m[0]?.role!=='system'||m[1]?.role!=='user'||!m.every(i=>typeof i.content==='string'&&i.content.length<=148000))return err(400);
 const payload={model,messages:m.map(({role,content})=>({role,content})),stream:false,max_tokens:8192,response_format:{type:'json_object'},thinking:{type:'disabled'}};
 const resp=await fetch('https://api.deepseek.com/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+input.access,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!resp.ok)return err(resp.status>=400?resp.status:502);
 const r=await resp.json(),v=r.choices?.[0];
 if(!v?.message?.content)return err(502);
 return json({choices:[{message:{content:v.message.content},finish_reason:v.finish_reason}],usage:{total_tokens:r.usage?.total_tokens}})
}
export default {async fetch(req,env){
 try{
 const u=new URL(req.url),path=u.pathname;
 if(req.method==='GET'&&(path==='/'||path==='/index.html'))return new Response(front,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid)return err(401);
 if(req.method==='POST'){
   if(req.headers.get('Origin')!==u.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return err(403);
   const size=Number(req.headers.get('Content-Length')||0);
   if(size>8*1024*1024)return err(413);
   if(path==='/api/generate')return await complete(req)
 }
 const books=path==='/api/stories'||path.startsWith('/api/stories/');
 const root=books?'/api/stories':'/api/versions';
 if(!path.startsWith(root))return err(404);
 if(!env.BUCKET)return err(503);
 const prefix=(books?'stories/':'work/')+encodeURIComponent(uid)+'/';
 if(path===root&&req.method==='POST'){
   const raw=await req.text();
   if(new TextEncoder().encode(raw).length>8*1024*1024)return err(413);
   const p=JSON.parse(raw);
   if(!p||typeof p.title!=='string'||!p.title.trim()||p.title.length>160||typeof p.code!=='string'||!/^[A-Za-z][\w-]{0,47}$/.test(p.code)||!Number.isSafeInteger(p.rev)||p.rev<0||/\b(?:sk|ark)-[A-Za-z0-9_-]{18,}/.test(raw))return err(422);
   const pick=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
   let body;
   if(books){
     if(p.schema!=='story-slate-1'||!/^story[A-Z0-9]{8}$/.test(p.code)||!Array.isArray(p.items)||p.items.length>10||typeof p.brief!=='string'||p.brief.length>3000||!['16:9','9:16'].includes(p.aspect))return err(422);
     if(p.items.some(x=>!x||typeof x.title!=='string'||!x.title.trim()||x.title.length>90||typeof x.body!=='string'||!x.body.trim()||x.body.length>80000||typeof x.source!=='string'||!/^Q[A-Z0-9]{8}$/.test(x.tag)||!/^[A-Z0-9]{8}$/.test(x.id)||!Number.isSafeInteger(x.version)||x.version<1))return err(422);
     if(new Set(p.items.map(x=>x.tag)).size!==p.items.length)return err(422);
     if(p.items.some(x=>x.score&&(x.score.code!==x.tag||!Array.isArray(x.score.marks)||x.score.marks.length!==7||x.score.marks.some((v,i)=>!Number.isInteger(v)||v<0||v>[15,15,15,15,20,10,10][i])||!['first','last','why','risk','fix','reviewer'].every(k=>typeof x.score[k]==='string'))))return err(422);
     body=pick(p,['schema','code','title','brief','rev','aspect']);
     body.items=p.items.map(x=>({...pick(x,['id','tag','title','body','version','source']),score:x.score?pick(x.score,['code','marks','first','last','why','risk','fix','reviewer']):null}));
     body.picked=p.picked?pick(p.picked,['tag','film']):null
   }else{
     if(p.schema!=='reel-v1'||!p.data||typeof p.source!=='string'||!p.source.trim())return err(422);
     body=pick(p,['schema','code','title','note','rev','data','source','log','aspect','change','draft'])
   }
   const now=Date.now(),key=String(9999999999999-now)+'-'+crypto.randomUUID()+'.json';
   const meta={title:encodeURIComponent([...p.title].slice(0,78).join('')),stamp:String(now),rev:String(p.rev),code:p.code};
   const obj=await env.BUCKET.put(prefix+key,JSON.stringify(body),{customMetadata:meta,httpMetadata:{contentType:'application/json'},onlyIf:{etagDoesNotMatch:'*'}});
   if(!obj)return err(409);
   return json({code:p.code,rev:p.rev})
 }
 if(path===root&&req.method==='GET'){
   const list=await env.BUCKET.list({prefix,include:['customMetadata'],limit:32,cursor:u.searchParams.get('cursor')||undefined});
   const items=list.objects.map(o=>{const m=o.customMetadata;return {key:o.key.slice(prefix.length),title:decodeURIComponent(m.title),stamp:Number(m.stamp),rev:Number(m.rev),code:m.code}});
   return json({items,cursor:list.truncated?list.cursor:''})
 }
 if(path.startsWith(root+'/')&&/^\d{13}-[0-9a-f-]{36}\.json$/.test(path.slice(root.length+1))&&req.method==='GET'){
   const obj=await env.BUCKET.get(prefix+path.split('/').pop());
   if(!obj)return err(404);
   return new Response(obj.body,{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }
 return err(404)
 }catch(e){return err(e instanceof SyntaxError?400:502)}
}}
