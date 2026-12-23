"""本机模拟钉钉回调。使用隔离临时库和模拟接口，不放宽线上凭证检查。"""
from pathlib import Path
import sys,tempfile,os,io
from urllib.parse import urlencode
base=Path(__file__).resolve().parent
sys.path[:0]=[str(base/'dist'),str(base/'testsupport'),str(base.parent)]
with tempfile.TemporaryDirectory() as t:
    os.environ['OM_DATA']=t
    import om_router as r
    r.date=lambda:'2026-12-21 10:00'
    r.g.SECRET='local-fixture'
    def simulate(path,q='',cookie='',method='GET',origin=''):
        info={}
        def start(status,headers):info.update(code=int(status[:3]),headers=headers)
        body=b''.join(r.app(dict(PATH_INFO=path,QUERY_STRING=q,HTTP_COOKIE=cookie,REQUEST_METHOD=method,HTTP_ORIGIN=origin),start))
        return info['code'],dict(info['headers']),[v for k,v in info['headers'] if k=='Set-Cookie'],body
    def authorize(corp,contact=0,uid='internal-fixture'):
        def fake(url,data=None,token=None):
            if url.endswith('userAccessToken'):return dict(corpId=corp,accessToken='x')
            if url.endswith('users/me'):return dict(unionId='uid',nick='test')
            if url.endswith('accessToken'):return dict(accessToken='t')
            return dict(result=dict(userid=uid,contact_type=contact),errcode=0)
        r.g.api=fake
        code,h,c,b=simulate('/calendar/login')
        assert code==303 and 'scope=openid%20corpid' in h['Location']
        cookie=c[0].split(';')[0]
        query=urlencode({'authCode':'test','state':cookie.split('=',1)[1]})
        assert simulate('/auth/callback',query,'')[0]==403
        a=simulate('/auth/callback',query,cookie)
        assert simulate('/auth/callback',query,cookie)[0]==403
        return a
    assert authorize('other')[0]==403
    assert authorize(r.g.CORP,1)[0]==403
    code,h,c,body=authorize(r.g.CORP)
    assert code==303 and h['Location']=='/calendar/'
    assert all('Secure' in i and 'HttpOnly' in i for i in c)
    assert b'pending' in simulate('/calendar/state','',c[-1].split(';')[0])[-1]
    assert simulate('/calendar/sync',method='POST',origin='https://elsewhere.invalid')[0]==403
    assert simulate('/auth/start')[0]==302
    print('PASS: separate callback, enterprise membership, one-time state, private cookie, anonymous and cross-origin denial')
