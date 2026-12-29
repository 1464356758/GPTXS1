"""Produce the two single-file browser editions, using only the standard library."""
from .core import BASE,ROLES,read,load,write,pretty,build,project,need
import base64,json

def kit(art=True):
    path=BASE/'art/rain.png'
    img=('data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode()) if art and path.exists() else ''
    demo=project('demo')
    manual='\n\n'.join([read(BASE/'docs/start.txt'),read(BASE/'docs/manual.md'),*(read(f) for f in ROLES),read(BASE/'docs/reference.md')])+'\n'
    return dict(school=load(BASE/'examples/stories.json'),art=img,manual=manual,roles=[dict(role=f.stem,body=read(f)) for f in ROLES],report=read(BASE/'docs/reference.md'),
                demo=dict(source=read(demo/'source.txt'),plan=load(demo/'plan.json'),boards=read(demo/'boards.txt')))
def html(edition,data):
    need(edition in ('deepseek','gpt'),'不支持的版本')
    cfg=json.dumps(dict(data,edition=edition),ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
    page=read(BASE/'templates/app.html').replace('/*STORY_CSS*/',read(BASE/'templates/stories.css'))
    for src in ('flow','prompts','stories','selection','ui'):
        page=page.replace('/*'+src.upper()+'*/',read(BASE/'app'/f'{src}.js'))
    return page.replace('/*CONFIG*/',cfg)

def bundle():
    out=BASE/'out'
    data=build(project('demo'),out/'demo')
    k=kit()
    for ed in ('gpt','deepseek'):
        write(out/(ed+'.html'),html(ed,k))
    write(out/'GPT角色清单与交接手册.txt',k['manual'])
    print('两版已生成 · %s 秒 / %s 镜 / %s 个岗位'%(data['seconds'],len(data['shots']),len(ROLES)))
