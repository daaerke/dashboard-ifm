from pathlib import Path
from urllib.parse import urlparse,parse_qs
import subprocess,hashlib
base=Path(__file__).resolve().parent
host='https://files.meddashview.online'
def probe(p):
    return subprocess.check_output(['curl.exe','-sS','--max-time','19','--retry','1','-D','-',host+p])
for p,name in [('/calendar/','om.html'),('/calendar/boot.js','boot.js'),('/calendar/health',None),('/calendar/state',None),('/calendar/app.js',None),('/calendar/login',None),('/session',None),('/health',None)]:
    raw=probe(p)
    status,body=raw.rsplit(b'\r\n\r\n',1)
    code=int(status.split(b'HTTP/')[-1].split()[1])
    result=code
    if name:
        assert body==(base/'dist'/name).read_bytes()
        result=str(code)+' verified '+hashlib.sha256(body).hexdigest()[:12]
    elif p.endswith('login'):
        u=urlparse(next(h.split(': ',1)[1] for h in status.decode().splitlines() if h.lower().startswith('location:')))
        q=parse_qs(u.query)
        assert u.netloc=='login.dingtalk.com' and q['redirect_uri'][0]==host+'/auth/callback' and 'corpid' in q['scope'][0] and q['state'][0].startswith('om-')
        result=str(code)+' DingTalk verified'
    elif p.endswith('health'):result=str(code)+' '+body.decode()[:48]
    else:assert code==401
    print(p,result,flush=True)
