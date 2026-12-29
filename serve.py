"""Optional same-origin bridge. Run python3 serve.py. Never expose this service outside loopback."""
import json,re,webbrowser,http.client,sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from engine.publish import html,kit
HOST='127.0.0.1'
PORT=8765
ORIGIN=f'http://{HOST}:{PORT}'

def upstream(auth,body):
    conn=http.client.HTTPSConnection('api.deepseek.com',timeout=190)
    try:
        conn.request('POST','/chat/completions',body,headers={'Authorization':auth,'Content-Type':'application/json','Accept':'application/json'})
        response=conn.getresponse()
        if response.status!=200:return (response.status if 400<=response.status<600 else 502),b'{}'
        data=response.read(2_000_001)
        if len(data)>2_000_000:return 502,b'{}'
        j=json.loads(data)
        return 200,json.dumps({'choices':j['choices'],'usage':j.get('usage',{})}).encode()
    finally:
        conn.close()

class Desk(BaseHTTPRequestHandler):
    server_version='Reel'
    def log_message(self,*args):pass
    def give(self,status,body=b'{}',kind='application/json'):
        self.send_response(status)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Type',kind+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.headers.get('Host')!=ORIGIN[7:]:return self.give(403)
        if self.path not in ('/','/gpt'):return self.give(404)
        self.give(200,html('deepseek' if self.path=='/' else 'gpt',kit()).encode(),'text/html')
    def do_POST(self):
        if self.headers.get('Host')!=ORIGIN[7:] or self.headers.get('Origin')!=ORIGIN:return self.give(403)
        if self.path!='/api/generate':return self.give(404)
        auth=self.headers.get('Authorization','')
        if not re.fullmatch(r'Bearer [!-~]{8,240}',auth):return self.give(401)
        if self.headers.get_content_type()!='application/json':return self.give(415)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=1_000_000:return self.give(413)
            request=json.loads(self.rfile.read(n))
            if not isinstance(request,dict) or not re.fullmatch(r'[a-zA-Z0-9\.\-]{2,80}',request['model']):return self.give(400)
            msgs=request['messages']
            if not isinstance(msgs,list) or len(msgs)!=2 or [x['role'] for x in msgs]!=['system','user'] or not all(isinstance(x['content'],str) for x in msgs):return self.give(400)
            cleaned=dict(model=request['model'],messages=[{'role':x['role'],'content':x['content']} for x in msgs],
                         response_format={'type':'json_object'},thinking={'type':'disabled'},max_tokens=8192,stream=False)
        except (ValueError,KeyError,TypeError):return self.give(400)
        try:status,reply=upstream(auth,json.dumps(cleaned,ensure_ascii=False).encode())
        except Exception:status,reply=502,b'{}'
        self.give(status,reply)
if __name__=='__main__':
    with ThreadingHTTPServer((HOST,PORT),Desk) as service:
        print('十分钟放映室　'+ORIGIN+'　按 Ctrl+C 停止',flush=True)
        if '--no-browser' not in sys.argv:webbrowser.open(ORIGIN)
        try:service.serve_forever()
        except KeyboardInterrupt:pass
