/* 月报与快报使用相同的 OA 统计口径。无交集时只显示覆盖提示。 */
const bundledOA=__OA__
const oaSource=()=>S.oa||bundledOA
function oaSlice(c,start,end,category=''){
 const o=oaSource(),none={scope:category||'全部工单',cut:o?.end||'',version:o?.version||'',count:null,closed:null,from:'',to:'',pending:true}
 if(category==='不关联')return {...none,pending:false,status:'专项未关联 OA 分类，仅展示工作日历记录'}
 if(!o?.cities?.[c])return {...none,status:'暂无该区域 OA 快照'}
 const from=start>o.from?start:o.from,to=end<o.end?end:o.end
 if(from>to)return {...none,status:end<o.from?'所选日期早于 OA 记录范围':'OA 待同步 · 已更新至 '+o.end}
 if(category&&!o.labels.includes(category))return {...none,status:'该专项尚无可核对的 OA 分类'}
 const rows=o.cities[c].filter(([d,i])=>d>=from&&d<=to&&(!category||o.labels[i]===category))
 const pending=from>start||to<end
 return {...none,from,to,count:rows.reduce((s,r)=>s+r[2],0),closed:rows.reduce((s,r)=>s+r[3],0),pending,
 status:(pending?'部分覆盖 · ':'已覆盖 · ')+from+' 至 '+to+(to<end?'，其余日期待同步':from>start?'，更早日期无数据':'')}
}
function oaChanged(old,n){
 return old&&n.count!==null&&n.version!==old.version&&n.to>=(old.to||'')&&(!old.from||n.from<=old.from)&&['from','to','count','closed'].some(k=>old[k]!==n[k])
}
function updatePDFButton(r){
 return r&&oaChanged(r.oa,oaSlice(r.c,r.m+'-01',boundMonth(r.m)))?btn('pdfNow','另存最新 OA 版 PDF','Download','soft',r.id):''
}
const oaLine=o=>o.count===null?o.status:`OA ${o.scope} · ${o.status}\n报修 ${o.count} 单，审批同意并完结 ${o.closed} 单`
const oaPanel=o=>`<div class="oaBlock"><div class="row"><b>OA 维修工单</b>${tag(o.count==null?'—':o.scope,o.pending?'orange':'blue')}</div>${o.count==null?'':`<div class="oaTotals"><div><small>按提交日 · 报修</small><b>${o.count} 单</b></div><div><small>按完结日 · 审批同意</small><b>${o.closed} 单</b></div></div>`}<p>${esc(o.status)}</p><small>按诊所城市汇总，未拆分的历史区域按网点定位。与日历记录分列，不相加。${o.count!==null?' 快照截至 '+esc(o.cut)+'。':''}</small></div>`
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)
const boundMonth=m=>m+'-'+pad(last(m))
const briefModes=['周度','月度','专项','自定义']
let draftBrief=null,activeBrief=null,generatedUrl='',busyOutput=false
function studio(){
 let c=city,ms=month+'-01',me=boundMonth(month),r=latest(c)
 let history=(S.briefs||[]).filter(b=>b.c===c&&b.start<=me&&b.end>=ms).slice().reverse()
 let submitted=S.reports.filter(x=>x.c===c&&x.m===month).reverse()
 let own=logs(c).filter(x=>admin||x.who===user||x.co.includes(user))
 return head('成果中心',admin?selector('studioCity',cities.map(c=>[c,c+'区域']),city):'')+
 `<div class="workStudio"><div class="studioIntro"><div>${ico('Send',24)}<h2>区域运维快报</h2><p>选取工作亮点，生成长图和钉钉群文案。</p></div><div class="briefModes">${briefModes.map(k=>btn('compose',k+(k==='自定义'?'':'快报'),'','soft',k)).join('')}</div></div>
 <div class="card"><div class="ph"><h2>工作月报</h2>${tag(r?r.state:'未提交',r?stateTone(r.state):'gray')}</div><p>${c}区域 · ${monthTitle(month)}　${r?'第 '+r.v+' 版':'可查看已记录的工作'}</p>
 <div class="row">${r?btn('pdf','下载月报 PDF','Download','primary',r.id):!admin?btn('pdf','下载草稿 PDF','Download','primary','draft'):''}${updatePDFButton(r)}${btn('go',admin?'月报评审':'填写月报','FileText','soft','reports')}</div></div></div>
 <div class="studioGrid"><div class="stack">${panel('快报记录',history.map(b=>{
 let fresh=oaSlice(c,b.start,b.end,b.category),stale=oaChanged(b.oa,fresh)
 return `<button class="taskrow" data-a="pastBrief" data-id="${b.id}"><span class="symbol">${ico('FileText')}</span><div><strong>${esc(b.title)}</strong><small>${b.start} 至 ${b.end} · 第 ${b.v} 版 · ${esc(b.who)}</small></div>${tag(stale?'OA 已更新':b.oa.pending?'待补齐':'已保存',stale?'green':b.oa.pending?'orange':'gray')}${ico('ChevronRight')}</button>`
 }).join('')||empty('生成快报后，可在这里保存版本并补齐 OA'))}
 ${panel(admin?'区域工作足迹':'我的工作足迹',feed(own),tag(own.length+' 条'))}</div><div class="stack">${panel('本月数据范围',oaPanel(oaSlice(c,ms,me)))}${panel('月报版本',submitted.map(x=>btn('review','第 '+x.v+' 版 · '+x.time+' · '+x.state,'History','history',x.id)).join('')||empty('暂无已提交的月报'))}</div></div>`
}
function startBrief(k){
 let start=month+'-01',end=boundMonth(month),anchor=month===today().slice(0,7)?today():end
 if(k==='周度'){start=addDays(anchor,-((new Date(anchor).getUTCDay()+6)%7));end=addDays(start,6)}
 draftBrief={c:city,k,start,end,anchor,topic:'',category:k==='专项'?'不关联':'',task:'',title:city+'区域运维'+(k==='自定义'?'':k)+'快报'}
 rangeDialog()
}
function rangeDialog(){
 let b=draftBrief
 dialog('制作'+(b.k==='自定义'?'自定义':b.k)+'快报',`<div class="row">${tag(b.c+'区域')}${tag('工作日历 + OA','blue')}</div>
 ${b.k==='周度'?input('anchor','选择周内任意一天（周一至周日）',b.anchor,'date'):b.k==='月度'?input('bmonth','快报月份',b.start.slice(0,7),'month'):`<div class="two">${input('bstart','开始日期',b.start,'date')}${input('bend','结束日期',b.end,'date')}</div>`}
 ${b.k==='专项'?`${input('topic','专项主题',b.topic,'text','例如：冬季空调巡检')}${selectField('matchTask','工作日历任务',[['','手动选择相关记录'],...jobs(b.c,b.start.slice(0,7)).map(t=>[t.id,t.name])],b.task)}
 ${selectField('category','OA 统计范围',['不关联',...(oaSource()?.labels||[]).filter(k=>k!=='未定专项')],b.category)}
 <p>仅统计指定期间和类别的工单，用作同类问题背景，不认定由本专项解决。</p>`:''}
 <div id="oaScope"></div><div class="ph"><h3>精选工作 · 最多 6 条</h3>${btn('clearPick','清空','','link')}</div><div id="options"></div>`,btn('close','取消')+btn('editBrief','编辑文案','ArrowRight','primary'))
 refreshRange()
}
function refreshRange(){
 const b=draftBrief
 if(b.k==='周度'){
  b.anchor=val('anchor');if(!b.anchor)return
  b.start=addDays(b.anchor,-((new Date(b.anchor).getUTCDay()+6)%7));b.end=addDays(b.start,6)
 }else if(b.k==='月度'){let m=val('bmonth');if(!m)return;b.start=m+'-01';b.end=boundMonth(m)}
 else{b.start=val('bstart');b.end=val('bend')}
 if(b.k==='专项'){b.topic=val('topic');b.category=val('category');b.task=val('matchTask')}
 if(!b.start||!b.end||b.start>b.end){$('oaScope').innerHTML='请核对日期范围';$('options').innerHTML='';return}
 if(b.k==='专项'){
  const opts=S.tasks.filter(t=>t.c===b.c&&t.m>=b.start.slice(0,7)&&t.m<=b.end.slice(0,7))
  if(!opts.some(t=>t.id===b.task))b.task=''
  $('matchTask').replaceChildren(new Option('手动选择相关记录',''),...opts.map(t=>new Option(t.m+' · '+t.name,t.id,false,t.id===b.task)))
 }
 b.oa=oaSlice(b.c,b.start,b.end,b.category)
 let list=S.logs.filter(x=>x.c===b.c&&x.d>=b.start&&x.d<=b.end&&(!b.task||b.task===x.t))
 list.sort((a,z)=>Number(improvements(z))-Number(improvements(a))||z.d.localeCompare(a.d))
 let checked=b.rows?b.rows.map(x=>x.id):b.k==='专项'&&!b.task?[]:list.slice(0,3).map(x=>x.id)
 $('oaScope').innerHTML=`<div class="period">${b.start} 至 ${b.end} · 日历 ${list.length} 条</div>`+oaPanel(b.oa)
 $('options').innerHTML=list.length?boxes('selectedLogs',list.map(x=>[x.id,x.d.slice(5)+' · '+x.title+' · '+x.state]),checked):empty('没有匹配的工作，可选择其他日期或使用已覆盖的 OA 数据')
}
function editBrief(reopen=false){
 const b=draftBrief
 if(!reopen){
  refreshRangeWithoutReset()
  if(!b.start||!b.end||b.start>b.end||b.start>today())return toast('请核对日期，不可为未来时段')
  if(b.k==='专项'&&!b.topic)return toast('请填写专项主题')
  const ids=$('selectedLogs')?choices('selectedLogs'):[]
  if(ids.length>6)return toast('快报最多选择 6 条重点工作')
  if(!ids.length&&!(b.oa.count>0||b.oa.closed>0))return toast('请选择工作记录，当前没有可展示的 OA 工单')
  if(b.topic)b.title=b.c+'区域 · '+b.topic
  b.rows=ids.map(id=>{
   let x=findLog(id),v=b.rows?.find(z=>z.id===id)
   return {id,d:x.d,type:x.type,title:v?.title||x.title.slice(0,54),text:v?.text||x.summary.slice(0,180),photos:v?.photos||[],state:x.state}
  })
 }
 dialog('编辑区域快报',`<p class="note">发群前请检查姓名、诊疗信息、价格和照片。不会自动发送。每项最多选一张图。</p>
 ${input('btitle','快报标题',b.title)}${b.rows.map((x,i)=>{
 let src=findLog(x.id)?.photos||[]
 return `<div class="bEdit">${tag(x.d+' · '+x.type+' · '+x.state)}${input('bt'+i,'亮点标题',x.title)}${input('bc'+i,'工作与成果',x.text,'area')}
 ${src.length?`<div class="pickImages">${src.map((p,j)=>`<label><input name="photo${i}" type="checkbox" value="${j}" ${x.photos.includes(p)?'checked':''}><img src="${esc(p)}" alt="现场照片"></label>`).join('')}</div>`:''}</div>`
 }).join('')}
 ${input('bnotice','温馨提醒或后续计划',b.note??'如发现设施异常，请及时通过 OA 报修。','area')}`,
 btn('backRange','重新选择')+btn('previewBrief','预览快报','Eye','primary'))
}
function refreshRangeWithoutReset(){
 const b=draftBrief
 if($('topic'))b.topic=val('topic')
 if(['anchor','bmonth','bstart','bend'].some(x=>$(x)&&!val(x)))b.start=''
}
function previewBrief(){
 let b=draftBrief
 b.title=val('btitle');b.note=val('bnotice')
 if(!b.title||b.title.length>54||b.note.length>200)return toast('标题需在 54 字以内，提醒最多 200 字')
 for(let [i,x] of b.rows.entries()){
  x.title=val('bt'+i);x.text=val('bc'+i)
  if(!x.title||!x.text||x.title.length>54||x.text.length>200)return toast('请填写每项标题及成果，标题最多 54 字，正文最多 200 字')
  let checked=[...modal.querySelectorAll('[name="photo'+i+'"]:checked')]
  if(checked.length>1)return toast('每项最多选择一张照片')
  x.photos=checked.map(el=>findLog(x.id).photos[+el.value])
 }
 viewBrief(b,false)
}
function briefCopy(b){
 return [b.title,b.start+' 至 '+b.end,b.rows.length?'精选 '+b.rows.length+' 项工作':'',oaLine(b.oa),b.k==='专项'&&b.category!=='不关联'?'OA 为同期同类工单，非专项完成量。':'',...b.rows.map((x,i)=>(i+1)+'．'+x.title+'（'+x.state+'）\n'+x.text),b.note].filter(Boolean).join('\n\n')
}
function viewBrief(b,saved){
 activeBrief=b
 const n=oaSlice(b.c,b.start,b.end,b.category)
 let allow=saved&&oaChanged(b.oa,n)&&b.category!=='不关联'
 dialog(saved?'已保存快报 · 第 '+b.v+' 版':'预览快报',`${allow?'<p class="note">OA 已有新数据。补齐将生成新版本，原稿不变。</p>':''}<div class="flyer"><div class="flyerTitle">${esc(b.title)}<small>${b.start} 至 ${b.end}</small></div>
 ${oaPanel(b.oa)}${b.k==='专项'&&b.category!=='不关联'?'<p>OA 为同期同类工单，非专项完成量。</p>':''}
 ${b.rows.map(x=>`<article>${tag(x.d+' · '+x.state)}<h3>${esc(x.title)}</h3><p class="copy">${esc(x.text)}</p>${x.photos.map(p=>'<img src="'+esc(p)+'" alt="已选照片">').join('')}</article>`).join('')}
 <p class="copy">${esc(b.note)}</p></div><div id="outputArea"></div>`,
 (saved?(allow?btn('supplement','补齐 OA','RefreshCw'):''):btn('editAgain','编辑')+btn('archiveBrief','保存版本','Save'))+btn('copyBrief','复制文案')+btn('poster','下载长图','Download','primary'))
}
async function saveBrief(){
 let b=structuredClone(activeBrief)
 b.id=uid();b.who=admin?'综合行政':user;b.time=now();b.series=b.series||b.id
 b.v=1+(S.briefs||[]).filter(q=>q.series===b.series).length
 await commit(()=>{(S.briefs??=[]).push(b)},'快报版本已保存',()=>{month=b.start.slice(0,7);date=b.start;render();let saved=S.briefs.find(x=>x.id===b.id);if(saved)viewBrief(saved,true)})
}
function supplement(){
 let b=structuredClone(activeBrief)
 b.oa=oaSlice(b.c,b.start,b.end,b.category)
 draftBrief=b;viewBrief(b,false)
}
async function copyBrief(){
 let s=briefCopy(activeBrief)
 try{await navigator.clipboard.writeText(s);toast('已复制，可粘贴到钉钉')}catch{
 $('outputArea').innerHTML=input('copyPlain','请长按复制',s,'area');$('copyPlain').select()
 }
}
function studioAction(a,id){
 switch(a){
 case 'compose':startBrief(id);break
 case 'clearPick':modal.querySelectorAll('#selectedLogs input').forEach(x=>x.checked=false);break
 case 'editBrief':editBrief();break
 case 'editAgain':editBrief(true);break
 case 'backRange':rangeDialog();break
 case 'previewBrief':previewBrief();break
 case 'pastBrief':viewBrief(S.briefs.find(x=>x.id===id),true);break
 case 'archiveBrief':saveBrief();break
 case 'copyBrief':copyBrief();break
 case 'supplement':supplement();break
 case 'poster':produce('png');break
 case 'pdfNow':produce('pdf',id,true);break
 case 'pdf':produce('pdf',id);break
 default:return false
 }
 return true
}
document.addEventListener('change',e=>{
 let id=e.target.id
 if(id==='studioCity'){city=e.target.value;render()}
 if(['bmonth','anchor','bstart','bend','category','matchTask'].includes(id))refreshRange()
 if(e.target.name?.startsWith('photo')&&e.target.checked)modal.querySelectorAll('[name="'+e.target.name+'"]').forEach(x=>{if(x!==e.target)x.checked=false})
})
