"""CLI for private workspaces and CI builds."""
import sys,argparse,tempfile,os,re
from pathlib import Path
from engine.core import BASE,build,load,write,project,compile_film,Error,need,pretty
from engine.publish import bundle
from engine.media import inventory,cut

def ingest(file,dest):
    data=load(Path(file));need(data.get('schema')=='reel-v1','请使用导出的工程 JSON')
    prod=data.get('production')
    need(prod and isinstance(prod['boards'],str) and isinstance(prod['source'],str),'请先完成 R06-L 分镜核对')
    need(not dest.exists(),'同名项目已存在，为防止覆盖，请为新版本换一个编号')
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as td:
        root=Path(td)/'project';root.mkdir()
        for name,field in (('source.txt','source'),('plan.json','plan'),('boards.txt','boards')):
            write(root/name,prod[field])
        write(root/'handoff.json',data)
        compile_film(root)
        os.rename(root,dest)
def cli():
    arg=argparse.ArgumentParser(description='十分钟放映室')
    arg.add_argument('command',choices=['bundle','build','import','inspect','rough'])
    arg.add_argument('code',nargs='?',default='demo')
    arg.add_argument('file',nargs='?')
    a=arg.parse_args()
    root=project(a.code);dest=BASE/'out'/a.code
    if a.command=='bundle':return bundle()
    if a.command=='import':
        need(a.file,'需要工程 JSON 路径')
        ingest(a.file,root)
    d=build(root,dest)
    print(f'{a.code} · {len(d["shots"])} 镜 / {d["seconds"]} 秒 / 制作版 {d["revision"][:14]}')
    for issue in d['warnings']:print('提醒',issue)
    if a.command=='inspect':
        table,issues=inventory(d,root)
        write(dest/'takes.pending.json',table);write(dest/'issues.json',issues)
        need(not issues,f'{len(issues)} 项素材异常。详见 {dest}/issues.json')
        print('指纹已生成。在实物复核后填写 takes.json，程序不会自动签收。')
    if a.command=='rough':
        receipt=cut(d,root,dest)
        print('审片粗剪',dest/'rough.mp4',receipt['video'])
if __name__=='__main__':
    try:cli()
    except (Error,ValueError,KeyError,TypeError,OSError,IndexError) as e:
        print('未通过',e,file=sys.stderr);sys.exit(1)
