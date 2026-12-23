let cloudMe,remotePending=null,dirty=false,offline=false,refreshing=false
const roleNames={admin:'系统管理员',office:'综合行政管理员',lead:'区域负责人',member:'区域成员',manager:'区域管理者',pending:'待分配',disabled:'已停用'}
const managerView=()=>cloudMe.role==='manager'
const displayRole=()=>admin?roleNames[cloudMe.role]:cloudMe.c+' · '+cloudMe.name
function status(s,warning=false){let x=$('cloudStatus');if(x){x.textContent=s;x.style.color=warning?'#9e5813':'#00758a'}}
function cloudRender(){
 if(!document.querySelector('.shell'))return
 const top=document.querySelector('header>.row:last-child')
 top.innerHTML=`<button class="link" data-a="pull" id="cloudStatus">已同步</button><button class="identity" data-a="myself">${ico('UserRound')}${esc(displayRole())}</button>`
 const bottom=document.querySelector('.bottom')
 bottom.innerHTML=`<div>${ico('CloudCheck',16)} 云端工作日历</div>${btn('myself','我的账号','UserRound','link')}`
 const context=document.querySelector('.context')
 if(context)context.innerHTML=tag(city+'区域')+' '+esc(user)+' '+tag(roleNames[cloudMe.role],'gray')
 if(remotePending)status('待同步 · 点击重试',true)
 else if(offline)status('连接中断',true)
 for(const el of document.querySelectorAll('[data-a="storage"],[data-a="switch"],[data-a="exportReport"],[data-a="phone"],[data-a="profile"],[data-a="mode"],[data-a="backup"],[data-a="restoreNow"],[data-a="admin"],[data-a="regional"]'))el.remove()
 if($('intake'))$('intake').parentNode.remove()
}
function cloudTeam(){
 const people=S.members.filter(x=>x.role!=='admin'),pending=people.filter(x=>x.role==='pending'),owner=cloudMe.role==='admin'
 const line=p=>`<button type="button" data-a="account" data-id="${esc(p.code)}" class="taskrow"><span class="symbol">${ico('UserRound')}</span><div><strong>${esc(p.name)}${p.c?' · '+esc(p.c)+'区域':''}</strong><small>尾号 ${esc(p.tail)} · 识别码 ${esc(p.code)}${p.loginAt?' · 最近登录 '+esc(p.loginAt):''}</small></div>${tag(roleNames[p.role],p.role==='pending'?'orange':p.role==='disabled'?'gray':'blue')}${ico('ChevronRight',15)}</button>`
 return head('人员与区域',btn('pull','刷新名单','RefreshCw'),'当前身份 · '+roleNames[cloudMe.role])+
 panel('人员授权',`<p class="note">${owner?'你可以任免综合行政管理员、设置各区域角色。':'你可以管理各区域人员，管理员任免由系统管理员处理。'} 新同事通过日历入口完成钉钉登录，看到识别码后即可授权。此页每 6 秒检查一次。</p>${pending.map(line).join('')||empty('暂无待分配人员。仅打开维修看板不会登记。')}`,tag(pending.length+' 人待分配',pending.length?'orange':'gray'))+
 panel('已分配与停用',people.filter(x=>x.role!=='pending').map(line).join('')||empty('尚未配置其他人员'),owner?tag('系统管理员 · '+cloudMe.name):'','mt')+
 panel('区域分工',cities.map(c=>'<p>'+esc(c+'区域 · '+(S.team[c].join('、')||'运维岗尚未分配')+ (people.some(p=>p.role==='manager'&&p.c===c)?'　管理者 · '+people.filter(p=>p.role==='manager'&&p.c===c).map(p=>p.name).join('、'):''))+'</p>').join(''),'','mt')+
 panel('日历登录入口','<p style="overflow-wrap:anywhere">'+esc(location.origin+'/calendar/')+'</p>',btn('copyInvite','复制入口'),'mt')
}
function editMember(code){
 let a=S.members.find(x=>x.code===code)
 let roles=['lead','member','manager',...(cloudMe.role==='admin'?['office']:[]),'disabled']
 dialog('核对钉钉身份',`<p>钉钉昵称 · ${esc(a.nick)}　员工编号尾号 · ${esc(a.tail)}</p><p>识别码 · ${esc(a.code)}</p>${input('memberName','姓名',a.name)}${selectField('memberRole','角色',[['','选择角色'],...roles.map(k=>[k,roleNames[k]])],a.role)}${selectField('memberCity','工作区域',[['','选择区域'],...cities.map(c=>[c,c+'区域'])],a.c)}<p class="note" id="roleHint"></p>`,btn('close','取消')+btn('grant','确认保存','Check','primary',a.code))
 function hint(){
 const role=val('memberRole'),global=['office','disabled'].includes(role)
 $('memberCity').disabled=global;$('memberCity').closest('label').style.display=global?'none':''
 $('roleHint').textContent=({office:'全国权限，可管理区域人员、下发任务、审核月报和快报。不能任免管理员。',lead:'可分工和提交区域月报。该区域原负责人将转为成员。',manager:'只读本区域月报、快报和 OA 汇总，可浏览全国公开快报。',member:'记录本人工作，制作快报，不能分配任务或提交月报。',disabled:'停用此账号的日历访问。历史工作记录保留。'})[role]||'请核实识别码后选择角色。'
 }
 $('memberRole').onchange=hint;hint()
}
function takeState(x){
 if(!x.me||!['admin','office','member','lead','manager'].includes(x.me.role)||cloudMe&&cloudMe.code!==x.me.code||cloudMe&&(cloudMe.role!==x.me.role||cloudMe.c!==x.me.c)){location.reload();return false}
 cloudMe=x.me;admin=['admin','office'].includes(cloudMe.role);city=admin?city:cloudMe.c;user=cloudMe.name
 S={...x,pack:x.pack||SRC.pack,inbox:[],archives:[]}
 if(!admin&&!managerView()&&!S.team[city]?.length){$('app').textContent='本区域还没有负责人，请联系综合行政分配负责人。';return false}
 return true
}
function diff(old){
 const o=old
 if(S.briefs.length>o.briefs.length)return {op:'brief',data:S.briefs.at(-1)}
 if(S.history.length>o.history.length){
 let last=S.history.at(-1)
 return {op:'publish',data:{tasks:S.tasks.slice(o.tasks.length),label:last.label,pack:admin&&last.label==='月度任务包'?S.pack:null}}
 }
 const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
 if(S.reports.length>o.reports.length){
 let r=S.reports.at(-1)
 return {op:'submit',before:o.drafts[city+month]||null,data:{id:r.id,m:month,sum:r.sum,plan:r.plan,tasks:r.tasks,versions:r.rows.map(x=>x.version)}}
 }
 for(let [i,r] of S.reports.entries())if(r.state!==o.reports[i].state)return {op:'review',data:{id:r.id,state:r.state,reason:r.reason}}
 for(let [i,r] of S.logs.entries())if(changed(r,o.logs[i]))return {op:'log',data:r,before:o.logs[i]?.version||null}
 for(let [i,t] of S.tasks.entries())if(t.owner!==o.tasks[i].owner)return {op:'assign',data:{id:t.id,owner:t.owner,before:o.tasks[i].owner}}
 if(page==='reports'&&!admin&&isLead())return {op:'draft',data:{...S.drafts[city+month],m:month},before:o.drafts[city+month]||null}
}
async function queue(action,v){
 if(!db)return
 await new Promise((resolve,reject)=>{
 let tx=db.transaction('queue',action==='read'?'readonly':'readwrite'),store=tx.objectStore('queue')
 let q=action==='read'?store.get(cloudMe.code):action==='remove'?store.delete(cloudMe.code):store.add(v,cloudMe.code)
 tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(Error('本机已有待同步内容或可用空间不足，请检查其他窗口。'))
 if(action==='read')q.onsuccess=()=>remotePending=q.result
 })
}
async function push(req,msg,after,retry=false){
 if(saving)return
 if(remotePending&&!retry)return toast('有一条待同步记录，请先点击顶部重试')
 saving=true;status('正在保存…')
 try{
 if(!retry){await queue('add',req);remotePending=req}
 const r=await fetch('/calendar/sync',{method:'POST',headers:{'Content-Type':'application/json','X-OM':'1'},body:JSON.stringify(req),signal:AbortSignal.timeout(65000)})
 if(r.status===401){status('请重新登录',true);toast('登录已过期。重新登录后自动续传。');return}
 if(r.status>=500)throw Error()
 let next=await r.json()
 if(!r.ok){
 if(retry){status('需核对 · 点击处理',true);remotePending.blocked=true
 if(!modal.open)dialog('工作记录尚未同步','<p>'+esc(next.error)+'</p><p>请先保存待同步内容，再核对服务器上的最新版本。</p>',btn('pendingCopy','保存待同步副本')+btn('pendingDismiss','放弃本次变更'))
 return toast(next.error)}
 await queue('remove');remotePending=null;status('未保存',true);return toast(next.error||'未能保存，请核对数据')
 }
 await queue('remove');remotePending=null;offline=false;dirty=false
 if(!takeState(next))return
 modal.close();if(after)after();else render();toast(msg||'同步完成')
 }catch(e){offline=true;status(remotePending?'待同步 · 点击重试':'未保存',true);toast(remotePending?'连接不稳定，将自动重试。请勿重复提交。':e.message)}
 finally{saving=false}
}
async function commit(fn,msg,after){
 if(saving||remotePending)return toast('请先完成当前同步')
 let old=S;S=structuredClone(old)
 let req
 try{fn();req=diff(old)}finally{S=old}
 if(!req)return toast('内容没有变化')
 return push({...req,actor:cloudMe.code,region:city,request:uid()},msg,after)
}
async function pull(manual=false){
 if(saving||refreshing)return
 if(remotePending){if(manual||!remotePending.blocked)await push(remotePending,'待同步内容已保存',null,true);return}
 if(modal.open||document.hidden||busyOutput)return
 if(dirty){if(!manual||!confirm('未保存的月报编辑将丢失，确定刷新吗？'))return;dirty=false}
 refreshing=true
 try{
 let r=await fetch(manual?'/calendar/state':'/calendar/state?since='+S.rev+'&actor='+cloudMe.code,{cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(r.status===401){location.reload();return}
 if(!r.ok)throw Error()
 let data=await r.json();offline=false
 if(!saving&&!modal.open&&!dirty&&!remotePending&&!data.same&&(data.rev>=S.rev||data.me?.code!==cloudMe.code)&&takeState(data))render()
 if(!remotePending&&!saving){status('已同步');if(manual&&page==='team')toast('已核对人员列表，待分配 '+S.members.filter(x=>x.role==='pending').length+' 人')}
 }catch{offline=true;status('连接中断 · 重试',true)}finally{refreshing=false}
}
function cloudAction(a,id){
 if(sharingAction(a,id))return true
 if(a==='go'&&id==='team'){go('team');pull(true);return true}
 if(a==='myself'){dialog('我的账号',`<p>${esc(cloudMe.name)} · ${esc(displayRole())}</p><p>识别码 · ${esc(cloudMe.code)}</p><p>${remotePending?'存在未确认的更改，请先完成同步。':'保存后自动同步，页面打开期间每 30 秒核对一次更新。'}</p>`,btn('logout','退出登录')+btn('close','关闭','','primary'));return true}
 if(a==='logout'){if(remotePending||saving){toast('请先完成同步');return true}fetch('/calendar/logout',{method:'POST',headers:{'X-OM':'1','Content-Type':'application/json'},body:'{}'}).then(r=>r.ok?location.reload():toast('退出失败，请重试')).catch(()=>toast('请检查网络连接'));return true}
 if(a==='account'){editMember(id);return true}
 if(a==='grant'){
 const c=val('memberCity'),role=val('memberRole'),name=val('memberName')
 if((!c&&!['disabled','office'].includes(role))||!name||!role){toast('请填写姓名、区域和角色');return true}
 push({op:'member',request:uid(),actor:cloudMe.code,data:{code:id,before:S.members.find(x=>x.code===id),c,role,name}},'人员权限已更新');return true
 }
 if(a==='pull'){if(remotePending&&modal.open)modal.close();pull(true);return true}
 if(a==='pendingCopy'){download('仅本机_待同步_'+today(),remotePending);return true}
 if(a==='pendingDismiss'){if(confirm('确定放弃这一次未保存的修改？'))queue('remove').then(()=>location.reload());return true}
 return ['profile','team','saveTeam','admin','regional','switch','mode','phone','impersonate','storage','backup','restoreNow','desktop','exportReport'].includes(a)
}
async function init(){
 mode='online'
 let x=window.omInitial;delete window.omInitial
 if(!takeState(x))return
 try{db=await new Promise((resolve,reject)=>{let q=indexedDB.open('zz-om-retry-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('queue');q.onsuccess=()=>resolve(q.result);q.onerror=reject})
 await queue('read')}catch{db=null}
 go(managerView()?'studio':'home')
 if(!db)toast('浏览器禁用本机存储，请在联网时使用并等待保存成功')
 if(remotePending)pull(true)
 document.addEventListener('input',e=>{if(e.target.closest('#report'))dirty=true})
 window.addEventListener('online',()=>pull())
 document.addEventListener('visibilitychange',()=>pull())
 setInterval(()=>pull(),30000)
 setInterval(()=>{if(page==='team'&&admin)pull()},6000)
 window.addEventListener('beforeunload',e=>{if(dirty||saving||(remotePending&&!db)){e.preventDefault();e.returnValue=true}})
}
