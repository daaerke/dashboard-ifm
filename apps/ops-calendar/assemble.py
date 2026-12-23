"""组合日历页面。默认使用合成数据，正式构建从仓库外加载输入文件。"""
import base64
import json
import os
import re
from pathlib import Path
from oa_summary import CITIES, extract

def compact(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':')).replace('</','<\\/')

def demo_dashboard():
    record = dict(id='example', region='深圳区域', site='深圳示例点',
                  submitted='2026-11-02', closed='2026-11-04', status='已完成', result='同意')
    order = dict(id='example', nature='故障维修需求', items=[dict(category='空调通风')])
    blocks = {'dashboard-data':dict(meta=dict(cutoff='2026-11-30',records=1),records=[record]),
              'algorithm-data':dict(orders=[order])}
    return ''.join(f'<script type="application/json" id="{key}">{compact(value)}</script>'
                   for key,value in blocks.items())

def demo_tasks():
    pack = dict(_v=2, _app='zhuozheng-om-calendar-v2',
                specs={'demo':dict(id='demo',name='巡检示例',desc='本地测试')},
                months={str(i):dict(selected=['demo']) for i in range(1,13)})
    fixed=[dict(id='fixed',title='例行检查',items=[f'模拟项目 {n+1}' for n in range(20)])]
    return dict(pack=pack, fixed=fixed, sites={c:[c+'示例点'] for c in CITIES})

def assemble(root):
    def read(name):
        return (root/name).read_text(encoding='utf-8')
    private=os.getenv('OM_INPUT_DIR')
    if private:
        folder=Path(private).resolve()
        if folder==root or root in folder.parents:
            raise ValueError('正式输入目录必须位于仓库外')
        tasks=json.loads((folder/'source.json').read_text(encoding='utf-8-sig'))
        oa=json.loads((folder/'oa.json').read_text(encoding='utf-8-sig'))
        admin=os.environ['OM_ADMIN_SHA']
        if not re.fullmatch('[a-f0-9]{64}',admin) or admin=='0'*64:
            raise ValueError('管理员配置无效')
        if set(tasks['sites'])!=set(CITIES) or set(oa['cities'])!=set(CITIES):
            raise ValueError('数据覆盖城市不匹配')
    else:
        tasks,oa,admin=demo_tasks(),extract(demo_dashboard()),'0'*64
    css=read('style.css')
    mobile=css.split('@media(max-width:850px){')[1].split('@media(max-width:670px){')
    css+='\n@media(min-width:851px){body:has(#app.phone){'+mobile[0].rstrip()[:-1]+mobile[1].split('@media print')[0].rstrip()[:-1]+'}}\n'+read('extras.css')+'\n'+read('studio.css')
    js='\n'.join(read(f+'.js') for f in ['base','views','studio','output','forms','actions'])
    logo=base64.b64encode((root/'online/brand.png').read_bytes()).decode()
    doc=read('index.html.in').replace('/*STYLE*/',css).replace('/*APP*/',js)
    doc=doc.replace('__OA__','null').replace('__DATA__',compact(tasks)).replace('__ICONS__',read('assets/icons.json'))
    doc=doc.replace('__LOGO__',logo).replace('__LICENSE__',read('assets/lucide-license.txt').replace('--','—'))
    return doc,compact(oa),admin
