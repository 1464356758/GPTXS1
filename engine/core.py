"""Run from repository root. No network access, no model keys required."""
from pathlib import Path
import re, json, hashlib, csv, tempfile, os
BASE=Path(__file__).resolve().parents[1]
ROLES=sorted((BASE/'roles').glob('R??-*.md'))
SCHEMA='1.0'
SILENT={'手语','字卡',''}
class Error(ValueError): pass
def need(cond,why):
    if not cond: raise Error(why)
def read(p):
    return Path(p).read_text(encoding='utf-8-sig').strip()
def load(p):
    return json.loads(read(p))
def pretty(obj):
    return json.dumps(obj,ensure_ascii=False,indent=2,allow_nan=False)
def write(p,v):
    p=Path(p)
    p.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.NamedTemporaryFile(mode='w',dir=p.parent,encoding='utf-8',delete=False) as f:
        f.write(v if isinstance(v,str) else pretty(v)+'\n')
    os.replace(f.name,p)
def digest(*vs):
    h=hashlib.sha256()
    for s in vs:
        if isinstance(s,Path):
            with s.open('rb') as f:
                for buf in iter(lambda:f.read(262144),b''): h.update(buf)
        elif isinstance(s,bytes): h.update(s)
        else: h.update(str(s).encode())
        h.update(b'\x00')
    return h.hexdigest()
def project(code):
    need(re.fullmatch('[a-zA-Z][a-zA-Z0-9_-]{0,47}',code),'编号须以字母起头，只含英文、数字、_ 或 -')
    path=BASE/'films'/code
    need(not path.is_symlink(),'项目不能用符号链接')
    return path
def sid(i): return f'S{i:03d}'
def clock(t,ms=False):
    t=round(t*1000)
    base=f'{t//60000%60:02}:{t//1000%60:02}'
    return (f'{t//3600000:02}:'+base+f',{t%1000:03}') if ms else base
def nonblank(v):
    return isinstance(v,str) and bool(v.strip()) and not re.search(r'待补|待填写|TODO|同上|待生成|占位符',v)
def required(o,names,at):
    need(isinstance(o,dict),at+' 需要对象')
    for k in names.split(): need(k in o and o[k],at+' 缺 '+k)
def check_plan(p):
    required(p,'title aspect promise ending audience look hooks assets places scenes voices package','策划')
    for key in 'title promise ending audience look'.split(): need(nonblank(p[key]),key+' 不完整')
    need(p['aspect'] in ('9:16','16:9'),'画幅必须为 9:16 或 16:9')
    need(len(p['hooks'])>=3 and type(p.get('choice')) is int and 0<=p['choice']<len(p['hooks']),'须有三个开头与选择索引')
    for h in p['hooks']: required(h,'image line risk reason','开头方案')
    need(len({h['image'] for h in p['hooks']})>=3,'三种开头必须有不同动作')
    required(p['package'],'titles cover caption experiment','包装')
    need(len(set(p['package']['titles']))>=2,'至少两个不同标题')
    for group in ('assets','places','voices'):
        need(isinstance(p[group],dict) and all(nonblank(v) and nonblank(k) for k,v in p[group].items()), group+' 资料不完整')
    need(all(len(x)==1 and x not in ' |#' for x in p['assets']),'资产用单字索引')
    need(isinstance(p['scenes'],list) and 2<=len(p['scenes'])<=40,'场次应为2至40场')
    for i,s in enumerate(p['scenes'],1):
        required(s,'name seconds place question turn state',f'场{i}')
        need(type(s['seconds'])==int and s['seconds']>0 and s['place'] in p['places'],f'场{i} 时长或地点无效')
    need(len({s['turn'] for s in p['scenes']})==len(p['scenes']),'两场的状态变化相同，合并或重写')
    total=sum(s['seconds'] for s in p['scenes'])
    need(540<=total<=660,f'全片 {total} 秒，偏离 9 至 11 分钟')
