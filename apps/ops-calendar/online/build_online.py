from pathlib import Path
import shutil,re,hashlib,json,subprocess,sys,base64,lzma,io,tarfile
root=Path(__file__).resolve().parent
base=root.parent
dst=root/'dist'
dst.mkdir(exist_ok=True)
def read(x):return x.read_text(encoding='utf8')
def save(n,s):(dst/n).write_bytes(s.encode('utf8'))
def patch(s,a,b):
    assert s.count(a)==1,a[:45]
    return s.replace(a,b)
import os
sys.path.insert(0,str(base))
from assemble import assemble
src,source_oa,admin_id=assemble(base)
save("oa.json",source_oa)
save('om_oa.py',read(base/'oa_summary.py'))
html,js=src.split("<script>'use strict';",1)
js,license=js.split('</script>',1)
# 独立线上入口，不执行演示种子、旧版本机存储和角色切换。
body=html.replace('</head>','''<style>
#signin{max-width:400px;margin:15vh auto;padding:30px;text-align:center}
#signin h1{font-size:24px;margin:20px auto 4px}
#signin a,#signin button{margin:18px auto 0;padding:12px;border-radius:9px;text-decoration:none}
#signin [hidden]{display:none}#signin a:not([hidden]){display:block}
.areaLine button,.history{white-space:normal;overflow-wrap:anywhere}
header>.row:last-child{margin-left:auto}
@media(max-width:850px){.admin .mobilebar button:nth-last-child(2){display:flex}.admin .mobilebar button{font-size:11px}}
</style></head>''')
logo=re.search(r"logo='(data:image/png;base64,[^']+)'",js)[1]
body+='''<div class="card" id="signin"><img width="150" src="'''+logo+'''"><h1>区域运维工作日历</h1><p id="message">正在检查登录状态…</p>
<a hidden href="/calendar/login" class="primary" id="auth">使用钉钉登录</a>
<a hidden href="/calendar/" id="retry">刷新状态</a><button hidden id="quit">退出登录</button></div><script src="/calendar/boot.js"></script>'''+license
save('om.html',body)
save('boot.js',read(root/'boot.js'))
js=js[:js.index('function seed(')]+js[js.index('function toast('):]
js=js[:js.index('function storeState(')]+read(root/'cloud.js')+'\n'+js[js.index('const monbar='):]
js=js[:js.index('function teamView()')]+'function teamView(){return cloudTeam()}\n'+js[js.index('const bundledOA='):]
js=js[:js.index('function dataTools()')]+js[js.index('function download('):]
js=js[:js.index('function validReport(')]+'''async function importFile(id,f){
 if(id!=='packageFile'||!admin)return
 try{let data=JSON.parse(await f.text())
 if(!validPack(data))throw Error()
 packDraft=data;$('checklist').innerHTML=listPack();toast('已读取任务包，请确认下发')
 }catch{toast('任务包格式不匹配')}
}
'''+js[js.index('function dispatch('):]
js=patch(js,'function dispatch(a,id,el){','function dispatch(a,id,el){\n if(cloudAction(a,id))return')
js=patch(js,'</nav></div>' + chr(96)+'\n}', '</nav></div>'+chr(96)+'\n cloudRender()\n}')
js=patch(js,"['data','数据管理','Database']","")
js=patch(js,"const people=c=>S.team[c],leader=c=>people(c)[0],isLead=()=>user===leader(city)","const people=c=>S.team[c]||[],leader=c=>people(c)[0]||'待分配',isLead=()=>cloudMe.role==='lead'")
js=patch(js,"const switcher=()=>"+chr(96)+js.split('const switcher=()=>'+chr(96))[1].split('\n')[0],"const switcher=()=>''")
js=patch(js,"function go(to){page=to;","function go(to){dirty=false;page=to;")
js=patch(js,"modal.scrollTop=0","modal.scrollTop=0;cloudRender()")
js=patch(js,"r.who===user","r.author===cloudMe.code")
js=js.replace("v?btn('exportReport'", "false?btn('exportReport'")
js=js.replace("teamView():dataView()","teamView():cloudTeam()")
js=js.replace("'演示数据'","'云端'").replace('本机试用版','工作日历').replace('数据仅保存在当前浏览器','已连接服务器')
js=js.replace("btn('switch','切换至此区域','ArrowRight','primary',c)","btn('close','关闭')")
js=js.replace("(!external?btn('exportReport','导出月报包','Download','soft',r.id):'')","''")
js=js.replace("const areaSelect=selector('area',cities.map(c=>[c,c+'区域']),city)","const areaSelect=''")
js=patch(js,'commit(()=>Object.assign(r,{state:', 'commit(()=>Object.assign(byReport(id),{state:')
body=body.replace('</style></head>',""".shareList summary{font-size:16px;font-weight:600;cursor:pointer}.shareList[open] summary{margin-bottom:12px}
.shareList .taskrow small,.taskrow strong,.taskrow small{overflow-wrap:anywhere}
.shareList .taskrow,.stack .taskrow{min-width:0}dialog footer{flex-wrap:wrap}
@media(max-width:850px){.shell.reader .mobilebar{display:flex;justify-content:center}.shell.reader .mobilebar button{flex:1;max-width:180px}}
</style></head>""")
js=patch(js,'const nav=admin?navA:navR,',"const nav=managerView()?[['studio','成果中心','BookOpen']]:admin?navA:navR,")
js=patch(js,"admin?'admin':'reg'","admin?'admin':managerView()?'reg reader':'reg'")
js=patch(js,"admin?'综合行政':'区域运维'","admin?roleNames[cloudMe.role]:managerView()?'区域管理者':'区域运维'")
js=patch(js,"跟踪各区域的任务进度、改善记录与月报提交情况')+","跟踪各区域的任务进度、改善记录与月报提交情况')+approvalReminders()+")
js=patch(js,"function studio(){","function studio(){\n if(managerView())return managerStudio()")
js=patch(js,"<div class=\"workStudio\">","${sharedPanel()}<div class=\"workStudio\">")
js=patch(js,"stale?'OA 已更新':b.oa.pending?'待补齐':'已保存'","visibility(b)+(stale?' · OA 已更新':b.oa.pending?' · 待补齐':'')")
js=patch(js,"function viewBrief(b,saved){","function viewBrief(b,saved,shared=false){")
js=patch(js,"let allow=saved&&","let allow=saved&&!shared&&!managerView()&&ownBrief(b)&&")
js=patch(js,"dialog(saved?'已保存快报","dialog(shared?'全国公开 · '+b.c+'区域':saved?'已保存快报")
js=patch(js,"${allow?'<p class=", "${saved&&!shared?shareHeader(b):''}${allow?'<p class=")
js=patch(js,"(saved?(allow?btn('supplement'", "(saved?(shared?'':shareButtons(b))+(allow?btn('supplement'")
js=patch(js,"const n=oaSlice(b.c,b.start,b.end,b.category)", "const n=shared?null:oaSlice(b.c,b.start,b.end,b.category)")
js=patch(js,"function cloudTeam()",read(root/'sharing.js')+'\nfunction cloudTeam()')
js=patch(js,"function go(to){dirty=false;", "function go(to){if(managerView())to='studio';dirty=false;")
body=body.replace('<head>','<head><link rel="icon" href="data:,">')
save('om.html',body)
assert 'function studio()' in js and 'function monthlyPDF(' in js and 'const bundledOA=null' in js
save('om.js',"'use strict';\n"+js)
server=(read(root/'om_router.py')+'\n'+read(root/'briefs.pyfrag')+'\n'+read(root/'http.pyfrag')).replace('__ADMIN_SHA__',admin_id)
save('om_router.py',server)
compile(server,'om_router.py','exec')
for f in ['boot.js','om.js']:subprocess.run(['node','--check',str(dst/f)],check=True)
files=['om_router.py','om.js','boot.js','om.html','oa.json','om_oa.py']
print([ (f,(dst/f).stat().st_size) for f in files])
print('estimated',len(base64.b64encode(lzma.compress(b''.join((dst/f).read_bytes() for f in files)))))