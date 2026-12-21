const monbar=()=>`<div class="mon">${btn('prev','','ChevronLeft','plain','','上个月')}<label>${ico('CalendarDays',16)}${monthTitle(month)}<input aria-label="选择年月" type="month" value="${month}" id="month"></label>${btn('next','','ChevronRight','plain','','下个月')}</div>`
const selector=(id,arr,v)=>`<select aria-label="${id==='area'?'区域':id==='actor'?'当前人员':'筛选'}" id="${id}">${opt(arr,v)}</select>`
const switcher=()=>`<div class="switch">${btn('admin','综合行政','Monitor',admin?'on':'')}${btn('regional','区域运维','Smartphone',admin?'':'on')}</div>`
const head=(text,action='',sub='')=>`<div class="title"><div><h1>${esc(text)}</h1>${sub?'<p>'+esc(sub)+'</p>':''}</div><div class="row">${monbar()}${action}</div></div>`
const empty=(msg='暂无记录',icon='ClipboardList')=>`<div class="empty">${ico(icon,28)}${esc(msg)}</div>`
const panel=(title,inside,action='',cls='')=>`<section class="card ${cls}"><div class="ph"><h2>${esc(title)}</h2>${action}</div>${inside}</section>`
const link=(a,txt,id='')=>btn(a,txt,'ChevronRight','link rev',id)
const progress=p=>`<span class="track"><i style="width:${p}%"></i></span>`
const stat=(name,n,i,tone='',note='')=>`<div class="stat card"><span class="symbol ${tone}">${ico(i,21)}</span><div><small>${name}</small><b>${n}</b></div>${note?'<aside>'+note+'</aside>':''}</div>`
function render(){
 const nav=admin?navA:navR, title=nav.find(v=>v[0]===page)?.[1]||'工作台'
 const links=nav.map(([id,name,i],idx)=>(idx===5?'<small>系统管理</small>':'')+btn('go',name,i,id===page?'active':'',id)).join('')
 const areaSelect=selector('area',cities.map(c=>[c,c+'区域']),city)
 const storage=mem?'临时模式 · 刷新丢失':mode==='demo'?'演示数据':'本机试用'
 app.classList.toggle('phone',handset)
 app.innerHTML=`${handset?'<div class="simbar">'+btn('desktop','返回电脑视图','Monitor')+'</div>':''}<div class="shell ${admin?'admin':'reg'}"><aside class="side"><div class="brand"><img src="${logo}" alt="卓正医疗"><strong>运维工作日历</strong></div><small>${admin?'综合行政':'区域运维'}</small><nav>${links}</nav>
 <div class="bottom"><div>${ico('Database',16)} 本机试用版</div><p>数据仅保存在当前浏览器</p>${btn('storage','备份与迁移','ArrowUpRight','link rev')}</div></aside>
 <div class="main"><header><div class="row crumb"><b>运维工作日历</b>${ico('ChevronRight',14)}${title}</div><div class="row">${switcher()}${btn('phone','手机预览','Smartphone','phoneBtn')}${btn('storage',storage,'Database','flag '+(mem?'warn':''))}${btn('profile',admin?'综合行政':city+'区域','UserRound','identity')}</div></header>
 <main>${!admin?`<div class="context">${areaSelect}${selector('actor',people(city),user)}${tag(isLead()?'负责人':'成员',isLead()?'':'gray')}${locked(city)?tag(stage(city),'blue'):''}</div>`:''}
 ${page==='home'?(admin?overview():workbench()):page==='tasks'?tasksView():page==='logs'?logView():page==='reports'?reportView():page==='studio'?studio():page==='team'?teamView():dataView()}</main></div><nav class="mobilebar">${links}</nav></div>`
}
function go(to){page=to;filter='';kind='';person='';query='';selectedDay=false;render();window.scrollTo(0,0)}
function overview(){
 let all=S.tasks.filter(t=>t.m===month),total=all.length,n=all.filter(done).length,ps=cities.map(c=>[c,measure(c)]),nreport=cities.filter(locked).length
 let l=logs(''),impl=l.filter(improvements),pending=l.filter(r=>r.state==='待协调')
 return head('全国运维概览',btn('publish','下发任务','Plus','primary'),'跟踪各区域的任务进度、改善记录与月报提交情况')+
 `<div class="stats">${stat('任务完成率',(total?percent(n,total)+'%':'—'),'CircleCheckBig','',n+' / '+total+' 项')}${stat('工作记录',l.length,'NotebookPen','blue','覆盖 '+new Set(l.map(r=>r.c)).size+' 个区域')}${stat('主动预防与改善',impl.length,'ShieldCheck','orange','其中待协调 '+impl.filter(r=>r.state==='待协调').length+' 条')}${stat('月报已提交',nreport+'<em> / '+cities.length+'</em>','Files','purple','待评审 '+cities.filter(c=>stage(c)==='已提交').length+' 份')}</div>
 <div class="overview">${panel('区域执行进度',`<div class="scroll"><table><thead><tr><th>区域</th><th>任务进度</th><th>工作记录</th><th>预防与改善</th><th>月报状态</th><th></th></tr></thead><tbody>${ps.map(([c,s])=>`<tr data-a="detail" data-id="${c}"><td><strong>${c}区域</strong></td><td><div class="progress">${progress(s.p)}<b>${s.n} / ${s.b}</b></div></td><td>${s.l}</td><td>${s.imp}</td><td>${tag(stage(c),stateTone(stage(c)))}</td><td>${ico('ChevronRight',15)}</td></tr>`).join('')}</tbody></table></div>`,link('go','查看月报','reports'),'regions')}<div class="stack">${panel('工作日历',calendar(l),btn('calreset',selectedDay?'清除选择':'今天','','link'))}
 ${panel(selectedDay?md(date)+'的工作':'近期预防与改善',feed(selectedDay?l.filter(r=>r.d===date):impl,4),link('go','全部','logs'))}</div></div>`
}
function calendar(list){
 let offset=(new Date(month+'-01T12:00').getDay()+6)%7,days=Array.from({length:last(month)},(_,i)=>month+'-'+pad(i+1))
 return `<div class="cal">${[...'一二三四五六日'].map(n=>'<small>'+n+'</small>').join('')}${'<span></span>'.repeat(offset)}${days.map((d,i)=>`<button data-a="date" data-id="${d}" class="${d===date&&selectedDay?'chosen':d===today()?'today':''} ${list.some(r=>r.d===d||r.due===d)?'dot':''}">${i+1}</button>`).join('')}</div><div class="legend">${ico('CircleDot',13)} ${page==='tasks'?'任务截止日':'有工作记录'}<span>${monthTitle(month)}</span></div>`
}
function feed(a,n=1000){
 return a.length?`<div class="feed">${a.slice(0,n).map(r=>`<button data-a="log" data-id="${r.id}"><span class="symbol ${tones[types.indexOf(r.type)]}">${ico(improvements(r)?'ShieldCheck':'ClipboardCheck',17)}</span><div><strong>${esc(r.title)}</strong><small>${esc(admin?r.c+'区域':r.who)} · ${esc(r.type)} · ${r.d.slice(5)}${r.photos.length?' · '+r.photos.length+' 张照片':''}</small></div>${ico('ChevronRight',15)}</button>`).join('')}</div>`:empty('暂无工作记录')
}
function taskRow(t){
 let st=result(t),late=t.due<today()&&!done(t)
 return `<button data-a="task" data-id="${t.id}" class="taskrow"><span class="symbol ${done(t)?'green':special(t)?'blue':''}">${ico(done(t)?'CircleCheckBig':special(t)?'ClipboardList':'ListChecks',19)}</span><div><strong>${esc(t.name)}</strong><small>${admin?t.c+' · ':''}${esc(t.group)} · ${esc(t.owner)} · ${t.due.slice(5)} 截止</small></div>${tag(late?'已逾期':st,late?'orange':st==='待处理'?'gray':stateTone(st))}${ico('ChevronRight',15)}</button>`
}
function skyline(){return `<svg class="sky" viewBox="0 0 300 142" fill="none" stroke="currentColor" stroke-width="1.2"><defs><pattern width="7" height="9" patternUnits="userSpaceOnUse" id="win"><path d="M2 0v5"/></pattern></defs><g opacity=".8"><path d="M2 140V98h28v-20h25v59M64 140V59l20-12 21 12v81m-21-91v90m-16-75h32m-32 7h32m-32 7h32m-32 7h32m-32 7h32m-32 7h32M109 140V33l31-12 27 12v107M140 21V3M111 34l29 12 26-12M140 46v95M173 141V67h32v73M213 140V44l19-16 19 16v96M232 28v112M256 140V83h23v57M30 98v42M18 106h8m-8 9h8m-8 9h8"/><path fill="url(#win)" d="M115 49h19v88h-19zM145 49h17v88h-17zM178 73h22v67h-22zM218 48h29v92h-29zM35 84h14v54H35z"/></g></svg>`}
function workbench(){
 let s=measure(city),todo=jobs().filter(t=>!done(t)).sort((a,b)=>a.due.localeCompare(b.due)),l=logs().filter(r=>r.d===date)
 return `<div class="title"><h1>我的工作台</h1>${monbar()}</div><div class="hero">${skyline()}<div>${city}区域 · 本月任务</div><div class="huge">${s.n}<em> / ${s.b} 项已完成</em></div><div class="row">${progress(s.p)} ${s.p}%</div></div>
 <div class="quick">${btn('newlog','记工作','Plus','primary','')}${btn('go','看日报','NotebookPen','soft','logs')}${btn('go','区域月报','Files','soft','reports')}</div>
 <div class="split">${panel('待办任务',todo.length?todo.slice(0,5).map(taskRow).join(''):empty(s.b?'本月任务已全部完成':'等待综合行政下发任务'),link('go','全部 '+todo.length,'tasks'))}
 ${panel('工作动态',`<input aria-label="查看工作日期" type="date" id="day" value="${date}">`+feed(l,6),link('go','工作日报','logs'))}</div>`
}
const regionFilter=()=>selector('filter',[['','全部区域'],...cities],filter)
function tasksView(){
 let a=admin?S.tasks.filter(t=>t.m===month&&(!filter||filter===t.c)):jobs()
 let shown=a.filter(t=>(!kind||result(t)===kind)&&(!selectedDay||t.due===date))
 let body=shown.map(taskRow).join('')||empty('当前条件下暂无任务')
 return head(admin?'任务管理':'任务日历',admin?btn('publish','下发任务','Plus','primary'):btn('custom','新增任务','Plus','primary'))+
 `<div class="gridSide"><div class="stack">${panel('截止日期',calendar(a),btn('allDays','显示整月','','link'))}${admin?panel('下发历史',S.history.filter(h=>h.m===month).slice().reverse().map(h=>`<div class="hist"><strong>${esc(h.label)}</strong><p>${h.time} · ${h.targets.length} 个区域 · 新增 ${h.count} 项</p></div>`).join('')||empty('暂无下发记录')):''}</div>
 ${panel((selectedDay?md(date):'本月')+'任务 · '+shown.length,body,`<div class="row">${admin?regionFilter():''}${selector('kind',[['','全部状态'],'待处理',...states],kind)}</div>`)}</div>`
}
function logView(){
 let a=logs(admin?filter:city).filter(r=>(!kind||kind===r.type)&&(!person||[r.who,...r.co].includes(person))&&((!selectedDay&&admin)||r.d===date))
 return head(admin?'工作记录':'工作日报',admin?'':btn('newlog','记工作','Plus','primary'))+
 `<div class="toolbar card">${admin?regionFilter():selector('person',[['','全体成员'],...people(city)],person)}${selector('kind',[['','全部性质'],...types],kind)}<input type="date" aria-label="按日期查看" id="day" value="${admin&&!selectedDay?'':date}">${admin?btn('allDays','整月','','link'):btn('printDay','打印日报','Printer','soft')}</div>
 ${panel((admin&&!selectedDay?'本月':md(date))+' · '+a.length+' 条',a.length?a.map(logCard).join(''):empty('当天暂未记录工作'),admin?'':tag('自动汇总 · 无需提交'))}`
}
function logCard(r){return `<article class="entry" data-a="log" data-id="${r.id}"><div class="row">${tag(r.type,tones[types.indexOf(r.type)])}<strong>${esc(r.title)}</strong>${tag(r.state,stateTone(r.state))}</div><p>${esc(r.summary)}</p><small>${r.d} · ${esc(r.who)}${r.co.length?'、'+r.co.map(esc).join('、'):''} · ${esc(r.sites.join('、'))}${r.photos.length?' · '+r.photos.length+' 张照片':''}</small></article>`}
function reportView(){
 if(admin)return head('月报评审',filePick('intake','导入区域月报'), '查看各区域正式提交的月报，核对改善成果和待协调事项')+inboxView()+panel('区域月报',cities.map(c=>{let r=latest(c);return `<button class="taskrow" data-a="${r?'review':'detail'}" data-id="${r?r.id:c}"><span class="symbol">${ico('FileText')}</span><div><strong>${c}区域</strong><small>${esc(r?r.who+' · '+r.time+' · 第 '+r.v+' 版':'负责人 · '+leader(c))}</small></div>${tag(stage(c),stateTone(stage(c)))}${ico('ChevronRight',16)}</button>`}).join(''))
 const v=latest(),draft=S.drafts[city+month]||{},l=logs(),s=measure(city)
 return head('区域月报',(v?btn('exportReport','导出月报包','Download','soft',v.id):'')+btn('pdf','下载 PDF','Download','primary',locked(city)&&v?v.id:'draft')+btn('printMonth','打印','Printer','soft'))+panel(city+'区域 · '+monthTitle(month),`${v?.reason?'<p class="note">评审意见　'+esc(v.reason)+'</p>':''}
 ${oaPanel(oaSlice(city,month+'-01',boundMonth(month)))}${reportBody({rows:l,n:s.n,b:s.b})}
 <form id="report"><fieldset ${locked(city)||!isLead()?'disabled':''}>${input('sum','本月总结',draft.sum||'','area','补充本月主要成果、改善成效')}${input('plan','下月计划',draft.plan||'','area','下一步工作安排和所需支持')}
 ${locked(city)?'<p class="note">已提交的月报保留当时的记录快照。需要补充时，请联系综合行政退回。</p>':isLead()?'<div class="row">'+btn('draft','保存草稿','Save')+btn('submit','提交月报','Send','primary')+'</div>':'<p>由区域负责人统一提交</p>'}</fieldset></form>`,tag(stage(city),stateTone(stage(city))))+historyView(city)
}
function inboxView(){
 let received=S.inbox.filter(r=>r.m===month)
 if(!received.length)return ''
 return panel('外部月报 · 仅供查阅','<p>含照片的月报快照单独保存，不覆盖本机任务、评审或统计。</p>'+received.map(r=>btn('review',r.c+'区域 · 第 '+r.v+' 版 · '+r.time,'FileText','history',r.id)).join(''),'','inbox')
}
function historyView(c){return panel('提交历史',S.reports.filter(r=>r.c===c&&r.m===month).reverse().map(r=>btn('review','第 '+r.v+' 版 · '+r.time+' · '+r.state,'FileClock','history',r.id)).join('')||empty('本月尚未正式提交'),'','mt')}
function reportBody(r){
 let imp=r.rows.filter(improvements),pending=r.rows.filter(x=>x.state!=='已完成')
 return `<div class="reportnums"><div>任务完成<b>${r.n} / ${r.b}</b></div><div>工作记录<b>${r.rows.length}</b></div><div>预防与改善<b>${imp.length}</b></div><div>待跟进<b>${pending.length}</b></div></div>${r.sum?'<h3>本月总结</h3><p class="copy">'+esc(r.sum)+'</p>':''}${r.tasks?'<h3>未完成任务</h3>'+ (r.tasks.filter(t=>t.state!=='已完成').map(t=>'<p>'+esc(t.title)+' · '+esc(t.state)+'</p>').join('')||'<p>全部已完成</p>'):''}<h3>主动预防与改善</h3>${feed(imp)}<h3>待跟进事项</h3>${feed(pending)}${r.plan?'<h3>下月计划</h3><p class="copy">'+esc(r.plan)+'</p>':''}<details><summary>全部工作记录（${r.rows.length}）</summary>${feed(r.rows)}</details>`
}
function teamView(){return head('人员与区域','','每个区域指定一名负责人，可添加多名协办成员。试用身份仅用于切换视角。')+panel('区域成员',cities.map(c=>`<button class="taskrow" data-a="team" data-id="${c}"><span class="symbol">${ico('UsersRound')}</span><div><strong>${c}区域</strong><small>负责人 · ${esc(leader(c))}　${people(c).length} 人</small></div>${ico('ChevronRight')}</button>`).join(''))}
function dataView(){return head('数据管理')+panel('本机数据',dataTools())}