def parse_scene(p,index,lines,serial,start):
    s=p['scenes'][index-1]
    t=start
    shots=[]
    for line in lines:
        n=sid(serial+len(shots))
        a=[c.strip() for c in line.split('|')]
        need(len(a)==8,f'{n} 每镜须为8列，实得 {len(a)}')
        dur,frame,action,move,assets,speaker,line,sound=a
        need(dur.isdecimal() and 1<=int(dur)<=15,f'{n} 用1到15整秒，长镜请拆段列出')
        dur=int(dur)
        need(all(nonblank(v) for v in (frame,action,move,sound)),n+' 缺画面、动作、摄影或声音')
        need(len(set(assets))==len(assets) and set(assets)<=p['assets'].keys(),n+' 未登记或重复资产 '+assets)
        need(bool(line)==bool(speaker) and (speaker in SILENT or speaker in p['voices']),n+' 核对说话人、台词和声线表')
        voiced=speaker not in SILENT
        chars=len(re.findall(r'[\w\u3400-\u9fff]',line))
        need(len(line)<=28 and chars<=(5.1 if voiced else 7)*dur,n+' 台词太挤，分镜或精简')
        place=p.get('overrides',{}).get(n,s['place'])
        need(place in p['places'],n+' 地点未登记')
        cue=p.get('derive',{}).get(n)
        if cue: need(isinstance(cue,list) and len(cue)==2 and nonblank(cue[1]),n+' 复用格式有误')
        q=dict(id=n,scene=index,start=t,end=t+dur,duration=dur,frame=frame,action=action,move=move,
               assets=assets,speaker=speaker,line=line,sound=sound,voiced=voiced,place=place,derive=cue)
        if line:
            q['in']=round(t+min(.32,dur*.07),3)
            q['out']=round(min(t+dur-.1,q['in']+max(1.35,chars/(3.6 if voiced else 4.5)+.52)),3)
        shots.append(q)
        t+=dur
    need(t-start==s['seconds'],f'场 {index} 实际 {t-start} 秒，目标 {s["seconds"]} 秒')
    return shots
def compile_film(root):
    p=load(root/'plan.json')
    check_plan(p)
    src=read(root/'source.txt')
    need(src,'原作为空')
    raw=read(root/'boards.txt')
    sections=[]
    for line in raw.splitlines():
        line=line.strip()
        if not line: continue
        if line.startswith('# '):
            digits=line[2:].split()[0]
            need(digits.isdecimal() and int(digits)==len(sections)+1,'分场标题须按 # 01 起顺排')
            sections.append([])
        else:
            need(sections,'缺 # 01 分场标题')
            sections[-1].append(line)
    need(len(sections)==len(p['scenes']),'分场数量与策划不同')
    rows=[]
    for i,lines in enumerate(sections,1): rows.extend(parse_scene(p,i,lines,len(rows)+1,rows[-1]['end'] if rows else 0))
    ids={x['id']:x for x in rows}
    need(len(rows)<=999 and len({r['action'] for r in rows})==len(rows),'镜头超限或出现完全相同的画面指令')
    need(set(p.get('derive',{}))<=ids.keys() and set(p.get('overrides',{}))<=ids.keys(),'存在无对应镜头的复用或场景指令')
    need(len(p.get('links',[]))>=2,'至少列出两处铺垫及其兑现镜号')
    for lk in p['links']:
        required(lk,'setup payoff answer','线索')
        a,b=lk['setup'],lk['payoff']
        need(a in ids and b in ids and a<b and nonblank(lk['answer']),'线索镜号或先后次序有误 '+str(lk))
    proofs=p.get('proofs',[])
    need(isinstance(proofs,list) and len(proofs)==len(set(proofs)) and set(proofs)<=ids.keys(),'样镜镜号不合法')
    need(all(q['id'] in proofs for q in rows if q['start']<min(25,p['scenes'][0]['seconds'])) and any(ids[k]['start']>rows[-1]['end']*.6 for k in proofs),'须覆盖开场与后段高难样镜')
    issues=[]
    for i,q in enumerate(rows):
        n=q['id']
        s=p['scenes'][q['scene']-1]
        if q['derive']:
            old=q['derive'][0]
            need(old in ids and old<n and not ids[old]['derive'],n+' 必须复用前方原生镜头')
        q['pilot']=n in proofs
        q['prev']=rows[i-1]['action'] if i else '从第一帧入戏'
        q['next']=rows[i+1]['action'] if i+1<len(rows) else '切黑，保留尾音'
        context=' / '.join(f'{k}={p["assets"][k]}' for k in q['assets'])
        state=s['state'] if q['place']==s['place'] else '按插入镜本身时空执行，不带入场内时装。'
        q['still']=f'{p["aspect"]}。{p["look"]} 场景 {p["places"][q["place"]]} 连续性 {state} {context}。{q["frame"]}，{q["action"]}。定在动作起势，主体避开右侧操作区和下方字幕。'
        q['motion']=('复用 '+ '，'.join(q['derive']) if q['derive'] else
             f'{q["duration"]}秒，{q["action"]}。摄影 {q["move"]}。延续首帧人物比例、材质、手持方向和遮挡。动作有重心转移和余力，头尾留剪点。不要转场、自动加字或生成音乐。')
        if q['voiced'] and q['speaker'] not in ('旁白','画外','回忆'):
            q['motion']+='可见说话人按此句表演口型「'+q['line']+'」，不烧字。'
        q['fingerprint']=digest(q['still'],q['motion'],q['sound'],q['line'],q['speaker'],q['duration'],ids[q['derive'][0]]['fingerprint'] if q['derive'] else '')
        if i>=3 and len({r['frame'] for r in rows[i-3:i+1]})==1: issues.append(n+' 连续四镜同景别，核对是否有意')
        if q['line'] and len(q['line'])/q['duration']>4.2:issues.append(n+' 读速偏快，请真人读一遍')
    if not any(q['voiced'] for q in rows):issues.append('全片无对白，请核实是否有意')
    return dict(schema=SCHEMA,code=root.name,plan=p,shots=rows,seconds=rows[-1]['end'],warnings=issues,
                revision=digest(src,pretty(p),raw,SCHEMA),sourceHash=digest(src))
