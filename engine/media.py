"""Media intake and review-cut assembly. Does not synthesize missing content."""
from .core import need,load,write,subtitles,Error
import hashlib,subprocess,shutil,tempfile,json,math,os
from pathlib import Path
def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()
def invoke(argv):
    r=subprocess.run(argv,capture_output=True,encoding='utf-8',errors='replace')
    need(not r.returncode,r.stderr.strip()[-650:] or '媒体工具返回失败')
    return r.stdout
def stream(path,kind):
    need(path.is_file() and not path.is_symlink(),f'缺少素材或路径无效 {path.name}')
    probe=json.loads(invoke(['ffprobe','-v','error','-of','json','-show_streams',str(path.resolve())]))
    streams=[s for s in probe['streams'] if s['codec_type']==kind]
    need(len(streams)==1,path.name+' 必须有且只有一条 '+kind+' 轨')
    s=streams[0]
    need('duration' in s and math.isfinite(float(s['duration'])),path.name+' 缺有效时长')
    return s
def dimensions(s,asp,at):
    need(abs(s['width']/s['height']-asp)<.008,at+' 画幅不匹配，请按目标构图重新取景')
    need(s.get('sample_aspect_ratio','1:1') in ('1:1','N/A'),'像素比例异常 '+at)
    need(not any(float(d.get('rotation',0))%360 for d in s.get('side_data_list',[])),at+' 请先转正手机素材')
def inventory(data,folder):
    table={};seen={};issues=[]
    for q in data['shots']:
        name=q['id'];file=folder/'clips'/(name+'.mp4')
        entry={'fingerprint':q['fingerprint'],'sha256':'','decision':'待审','note':''}
        try:
            s=stream(file,'video')
            dimensions(s,16/9 if data['plan']['aspect']=='16:9' else 9/16,name)
            d=float(s['duration']);need(d+.001>=q['duration'],f'{name} 缺 {q["duration"]-d:.3f} 秒，禁止补静帧')
            h=sha(file)
            if h in seen:need(q.get('derive') and q['derive'][0]==seen[h],name+' 与 '+seen[h]+' 同一文件且未登记复用')
            seen.setdefault(h,name)
            entry.update(sha256=h,sourceSeconds=d)
        except (Error,ValueError,KeyError) as e:issues.append(str(e))
        table[name]=entry
    return table,issues
def validate_takes(table,approved):
    for k,x in table.items():
        old=approved.get(k,{})
        need(old.get('fingerprint')==x['fingerprint'] and old.get('sha256')==x['sha256'] and x['sha256'],k+' 指令或素材版本已变，请重审')
        need(old.get('decision')=='采用' and isinstance(old.get('note'),str) and old['note'].strip(),k+' 尚无实物采用记录')
def mix_info(folder,seconds):
    mix=folder/'mix.wav';s=stream(mix,'audio')
    need(s['channels']==2 and int(s['sample_rate'])>=44100,'需要双声道 44.1 kHz 或以上混音')
    need(abs(float(s['duration'])-seconds)<=.045,'混音时间不符，请重新对齐全片')
    return mix
def cut(data,folder,out,short_edge=1080):
    need(shutil.which('ffmpeg') and shutil.which('ffprobe'),'请安装 FFmpeg 与 ffprobe')
    table,issues=inventory(data,folder)
    need(not issues,'\n'.join(issues[:5]))
    need((folder/'takes.json').exists(),'请填写实际逐镜复核 takes.json')
    validate_takes(table,load(folder/'takes.json'))
    mix=mix_info(folder,data['seconds'])
    out.mkdir(exist_ok=True,parents=True)
    w,h=short_edge*16//9,short_edge
    if data['plan']['aspect']=='9:16':w,h=h,w
    ff=['ffmpeg','-nostdin','-y','-v','error','-xerror']
    mix_hash=sha(mix)
    with tempfile.TemporaryDirectory(dir=out) as td:
        tmp=Path(td)
        names=[]
        for q in data['shots']:
            k=q['id'];clip=folder/'clips'/(k+'.mp4')
            name=k+'.mp4';names.append("file '"+name+"'")
            invoke(ff+['-i',str(clip.resolve()),'-map','0:v:0','-an','-vf',f'setpts=PTS-STARTPTS,fps=30,scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1','-frames:v',str(q['duration']*30),'-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p',str(tmp/name)])
            need(int(stream(tmp/name,'video').get('nb_frames',0))==30*q['duration'],k+' 解码后帧数不足')
            need(sha(clip)==table[k]['sha256'],k+' 合成时源文件已改变')
        write(tmp/'files.txt','\n'.join(names)+'\n')
        target=tmp/'rough.mp4'
        invoke(ff+['-f','concat','-safe','1','-i',str(tmp/'files.txt'),'-i',str(mix.resolve()),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',str(target)])
        for kind in ('audio','video'):
            s=stream(target,kind);need(abs(float(s['duration'])-data['seconds'])<.075,kind+' 轨复核失败')
        need(sha(mix)==mix_hash,'合成期间混音已改变')
        receipt=dict(edition='审片粗剪',revision=data['revision'],seconds=data['seconds'],video=sha(target),mix=mix_hash,shots=table)
        os.replace(target,out/'rough.mp4')
        write(out/'subtitles.srt',subtitles(data['shots']))
        write(out/'receipt.json',receipt)
    return receipt
