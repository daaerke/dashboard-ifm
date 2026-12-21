"""工作日历与原附件网关分开鉴权，共用钉钉应用和回调地址。"""
import os, time, io, re, json, hmac, hashlib, secrets, sqlite3, base64, datetime as dt
from http.cookies import SimpleCookie
from urllib.parse import parse_qs, urlencode, quote
from pathlib import Path
from contextlib import contextmanager
import gateway as g

ROOT=Path(__file__).resolve().parent
DATA=Path(os.getenv('OM_DATA','/var/lib/meddash-calendar'))
SITE=g.BASE
PREFIX='/calendar/'
SID='__Host-om-user'
STATE='__Host-om-nonce'
ADMIN='__ADMIN_SHA__'
CITIES='深圳 广州 佛山 上海 苏州 北京 杭州 成都 重庆 武汉 长沙 西安'.split()
KINDS=['日常巡检','计划性维保','临时工作','主动预防','改善优化','协调支持']
STATES=['已完成','进行中','待协调']
def digest(s):return hashlib.sha256(s.encode()).hexdigest()
def encode(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def date():return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(' ',timespec='minutes')
def fresh():
    return dict(rev=0,tasks=[],logs=[],reports=[],drafts={},history=[],users={},pack=None)
@contextmanager
def tx(write=False):
    db=sqlite3.connect(DATA/'ops.db',timeout=12)
    try:
        if write:db.execute('BEGIN IMMEDIATE')
        yield db
        db.commit()
    finally:db.close()
def setup():
    DATA.mkdir(mode=0o700,exist_ok=True)
    (DATA/'images').mkdir(mode=0o700,exist_ok=True)
    with tx(True) as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,body TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,who TEXT,expires INTEGER);
        CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY,stamp TEXT,actor TEXT,action TEXT,reference TEXT);
        CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,actor TEXT,stamp INTEGER);
        ''')
        db.execute('INSERT OR IGNORE INTO state VALUES (1,?)',(encode(fresh()),))
def load(db):return json.loads(db.execute('SELECT body FROM state WHERE id=1').fetchone()[0])
def persist(db,s,key,op,ref=''):
    s['rev']+=1
    db.execute('UPDATE state SET body=? WHERE id=1',(encode(s),))
    db.execute('INSERT INTO audit(stamp,actor,action,reference) VALUES(?,?,?,?)',(date(),key,op,ref))
class Fail(Exception):
    def __init__(self,code,msg):self.code,self.msg=code,msg
def need(v,msg='参数不正确',code=400):
    if not v:raise Fail(code,msg)
def text(s,n=100,optional=False):
    need(isinstance(s,str) and len(s)<=n and (optional or s.strip()),'字段缺失或过长')
    return s.strip()
def ident(v):
    need(isinstance(v,str) and re.fullmatch(r'[0-9-]{1,48}',v))
    return v
def valid_day(v):
    need(type(v) is str and re.fullmatch(r'20\d\d-\d\d-\d\d',v))
    dt.date.fromisoformat(v)
    return v
def account(s,k):
    need(k in s['users'],'请重新登录',401)
    return s['users'][k]
def add_identity(s,k,nick,userid):
    if k not in s['users']:
        s['users'][k]=dict(nick=nick,name=nick,code=k[:12],tail=userid[-4:],c='',role='admin' if k==ADMIN else 'pending')
        return True
    return False
def allowed(v):need(v,'你没有此操作权限',403)
def team(s,c):
    users=[v for v in s['users'].values() if v['role'] in ('lead','member') and v['c']==c]
    users.sort(key=lambda u:(u['role']!='lead',u['name']))
    return [v['name'] for v in users] if users and users[0]['role']=='lead' else []
OFFICE=('admin','office')
READERS=(*OFFICE,'lead','member','manager')
def scoped(s,k):
    u=account(s,k)
    base=dict(me=u,rev=s['rev'])
    if u['role'] not in READERS:return base
    admin=u['role'] in OFFICE
    ok=lambda r:admin or r['c']==u['c']
    base.update(team={c:team(s,c) for c in CITIES if admin or c==u['c']},tasks=[t for t in s['tasks'] if ok(t)],
        logs=[r for r in s['logs'] if ok(r)],reports=[r for r in s['reports'] if ok(r)],
        drafts={x:v for x,v in s['drafts'].items() if u['role']=='lead' and x.startswith(u['c'])},
        history=s['history'] if admin else [],members=[m for m in s['users'].values() if u['role']=='admin' or (m['role'] not in OFFICE and not m.get('protected'))] if admin else [],pack=s['pack'] if admin else None)
    data=source(s)
    base.update(briefs=[x for x in s.get('briefs',[]) if ok(x)],oa={**data,'cities':data['cities'] if admin else {u['c']:data['cities'][u['c']]}})
    if u['role']=='manager':
        base.update(team={u['c']:[]},tasks=[],logs=[],reports=[x for x in base['reports'] if x['state'] in ('已提交','已通过')])
        base['briefs']=[{a:v for a,v in b.items() if a not in ('writer','feedback','reviewer')} for b in base['briefs'] if b.get('visibility','区域内') not in ('已退回','已撤下')]
    base['shared']=[public_copy(b) for b in s.get('briefs',[]) if b.get('visibility')=='全国公开']
    return base
def same(a,b):need(a==b,'此记录已被更新，请先刷新核对，系统未覆盖原记录。',409)
def find(rows,id):return next((r for r in rows if r['id']==id),None)
def month_free(s,c,m):
    need(not any(r['m']==m and r['c']==c and r['state'] in ['已提交','已通过'] for r in s['reports']),'本月已提交，须先退回。',409)
def checkpack(p):
    need(type(p) is dict and p.get('_app')=='zhuozheng-om-calendar-v2' and len(encode(p))<300000)
    for i in range(1,13):
        keys=p['months'][str(i)]['selected']
        need(type(keys) is list and len(keys)<=150)
        for key in keys:
            t=p['specs'][text(key)];need(t['id']==key);text(t['name'],160)
def photo(v,c):
    prefix=PREFIX+'img/'+c.encode().hex()+'/'
    if isinstance(v,str) and v.startswith(prefix):
        need(re.fullmatch('[0-9a-f]{64}',v[len(prefix):]) and (DATA/'images'/v[len(prefix):]).is_file())
        return v
    need(isinstance(v,str) and v.startswith('data:image/jpeg;base64,') and len(v)<3500000,'照片无效或过大')
    data=base64.b64decode(v.split(',',1)[1],validate=True)
    need(data[:3]==b'\xff\xd8\xff' and data[-2:]==b'\xff\xd9','仅支持 JPEG 照片')
    h=hashlib.sha256(c.encode()+data).hexdigest()
    dest=DATA/'images'/h
    if not dest.exists():
        tmp=dest.with_suffix('.part')
        tmp.write_bytes(data);tmp.replace(dest)
    return prefix+h
def change(s,k,p):
    u=account(s,k);admin=u['role'] in OFFICE;lead=u['role']=='lead'
    allowed(admin or lead or u['role']=='member')
    op=p['op'];a=p['data']
    if op=='brief':return save_brief(s,k,a)
    if op=='visibility':return moderate(s,u,a)
    if op=='member':
        allowed(admin)
        who=next((w for w,v in s['users'].items() if v['code']==a['code']),None)
        need(who and who!=ADMIN,'管理员不能通过此入口变更')
        v=s['users'][who]
        same({i:v.get(i) for i in ('role','c','code','name')},{i:a['before'].get(i) for i in ('role','c','code','name')})
        role=a['role'];c=a['c'];name=text(a['name'],32)
        allowed(k==ADMIN or (v['role'] not in OFFICE and not v.get('protected') and role!='office'))
        need(role in ('lead','member','manager','office','disabled'))
        v['protected']=role=='office' or (role=='disabled' and v.get('protected',False))
        if role in ('office','disabled'):c=''
        else:need(c in CITIES)
        need(all(x['name']!=name for w,x in s['users'].items() if w!=who and x['role'] not in ('pending','disabled')),'已有同名成员，请用唯一姓名或工号后缀')
        if role=='member':need(any(w!=who and x['c']==c and x['role']=='lead' for w,x in s['users'].items()),'请先指定该区域的负责人')
        if role=='lead':
            for x in s['users'].values():
                if x['c']==c and x['role']=='lead':x['role']='member'
        oldname=v['name'];oldc=v['c']
        v.update(role=role,c=c,name=name)
        for t in s['tasks']:
            if t['c']==oldc and t['owner']==oldname and oldc:
                t['owner']=name if c==oldc and role in ('lead','member') else (team(s,oldc) or ['待分配'])[0]
            if t['c']==c and t['owner']=='待分配' and role=='lead':t['owner']=name
        return v['code']+' / '+c+' / '+role
    if op=='publish':
        rows=a['tasks'];need(type(rows) is list and 0<len(rows)<=2400)
        made=[];regions=set();months=set()
        for v in rows:
            c=v['c'];m=v['m']
            allowed(c in CITIES and (admin or c==u['c']))
            month_free(s,c,m)
            need(valid_day(v['due'])[:7]==m)
            title=text(v['name'],160);key=text(v['key'],160)
            need(not any((x['id']==v['id'] or (x['c']==c and x['m']==m and (x['key']==key or x['name']==title))) for x in s['tasks']),'任务已变动，刷新后重试。',409)
            members=team(s,c)
            if not admin:allowed(v['group']=='区域自建' and (lead or v['owner']==u['name']))
            owner=v.get('owner') or (members or ['待分配'])[0]
            need(owner in (members or ['待分配']))
            s['tasks'].append(dict(id=ident(v['id']),c=c,m=m,name=title,key=key,owner=owner,group=text(v['group'],50),desc=text(v['desc'],5000,True),due=v['due']))
            made.append(v['id']);regions.add(c);months.add(m)
        need(len(months)==1)
        if a.get('pack') is not None:
            allowed(admin);checkpack(a['pack']);s['pack']=a['pack']
        s['history'].append(dict(time=date(),targets=sorted(regions),m=m,label=text(a['label'],160),count=len(made)))
        return m+'/'+str(len(made))
    if op=='assign':
        t=find(s['tasks'],a['id']);need(t)
        allowed(admin or (lead and u['c']==t['c']))
        month_free(s,t['c'],t['m']);same(t['owner'],a['before'])
        need(a['owner'] in team(s,t['c']))
        t['owner']=a['owner'];return t['id']
    if op=='review':
        allowed(admin)
        r=find(s['reports'],a['id']);need(r);same(r['state'],'已提交')
        state=a['state'];need(state in ('已通过','已退回'))
        r.update(state=state,reason=text(a['reason'],5000,state=='已通过'),reviewed=date())
        return r['id']+'/'+state
    c=u['c'];allowed(not admin and c in CITIES and team(s,c) and p.get('region')==c)
    if op=='log':
        d=valid_day(a['d']);m=d[:7];month_free(s,c,m);need(d<=date()[:10])
        rid=ident(a['id']);old=find(s['logs'],rid)
        if old:allowed(old['author']==k[:12] and old['c']==c and old['d'][:7]==m)
        same(old and old['version'],p.get('before'))
        if a['t']:
            t=find(s['tasks'],a['t']);allowed(t and t['c']==c and t['m']==m)
        need(a['type'] in KINDS and a['state'] in STATES and type(a['sites']) is list and 0<len(a['sites'])<=50)
        need(type(a['co']) is list and all(v in team(s,c) and v!=u['name'] for v in a['co']))
        need(type(a['photos']) is list and len(a['photos'])<=6)
        entry=dict(id=rid,c=c,t=text(a['t'],48,True),d=d,title=text(a['title'],180),summary=text(a['summary'],8000),
            who=u['name'],author=k[:12],version=secrets.token_hex(12),sites=[text(x,180) for x in a['sites']],co=a['co'],
            time=date(),type=a['type'],state=a['state'],photos=[photo(x,c) for x in a['photos']])
        if old:old.update(entry)
        else:s['logs'].append(entry)
        return rid
    allowed(lead and op in ('draft','submit'))
    m=a['m'];valid_day(m+'-01');month_free(s,c,m)
    summary=dict(sum=text(a['sum'],8000,op=='draft'),plan=text(a['plan'],8000,True))
    same(s['drafts'].get(c+m),p.get('before'))
    s['drafts'][c+m]=summary
    if op=='draft':return c+m
    rows=sorted([x for x in s['logs'] if x['c']==c and x['d'].startswith(m)],key=lambda x:(x['d'],x['time']),reverse=True)
    need(rows,'本月暂无工作记录')
    tasks=[]
    for t in s['tasks']:
        if t['c']!=c or t['m']!=m:continue
        events=[x['state'] for x in rows if x['t']==t['id']]
        tasks.append(dict(title=t['name'],state='已完成' if '已完成' in events else (events or ['待处理'])[0]))
    same(sorted(x['version'] for x in rows),sorted(a['versions']))
    same(tasks,a['tasks'])
    v=1+sum(x['m']==m and x['c']==c for x in s['reports'])
    s['reports'].append(dict(id=ident(a['id']),c=c,m=m,state='已提交',v=v,time=date(),who=u['name'],oa=report_oa(s,c,m+'-01',m+'-'+str(monthlib.monthrange(int(m[:4]),int(m[5:]))[1])),n=sum(t['state']=='已完成' for t in tasks),b=len(tasks),rows=rows,tasks=tasks,**summary))
    return a['id']
