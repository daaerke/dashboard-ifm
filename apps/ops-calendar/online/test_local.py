"""完全隔离的临时库，使用模拟员工，不连接钉钉或线上服务器。"""
import sys,tempfile,os,subprocess,json,threading
from pathlib import Path
from wsgiref.simple_server import make_server,WSGIRequestHandler
base=Path(__file__).resolve().parent
sys.path[:0]=[str(base/'dist'),str(base/'testsupport'),str(base.parent)]
class Silent(WSGIRequestHandler):
    def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as t:
    os.environ['OM_DATA']=t
    import om_router as r
    r.date=lambda:'2026-12-21 10:00'
    r.SID='test_local_session'
    def fake(env,start):
        if env.get('HTTP_ORIGIN')==url:env['HTTP_ORIGIN']=r.SITE
        return r.app(env,start)
    http=make_server('127.0.0.1',0,fake,handler_class=Silent)
    url='http://127.0.0.1:'+str(http.server_port)
    with r.tx(True) as db:
        s=r.load(db)
        for name in ['admin','user','other','co','mgr','off','pending']:
            k=r.ADMIN if name=='admin' else r.digest('test-'+name)
            r.add_identity(s,k,name,'0000')
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(r.digest(name),k,9999999999))
        r.persist(db,s,r.ADMIN,'test')
    thread=threading.Thread(target=http.serve_forever,daemon=True)
    thread.start()
    try:
        def call(path,token=None,p=None):
            from urllib import request,error
            h={'Content-Type':'application/json','X-OM':'1','Origin':url}
            if token:h['Cookie']=r.SID+'='+token
            try:
                with request.urlopen(request.Request(url+path,None if p is None else json.dumps(p).encode(),h)) as res:
                    return res.status,res.read()
            except error.HTTPError as e:return e.code,e.read()
        assert call('/calendar/state')[0]==call('/calendar/app.js')[0]==401
        assert call('/health')[1]==b'meddash-files-v1' and call('/session')[0] in (401,503)
        assert call('/calendar/app.js','user')[0]==403
        assert call('/calendar/sync','user',dict(actor=r.digest('test-user')[:12],request='12',op='member',data={}))[0]==403
        assert call('/calendar/health')[0]==200
        subprocess.run(['node','test_online.cjs',url],cwd=base,check=True)
        with r.tx() as db:
            s=r.load(db)
            assert len(s['logs'])==1 and len(s['tasks'])>20 and len(s['reports'])==2
            img=s['logs'][0]['photos'][0]
        assert call(img,'other')[0]==403 and call(img,'admin')[0]==200 and call(img)[0]==401
        other=json.loads(call('/calendar/state','other')[1])
        assert not other['logs'] and not other['briefs'] and set(other['oa']['cities'])=={'北京'}
        assert not other['shared']
        for n in ['off','user','mgr','other','pending']:
            x=json.loads(call('/calendar/state',n)[1])
            if n=='off':
                assert x['me']['role']=='office' and all(y['role'] not in r.OFFICE for y in x['members'])
                for target in ['co','off','admin']:
                    v=s['users'][r.digest('test-'+target) if target!='admin' else r.ADMIN]
                    assert call('/calendar/sync',n,dict(request='111',actor=x['me']['code'],op='member',data=dict(code=v['code'],role='office',name=v['name'],c='',before=v)))[0] in (400,403)
            if n=='mgr':
                assert len(x['reports'])==2-1 and not x['logs'] and not x['tasks']
                for op in ('member','log','publish','assign','visibility','submit','brief','review'):
                    assert call('/calendar/sync',n,dict(request='111',actor=x['me']['code'],op=op,data={}))[0]==403
        import copy
        sample=s['briefs'][0]
        assert s['reports'][0]['oa']==sample['oa']
        assert r.report_oa(s,'深圳','2026-11-01','2026-11-30')['count']==1
        assert r.report_oa(s,'深圳','2026-11-30','2026-12-06')['to']=='2026-11-30'
        assert r.report_oa(s,'深圳','2026-12-01','2026-12-06')['count'] is None
        assert r.report_oa(s,'深圳','2026-11-01','2026-11-30','不关联')['count'] is None
        s['oa']=copy.deepcopy(r.source(s))
        s['oa'].update(end='2026-12-21',version='fixture')
        s['oa']['cities']['深圳'].append(['2026-12-01',1,2,1])
        edit=copy.deepcopy(sample)
        edit.update(v=2,id='12345678',oa=r.report_oa(s,'深圳',sample['start'],sample['end']))
        r.save_brief(s,r.digest('test-user'),edit)
        assert s['briefs'][1]['oa']['count']==2 and s['briefs'][0]['oa']['count'] is None
        target=s['briefs'][1]
        assert target['visibility']=='区域内' and not r.scoped(s,r.digest('test-other'))['shared']
        def act(n,verb):
            key=r.digest('test-'+n)
            return r.change(s,key,dict(op='visibility',data={'id':target['id'],'before':target['visibility'],'round':target.get('round',0),'action':verb}))
        act('user','request')
        try:act('user','approve')
        except r.Fail as e:assert e.code==403
        else:raise AssertionError('区域负责人不应有审核权限')
        assert not r.scoped(s,r.digest('test-other'))['shared']
        act('user','cancel')
        act('user','request')
        act('off','approve')
        assert len(r.scoped(s,r.digest('test-other'))['shared'])==1
        act('off','unpublish')
        assert not r.scoped(s,r.digest('test-other'))['shared']
        print('跨区域隔离、按日计数、补齐与保留旧记录、撤回与禁止区域自行审核均通过')
        for op in ['member','review','submit']:
            assert call('/calendar/sync','co',dict(actor=r.digest('test-co')[:12],request='33',region='深圳',op=op,data={}))[0]==403
        print('权限隔离、未登录保护、原网关路由和照片权限均通过')
    finally:http.shutdown()
