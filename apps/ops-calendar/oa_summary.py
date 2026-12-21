"""从已发布的维修看板读两个 JSON 块，只返回日历可用的计数，不执行网页代码。"""
import datetime as dt, hashlib, json, re
from collections import Counter
from pathlib import Path

CITIES='深圳 广州 佛山 上海 苏州 北京 杭州 成都 重庆 武汉 长沙 西安'.split()
GROUPS={'上海苏州':['上海','苏州'],'广州佛山':['广州','佛山'],'广佛':['广州','佛山'],'成都重庆':['成都','重庆'],'长沙武汉':['长沙','武汉']}
def label(row):
    region=row['region'].removesuffix('区域')
    if region in CITIES:return region
    return next((c for c in GROUPS.get(region,[]) if row['site'].startswith(c)),None)
def extract(raw):
    def block(name):
        start='<script type="application/json" id="'+name+'">'
        assert raw.count(start)==1
        i=raw.index(start)+len(start)
        return json.loads(raw[i:raw.index('</script>',i)])
    dashboard=block('dashboard-data')
    rows=dashboard['records'];meta=dashboard['meta']
    orders=block('algorithm-data')['orders']
    byid={x['id']:x for x in orders}
    cutoff=meta['cutoff']
    dt.date.fromisoformat(cutoff)
    if not rows or len(rows)!=meta['records'] or len({x['id'] for x in rows})!=len(rows) or len(byid)!=len(orders) or set(byid)!={x['id'] for x in rows}:raise ValueError('原始记录与算法编号不匹配')
    names=['未定专项'];counts={c:Counter() for c in CITIES};missing=Counter()
    first=min(r['submitted'][:10] for r in rows)
    dt.date.fromisoformat(first)
    for r in rows:
        a=byid[r['id']]
        if a['nature']=='测试记录（排除）' or a.get('duplicate') or r.get('missingFromExport'):
            missing['exclude']+=1;continue
        city=label(r)
        if not city:
            missing['admin' if r['region']=='行政专用' else 'unmapped']+=1;continue
        cat=(a['items'][0]['category'] if a['items'] else '未定专项')
        if not isinstance(cat,str) or len(cat)>40 or not cat:raise ValueError('异常类别')
        if cat not in names:names.append(cat)
        for kind,d in enumerate([r['submitted'],r['closed'] if r['status']=='已完成' and r['result']=='同意' else None]):
            if not d:continue
            dt.date.fromisoformat(d[:10])
            if d[:10]<=cutoff:counts[city][(d[:10],names.index(cat),kind)]+=1
    result={'from':first[:7]+'-01','end':cutoff,'labels':names,'total':len(rows),'excluded':dict(missing),'cities':{}}
    for c,counter in counts.items():
        result['cities'][c]=[[day,cat,counter[day,cat,0],counter[day,cat,1]] for day,cat in sorted(set((day,i) for day,i,k in counter))]
    result['version']=hashlib.sha256(json.dumps(result,sort_keys=True).encode()).hexdigest()[:16]
    return result
if __name__=='__main__':
    base=Path(__file__).resolve().parent
    data=extract((base.parents[1]/'outputs/非医疗设备维修维保看板.html').read_text(encoding='utf8'))
    (base/'assets/oa.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(data['from'],data['end'],data['total'],data['excluded'],data['version'])
