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
 if(!path.startsWith('/api/versions'))return err(404);
 if(!env.BUCKET)return err(503);
 const prefix='work/'+encodeURIComponent(uid)+'/';
 if(path==='/api/versions'&&req.method==='POST'){
   const raw=await req.text();
   if(new TextEncoder().encode(raw).length>8*1024*1024)return err(413);
   const p=JSON.parse(raw);
   if(!p||p.schema!=='reel-v1'||typeof p.title!=='string'||!p.title.trim()||p.title.length>160||typeof p.code!=='string'||!/^[A-Za-z][\w-]{0,47}$/.test(p.code)||!Number.isSafeInteger(p.rev)||p.rev<0||!p.data||typeof p.source!=='string'||!p.source.trim()||/\bsk-[A-Za-z0-9_-]{18,}\b/.test(raw))return err(422);
   const body=Object.fromEntries(['schema','code','title','note','rev','data','source','log','aspect','change','draft'].map(k=>[k,p[k]]));
   const now=Date.now(),key=String(9999999999999-now)+'-'+crypto.randomUUID()+'.json';
   const meta={title:encodeURIComponent(p.title.slice(0,78)),stamp:String(now),rev:String(p.rev),code:p.code};
   const obj=await env.BUCKET.put(prefix+key,JSON.stringify(body),{customMetadata:meta,httpMetadata:{contentType:'application/json'},onlyIf:{etagDoesNotMatch:'*'}});
   if(!obj)return err(409);
   return json({code:p.code,rev:p.rev})
 }
 if(path==='/api/versions'&&req.method==='GET'){
   const list=await env.BUCKET.list({prefix,include:['customMetadata'],limit:32,cursor:u.searchParams.get('cursor')||undefined});
   const items=list.objects.map(o=>{const m=o.customMetadata;return {key:o.key.slice(prefix.length),title:decodeURIComponent(m.title),stamp:Number(m.stamp),rev:Number(m.rev),code:m.code}});
   return json({items,cursor:list.truncated?list.cursor:''})
 }
 if(/^\/api\/versions\/\d{13}-[0-9a-f-]{36}\.json$/.test(path)&&req.method==='GET'){
   const obj=await env.BUCKET.get(prefix+path.split('/').pop());
   if(!obj)return err(404);
   return new Response(obj.body,{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }
 return err(404)
 }catch(e){return err(e instanceof SyntaxError?400:502)}
}}
