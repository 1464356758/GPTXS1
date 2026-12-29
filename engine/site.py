"""Build the private version from exactly the same input as the local app."""
from .publish import kit,html
from .core import BASE,read,write,need
from pathlib import Path
import json,sys
def main(destination):
    root=Path(destination)
    k=kit()
    k['cloud']=True
    body=html('deepseek',k)
    body=body.replace('let mode=KIT.edition',read(BASE/'app/cloud-ui.js')+'\nlet mode=KIT.edition',1)
    body=body.replace('工程与原文保存在当前浏览器，换设备前请导出。','默认存在本机。换设备前可保存到私有云端或导出。')
    write(root/'worker/index.js',read(BASE/'engine/cloud_worker.js').replace('null/*REEL_HTML*/',json.dumps(body,ensure_ascii=False)))
    if '--preview' in sys.argv:write(root/'dist/index.html',body)
if __name__=='__main__':main(sys.argv[1])
