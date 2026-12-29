import unittest,shutil,subprocess,tempfile,threading,http.client,contextlib
from unittest.mock import patch
from pathlib import Path
from engine.core import *
from engine.media import inventory,cut,sha,validate_takes,stream
from studio import ingest
import serve

class Studio(unittest.TestCase):
    def setUp(self):
        td=tempfile.TemporaryDirectory();self.addCleanup(td.cleanup)
        self.folder=Path(td.name)
        self.film=self.folder/'test'
        shutil.copytree(project('demo'),self.film,ignore=shutil.ignore_patterns('clips','frames','*.wav','takes.json'))
    def test_program(self):
        result=build(self.film,self.folder/'result')
        self.assertEqual((len(result['shots']),result['seconds']),(108,600))
        self.assertEqual(sum(i['voiced'] for i in result['shots']),34)
        self.assertEqual(len(result['plan']['links']),6)
        self.assertEqual(len(ROLES),13)
        self.assertTrue(all(a['end']==b['start'] for a,b in zip(result['shots'],result['shots'][1:])))
        self.assertTrue(all(q['start']<=q['in']<q['out']<=q['end'] for q in result['shots'] if q['line']))
    def test_rejections(self):
        fn=self.film/'plan.json'
        for fun in [lambda x:x['links'][0].update(payoff='S001'),lambda x:x['scenes'][0].update(seconds=31),lambda x:x.update(proofs=['S001']),lambda x:x['derive'].update(S084=['S095','非法'])]:
            p=load(project('demo')/'plan.json');fun(p);write(fn,p)
            with self.assertRaises(Error):compile_film(self.film)
        for key in ['../test','a/../b','bad/path','-one','a$']:
            with self.assertRaises(Error):project(key)
        shutil.copy(project('demo')/'plan.json',fn)
        b=self.film/'boards.txt'
        write(b,read(b).replace('林灯|旁白','林包|旁白',1))
        with self.assertRaisesRegex(Error,'S001'):compile_film(self.film)
    def test_js_import(self):
        sample=BASE/'out/smoke.json'
        if not sample.is_file():self.skipTest('先运行 node tests/app.cjs')
        new=self.folder/'new'
        ingest(sample,new)
        d=build(new,self.folder/'res')
        self.assertEqual(subtitles(d['shots']),subtitles(compile_film(project('demo'))['shots']))
        with self.assertRaises(Error):ingest(sample,new)
    def test_bridge(self):
        server=serve.ThreadingHTTPServer(('127.0.0.1',0),serve.Desk)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        def call(url='/',body=None,origin=serve.ORIGIN):
            conn=http.client.HTTPConnection(*server.server_address,timeout=5)
            try:
                conn.request('GET' if body is None else 'POST',url,body,{'Host':serve.ORIGIN[7:],'Origin':origin,'Content-Type':'application/json','Authorization':'Bearer THISISFAKE'})
                resp=conn.getresponse()
                return resp.status,resp.read()
            finally:conn.close()
        try:
            self.assertIn(b'deepseek-flash',call()[1])
            self.assertIn(b'"edition":"gpt"',call('/gpt')[1])
            self.assertEqual(call('/secret')[0],404)
            msg=json.dumps({'model':'deepseek-flash','messages':[{'role':'system','content':'x'},{'role':'user','content':'y'}]})
            with patch('serve.upstream',return_value=(200,b'{"ok":true}')) as fake:
                self.assertEqual(call('/api/generate',msg,'https://example.invalid')[0],403)
                self.assertEqual(call('/api/generate','{}')[0],400)
                self.assertEqual(call('/api/generate',msg),(200,b'{"ok":true}'))
                self.assertEqual(fake.call_count,1)
        finally:server.shutdown();server.server_close();thread.join()
    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'),'需要 FFmpeg')
    def test_rough(self):
        f=self.folder
        d=dict(revision='test',plan={'aspect':'16:9'},seconds=3,shots=[
            dict(id='S001',fingerprint='one',duration=1,line=''),
            dict(id='S002',fingerprint='two',duration=2,line='')])
        (f/'clips').mkdir()
        def media(src,dest):
            subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',src,str(dest)],check=True)
        def newclip(n,duration):
            media(f'testsrc2=size=320x180:rate=30:duration={duration}',f/f'clips/S00{n}.mp4')
        newclip(1,1)
        self.assertTrue(inventory(d,f)[1])
        newclip(2,1.5)
        self.assertIn('禁止补静帧',inventory(d,f)[1][0])
        newclip(2,2)
        media('anullsrc=r=48000:cl=stereo:d=3',f/'mix.wav')
        table,issues=inventory(d,f)
        self.assertFalse(issues)
        with self.assertRaises(Error):validate_takes(table,table)
        write(f/'takes.json',{k:{**v,'decision':'采用','note':'仅合成器测试，无真实内容'} for k,v in table.items()})
        res=cut(d,f,f/'final',180)
        path=f/'final/rough.mp4'
        self.assertEqual(sha(path),res['video'])
        self.assertAlmostEqual(float(stream(path,'video')['duration']),3.,places=2)
        newclip(2,3)
        with self.assertRaisesRegex(Error,'重审'):cut(d,f,f/'final',180)
if __name__=='__main__':unittest.main()
