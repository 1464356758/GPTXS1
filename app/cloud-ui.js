// Private site: user-initiated revision storage. No background uploads.
let cloudVersions=null,cloudBusy=false,cloudNote='',cloudMore='';
function cloudPanel(){
 const cards=cloudVersions?.map((x,i)=>btn('cloudread'+i,x.title+'　·　V'+x.rev+'\n'+new Date(x.stamp).toLocaleString('zh-CN')+'　'+x.code,'mini')).join('')||'';
 return '<div class="card"><div class="row"><strong>我的云端工程</strong>'+btn('cloudlist','浏览已存版本','mini right',cloudBusy)+(p?btn('cloudsave','保存新版本','mini',cloudBusy):'')+'</div><small>主动保存才会上传原文、岗位成果和草稿。密钥不随工程保存，旧版本保留。</small>'+(cloudNote?'<p class="notice">'+E(cloudNote)+'</p>':'')+(cloudVersions?'<div class="versions">'+cards+(cloudMore?btn('cloudmore','加载更早版本','mini'):'')+'</div>'+btn('cloudclose','收起','mini'):'')+'</div>'
}
async function clouds(a){
 if(cloudBusy)return;
 if(a==='cloudclose'){cloudVersions=null;cloudNote='';draw();return}
 let request,kind='list',ver;
 if(a==='cloudsave'){
   if(!p||!confirm('保存新版本到自己的私有云端？含原文、成果和当前草稿。旧版本将继续保留。'))return;
   const body=JSON.stringify(p);
   assert(!token||!body.includes(token),'工程含本页密钥，请移除');
   assert(!/\bsk-[A-Za-z0-9_-]{18,}\b/.test(body),'工程可能含密钥，请检查原文及草稿');
   kind='save';request=fetch('/api/versions',{method:'POST',headers:{'Content-Type':'application/json'},body,redirect:'error'})
 }else if(a.startsWith('cloudread')){
   kind='read';ver=cloudVersions[Number(a.slice(9))];
   request=fetch('/api/versions/'+encodeURIComponent(ver.key),{cache:'no-store',redirect:'error'})
 }else request=fetch('/api/versions'+(a==='cloudmore'?'?cursor='+encodeURIComponent(cloudMore):''),{cache:'no-store',redirect:'error'});
 cloudBusy=true;tip('正在连接私有云端…');
 try{
   const res=await request;
   if(!res.ok)throw Error(({401:'请先登录私有工作台',413:'工程文件过大，请先导出到本地',422:'请检查工程格式或疑似密钥内容',503:'云存储暂不可用'})[res.status]||'云端未完成操作，代码 '+res.status);
   const reply=await res.json();
   if(kind==='read'){start(restore(reply));return}
   if(kind==='save'){cloudVersions=null;cloudNote='已保存 '+reply.code+' · V'+reply.rev+'，可在项目页查看。';tip(cloudNote)}
   else{
    cloudVersions=(a==='cloudmore'?cloudVersions:[]).concat(reply.items);cloudMore=reply.cursor||'';
    cloudNote=cloudVersions.length?'点击一个版本载入。':'还没有云端工程，可先立项再保存。'
   }
 }catch(e){cloudNote=e instanceof TypeError?'连接失败，请检查登录和网络。本地工程仍保留。':e.message;tip(cloudNote,true)}
 finally{cloudBusy=false;draw()}
}
