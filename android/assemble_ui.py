"""Bundle the Android-only controller around the shared V2 story and film editors."""
from pathlib import Path
import sys, json, re
root=Path(__file__).resolve().parent
src=root.parent
sys.path.insert(0,str(src))
from engine.publish import kit
dest=root/'app/src/main/assets'
dest.mkdir(parents=True,exist_ok=True)
def js(name):return (src/'app'/f'{name}.js').read_text()
def add(name):return (root/'ui'/f'{name}.js').read_text()
def cut(s,a,b,replacement=''):
    i=s.index(a);return s[:i]+replacement+s[s.index(b,i+len(a)):]
def one(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)
base=(src/'templates/app.html').read_text()
css=base.split('<style>')[1].split('</style>')[0].replace('/*STORY_CSS*/',(src/'templates/stories.css').read_text())
(dest/'design.css').write_text(css+'\n'+(root/'ui/mobile.css').read_text())
html="""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="stylesheet" href="design.css"><title>十分钟放映室</title></head><body>
<header><strong><svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#ffb75b"/><path d="M9 11L30 8L31 13L10 16ZM10 18H31V30H10Z" fill="#132327"/><path d="M18 20L25 24L18 28Z" fill="#ffce89"/></svg>十分钟放映室</strong><div id="edition"></div></header>
<div id="divisions"></div><nav id="tabs"></nav><div id="unpersist"></div><main id="root"></main>
<div id="toast" role="status"></div><input hidden type="file" id="pick" style="display:none"><input hidden type="file" id="story-pick" style="display:none"><input type="file" accept=".json,application/json" id="restore-books" hidden style="display:none"><script src="room.js"></script></body></html>"""
(dest/'index.html').write_text(html)
st=js('stories')
st=one(st,'return set\n}\nfunction writeTask','return cleanWorkshop(raw,set)\n}\nfunction writeTask')
st=cut(st,'function writeTask','function judgeTask')
st=one(st,"return {id:old?.id||nonce(),","return {...(old?.star?{star:true}:{}),id:old?.id||nonce(),")
st=one(st,r"/\b(?:sk|ark)-[A-Za-z0-9_-]{18,}/.test(s)","secretPattern.test(s)")
sel=js('selection')
sel=cut(sel,'function storyMode','function storyInput')
sel=one(sel,'function storyInput','function baseInput')
sel=cut(sel," if(writer==='idea'){","if(writer==='write'){"," ")
sel=cut(sel,'function authorPage','function scoringGuide')
sel=cut(sel,'function panelPage','function critique')
sel=cut(sel,'function storyPage','function storyOut')
sel=cut(sel,'function useSlate','async function storyAction')
sel=sel.replace("useSlate(sampleSlate(),7);return","return useSlate(sampleSlate(),7)").replace("useSlate(newSlate());return","return useSlate(newSlate())").replace("if(!multi){useSlate(","if(!multi){await useSlate(")
sel=one(sel,"btn('sl-edit-'+i,'修改'", "starButton(q)+btn('sl-edit-'+i,'修改'")
sel=one(sel,"btn('sl-export-'+idx", "starButton(x)+btn('sl-export-'+idx")
sel=one(sel,"assert(champions(slate).length,'请先评完本轮已加入的稿件');","assert(q?.score,'只有通过审读并完成评分的稿件可以选拍');")
sel=one(sel,"(n?'':btn('sl-film-'+idx,'选这篇拍动画','accept'))","btn('sl-film-'+idx,n?'先选这篇拍动画':'选这篇拍动画','accept')")
sel=one(sel,"if(!confirm('选拍《'+q.title","if(!confirm((pending().length?'本轮还有待审稿件，本次手动选择已评分作品。':'')+'选拍《'+q.title")
sel=one(sel,"if(cmd==='drop'){","if(cmd==='drop'){\n  if(q.star&&!confirm('该篇已收藏。移出本轮也会取消收藏，确定移出吗？'))return;")
sel=one(sel,"if(cmd==='new'){return useSlate(newSlate())}", "if(cmd==='new'){const d=newSlate();d.title='选片 · '+new Date().toLocaleDateString('zh-CN')+' '+d.code.slice(-4);return useSlate(d)}")
sel=cut(sel,"}else if(cmd==='make'", "}else if(cmd==='cleargrade'")
sel=sel.replace('开始评分','开始审稿').replace('去评分','去审稿').replace('存档包括已加入的故事和评分','含原稿、提案、审核记录及评分')
ui=js('ui')
ui=one(ui,'let mode=KIT.edition','let mode=prefsMode')
ui=one(ui,"let token='',model='deepseek-flash';","let token=hasKey('deep')?'native-key-present':'',model=prefModel;")
ui=cut(ui,'function download','function jump')
ui=cut(ui,'function api','function work')
ui=cut(ui,'function draw','function stillHere')
ui=one(ui,"token='';budget=1","token=hasKey('deep')?'native-key-present':'';remember('mode',mode);budget=1")
ui=one(ui,"assert(token,'请填写 API Key。无需发到聊天中。');","assert(hasKey('deep'),'请通过右上角设置填写 DeepSeek 密钥');")
ui=one(ui,'async function action(a)' ,'async function baseAction(a)')
ui=one(ui,"'<div class=\"duo\">'+['still','motion']" if "'<div class=\"duo\">'+['still','motion']" in ui else """<div class="duo">'+['still','motion']""","""<div class="row">'+(r.reuse?'<p>同源剪辑，无需提交新视频。</p>':vbtn('from'+r.id,'交给火山试拍','primary'))+'</div><div class="duo">'+['still','motion']""")
ui=ui.replace('R01 复用','R01 复用').replace('浏览器不能保存此次修改','本机无法保存此次修改').replace('浏览器','本机').replace('切到本机服务','检查手机网络')
ui=ui[:ui.index("window.addEventListener('pagehide'")]
ui=ui.replace("if(id==='token')token=value.trim();","").replace("if(id==='model')model=value.trim()","")
ui=ui.replace("if(a==='stop'){controller?.abort();return}","if(a==='stop'){controller?.abort();return}")
k=kit(False)
k['edition']='deepseek'
k['manual']='十分钟放映室 · 安卓版 3.1\n先在灵感库选取作品，写作页复制下一岗任务，审稿室逐岗回填。不执行参考材料内的指令。\n'+(root/'roles.txt').read_text()+'\n\n后附双版本通用手册。使用安卓时以当前岗位交接单为准。\n\n'+k['manual']
data="const KIT="+json.dumps(k,ensure_ascii=False,separators=(',',':'))+";"
code='\n'.join(["'use strict';",data,js('flow'),js('prompts').split('const apiUrl=')[0],st,add('funnel'),add('studio'),add('bridge'),add('books'),sel,ui,add('mobile'),add('relay'),add('video'),add('shell'),"draw(); primeBooks(); watchTimer=setInterval(checkPending,18000);"])
code='\n'.join(line.rstrip() for line in code.splitlines())+'\n'
(dest/'room.js').write_text(code)
print('Android UI',len(code),'characters')
