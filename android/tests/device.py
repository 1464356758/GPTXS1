"""Android emulator only. Exercise V3 data retention and Keystore after a real process death, using no live credentials."""
import os, re, subprocess, sys, time
from xml.etree import ElementTree as ET

def adb(*args):
    return subprocess.check_output(['adb',*args],timeout=35).decode('utf8','replace').strip()
def shell(*args):
    return adb('shell',*args)

def texts():
    # Android 14 can abort its own UiAutomation during a cold launch.
    # Retry reading only, never repeat an input action or mask an application crash.
    name='/sdcard/reel-ui.xml'
    for attempt in range(3):
        try:
            shell('rm','-f',name)
            shell('uiautomator','dump',name)
            data=adb('exec-out','cat',name)
            return list(ET.fromstring(data).iter('node'))
        except (subprocess.CalledProcessError,subprocess.TimeoutExpired,ET.ParseError):
            if attempt==2 or pkg in shell('logcat','-d','-b','crash'):
                raise
            print('Retry reading Android UI',attempt+1,flush=True)
            time.sleep(2)
def label(n):
    return n.get('text') or n.get('content-desc') or ''
def find(s, matchclass=False):
    for _ in range(7):
        nodes=texts()
        if _ in [0,5]:
            print('Looking for',s,'in',sorted(set(n.get('package','') for n in nodes)),flush=True)
        if _==2 and s in ('存档','百篇选片') and not any(n.get("package")==pkg for n in nodes):
            errors=shell('logcat','-d','-b','crash')
            assert pkg not in errors, 'Application crash detected'
            shell('input','keyevent','KEYCODE_WAKEUP')
            shell('wm','dismiss-keyguard')
            assert 'Status: ok' in shell('am','start','-W','-n',pkg+'/.MainActivity')
            continue
        # The stock launcher's cold start dialog may cover the app on a slow CI runner.
        # Never dismiss an ANR belonging to the application under test.
        if any(label(n)=="Pixel Launcher isn't responding" for n in nodes):
            wait=next(n for n in nodes if label(n)=='Wait')
            tap_node(wait)
            continue
        for n in nodes:
            title=n.get('class') if matchclass else label(n)
            if s in title and n.get('bounds')!='[0,0][0,0]':
                return n
        if _ in [1,3] and s in ('体验十篇示例','教学示例 · 10'):
            shell('input','swipe','470','1320','470','870','350')
        time.sleep(1.5)
    print('Visible labels:',[label(n)[:48] for n in nodes if label(n) and 'EditText' not in n.get('class')][:25],flush=True)
    raise AssertionError('missing '+s)
def press(s,matchclass=False):
    tap_node(find(s,matchclass))
def tap_node(node):
    x,y,z,w=map(int,re.findall(r'\d+',node.get('bounds')))
    shell('input','tap',str((x+z)//2),str((y+w)//2))
    time.sleep(1.2)

if __name__=='__main__':
    pkg='cn.weiwan.reel'
    assert os.environ.get('GITHUB_ACTIONS')=='true' and shell('getprop','ro.kernel.qemu')=='1'
    if sys.argv[1]=='seed':
        press('存档')
        press('体验十篇示例')
        find('教学示例')
        print('PASS seed old data in V3.2',flush=True)
    else:
        find('百篇选片')
        find('动画制作')
        find('故事创作')
        print("PASS launched V4.0 selection workspace",flush=True)
        press('榜单')
        find('全库总榜')
        find('教学示例 · 10')
        shell('input','swipe','470','530','470','1640','390')
        time.sleep(1)
        print('PASS legacy teaching stories separate from personal board',flush=True)
        press('DeepSeek')
        press('填写密钥')
        press('android.widget.EditText',True)
        shell('input','text','LOCALONLYtest7902')
        # Confirm a synthetic value in an emulator. No provider requests are made.
        press('确认')
        find('7902')
        shell('am','force-stop',pkg)
        assert 'Status: ok' in shell('am','start','-W','-n',pkg+'/.MainActivity')
        time.sleep(2)
        find('百篇选片')
        press('DeepSeek')
        find('7902')
        print('PASS V3.2 -> V4.0 story migration, settings saved and recovered after force-stop',flush=True)