def sub_text(line):
    if len(line)<=14: return line
    choices=range(max(1,len(line)-14),min(14,len(line)-1)+1)
    i=min(choices,key=lambda i:abs(len(line)/2-i)-(5 if line[i-1] in '，。？！、：' else 0)+(10 if line[i] in '，。？！、：' else 0))
    return line[:i]+'\n'+line[i:]
def subtitles(rows):
    out=[]
    for q in rows:
        if q['line']:
            out.append(f"{len(out)+1}\n{clock(q['in'],True)} --> {clock(q['out'],True)}\n{sub_text(q['line'])}\n")
    return '\n'.join(out)+'\n'
def sheet(path,headers,vals):
    with open(path,'w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(headers.split())
        for row in vals:writer.writerow([("'"+v if isinstance(v,str) and v.startswith(('=','-','+','@','\t','\r')) else v) for v in row])
def build(root,dest):
    data=compile_film(root)
    dest.mkdir(parents=True,exist_ok=True)
    rows=data['shots']
    write(dest/'timeline.json',data)
    write(dest/'subtitles.srt',subtitles(rows))
    sheet(dest/'shots.csv','镜号 场 起点 秒数 景别 动作 摄影 资产 说话人 台词 声音 试镜 复用 首帧指令 动画指令 指纹',
      ([q['id'],q['scene'],clock(q['start']),q['duration'],q['frame'],q['action'],q['move'],q['assets'],q['speaker'],q['line'],q['sound'],'是' if q['pilot'] else '',(q['derive'] or [''])[0],q['still'],q['motion'],q['fingerprint']] for q in rows))
    sheet(dest/'sound.csv','镜号 入点 出点 演员 台词 表演 声音设计',
      ([q['id'],clock(q.get('in',q['start']),True),clock(q.get('out',q['end']),True),q['speaker'],q['line'],data['plan']['voices'].get(q['speaker'],'只上字幕' if q['line'] else '留白'),q['sound']] for q in rows))
    review={'revision':data['revision'],'story':'','visual':'','pilot':'','audio':'','blind':'','rights':'','final':'','issues':[]}
    write(dest/'review.example.json',review)
    write(dest/'take.example.json',{q['id']:{'fingerprint':q['fingerprint'],'sha256':'','decision':'待审','note':''} for q in rows})
    write(dest/'prompts.json',[{k:q[k] for k in ('id','still','motion','derive','prev','next','pilot')} for q in rows])
    data['roles']=[dict(role=f.stem,body=read(f)) for f in ROLES]
    data['review']=load(root/'review.json') if (root/'review.json').exists() else None
    data['source']=read(root/'source.txt')
    write(dest/'index.html',read(BASE/'templates'/'desk.html').replace('/*FILM*/',pretty(data).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')))
    return data
