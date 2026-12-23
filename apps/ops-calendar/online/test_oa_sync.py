"""本地验证后台轮询、更新及异常回退。只写临时数据库。"""
import os,sys,tempfile,io,json,threading
from pathlib import Path
from unittest.mock import patch
base=Path(__file__).resolve().parent
sys.path[:0]=[str(base/'dist'),str(base/'testsupport'),str(base.parent)]
with tempfile.TemporaryDirectory() as tmp:
    os.environ['OM_DATA']=tmp
    import om_router as r
    r.date=lambda:'2026-12-21 10:00'
    from assemble import demo_dashboard
    raw=demo_dashboard()
    snap=r.extract(raw)
    assert snap==r.OA_DEFAULT
    def future(name,make):
        global raw
        old='<script type="application/json" id="'+name+'">'
        a=raw.index(old)+len(old)
        b=raw.index('</script>',a)
        data=json.loads(raw[a:b])
        make(data)
        raw=raw[:a]+json.dumps(data,ensure_ascii=False)+raw[b:]
    def addone(data):
        data['meta'].update(cutoff='2026-12-01',records=snap['total']+1)
        data['records'].append(dict(id='demo-1',region='深圳区域',site='深圳模拟',submitted='2026-12-01',closed='2026-12-01',status='已完成',result='同意'))
    future('dashboard-data',addone)
    future('algorithm-data',lambda d:d['orders'].append(dict(id='demo-1',nature='故障维修需求',items=[dict(category='空调通风')])))
    class Local:
        def open(self,req,timeout):
            assert req.full_url=='https://meddashview.online/db-fa/latest.html'
            resp=io.BytesIO(raw.encode())
            resp.headers={'ETag':'mock'}
            return resp
    with patch.object(r.urllib.request,'build_opener',return_value=Local()):
        r.pull_oa()
        with r.tx() as db:
            s=r.load(db)
            assert r.report_oa(s,'深圳','2026-11-30','2026-12-06','空调通风')['to']=='2026-12-01'
            assert r.report_oa(s,'深圳','2026-12-01','2026-12-01','空调通风')['closed']==1
        r.pull_oa()
        raw=demo_dashboard()
        r.pull_oa()
        raw='wrong'
        r.pull_oa()
        with r.tx() as db:assert r.load(db)==s
    with patch.dict(os.environ,{'OM_DATA':''}),patch.object(threading,'Thread') as th:
        r.schedule_oa();r.schedule_oa()
        assert th.call_count==1
    print('模拟新快照导入、重复读取、旧快照和异常页面保护、六小时内不重复启动均通过')
