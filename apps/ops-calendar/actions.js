function download(name,v){
 const url=URL.createObjectURL(new Blob([JSON.stringify(v)],{type:'application/json'})),a=document.createElement('a')
 a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function setMonth(m){
 if(!m||!/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(m))return
 month=m;date=m===today().slice(0,7)?today():m+'-01';selectedDay=false;render()
}
function printWork(r){
 let rows=r?r.rows:logs().filter(x=>x.d===date&&(!kind||kind===x.type)&&(!person||[x.who,...x.co].includes(person)))
 $('paper').innerHTML=`<img class="logo" src="${logo}"><h1>${esc(r?r.c:city)}区域运维${r?'月':'日'}报 ${mode==='demo'?'（演示数据）':''}</h1>
 <p>${r?monthTitle(r.m)+' · '+esc(r.who)+(r.v?' · 第 '+r.v+' 版':' · 草稿')+' · 完成 '+r.n+'/'+r.b+' 项':date+(kind?' · '+kind:'')+(person?' · '+esc(person):'')} · 工作记录 ${rows.length} 条</p>
 ${r?'<h3>本月总结</h3><p>'+esc(r.sum)+'</p>':''}
 ${rows.map(x=>logCard(x)+photoGrid(x.photos)).join('')}
 ${r?'<h3>下月计划</h3><p>'+esc(r.plan)+'</p>':''}`
 Promise.allSettled([...$('paper').querySelectorAll('img')].map(i=>i.decode())).then(()=>window.print())
}
let restoreCandidate
function validPack(p){
 return p?._app==='zhuozheng-om-calendar-v2'&&p.specs&&p.months&&Array.from({length:12},(_,i)=>p.months[i+1]?.selected).every(a=>Array.isArray(a)&&a.every(k=>typeof k==='string'&&Object.hasOwn(p.specs,k)&&p.specs[k].id===k&&typeof p.specs[k].name==='string'))
}
function validReport(r){
 return !!r&&cities.includes(r.c)&&typeof r.id==='string'&&/^[\d-]+$/.test(r.id)&&/^\d{4}-(0[1-9]|1[0-2])$/.test(r.m)&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(r.time)&&['已提交','已通过','已退回'].includes(r.state)&&[r.n,r.b,r.v].every(Number.isSafeInteger)&&Array.isArray(r.tasks)&&r.tasks.every(t=>typeof t?.title==='string'&&typeof t.state==='string')&&Array.isArray(r.rows)&&r.rows.every(x=>x.c===r.c&&/^\d{4}-\d\d-\d\d$/.test(x.d)&&x.d.startsWith(r.m)&&/^[\d-]+$/.test(x.id)&&types.includes(x.type)&&states.includes(x.state)&&Array.isArray(x.co)&&Array.isArray(x.sites)&&Array.isArray(x.photos)&&x.photos.every(v=>/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v)))
}
function validState(x){
 if(!(x?.inbox??[]).every(validReport)||!x?.reports?.every(validReport)||x?.schema!=='zz-ops-v1'||!validPack(x.pack)||!cities.every(c=>Array.isArray(x.team[c])&&x.team[c].length&&x.team[c].every(n=>typeof n==='string'))||![x.tasks,x.logs,x.reports,x.history,x.archives].every(Array.isArray)||!x.drafts)return false
 let ident=o=>cities.includes(o.c)&&typeof o.id==='string'&&/^[\d-]+$/.test(o.id)
 let log=r=>ident(r)&&types.includes(r.type)&&states.includes(r.state)&&/^\d{4}-\d\d-\d\d$/.test(r.d)&&Array.isArray(r.co)&&Array.isArray(r.sites)&&Array.isArray(r.photos)&&r.photos.every(p=>/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p))
 return x.tasks.every(t=>ident(t)&&/^\d{4}-\d\d-\d\d$/.test(t.due)&&t.m===t.due.slice(0,7))&&x.logs.every(log)&&x.reports.every(r=>ident(r)&&[r.time,r.v].every(t=>/^[\d: -]+$/.test(t))&&Array.isArray(r.tasks)&&r.rows.every(log))&&x.history.every(h=>Array.isArray(h.targets)&&Number.isInteger(h.count)&&/^[\d: -]+$/.test(h.time))&&x.archives.every(a=>typeof a._t==='string'&&a.months&&a.specs)
}
async function importFile(id,f){
 try{
 let data=JSON.parse((await f.text()).replace(/^\uFEFF/,''))
 if(id==='intake'){
 let r=data.report
 if(data.schema!=='zz-month-1'||!validReport(r))throw Error()
 if(data.space!==mode)return toast('演示月报和试用月报须在对应空间导入')
 if(byReport(r.id))return toast('该版本已在本机，无需重复导入')
 if(!admin)return
 await commit(()=>S.inbox.push(r),'月报已存入外部月报',()=>{setMonth(r.m);review(r)})
 }else if(id==='packageFile'){
 if(!validPack(data))throw Error()
 packDraft=data;$('checklist').innerHTML=listPack();toast('已读取任务包，确认下发后生效')
 }else if(id==='legacy'){
 if(data._app!=='zhuozheng-om-region-v1'||!data.months||!data.specs||typeof data._t!=='string')throw Error()
 if(S.archives.some(a=>a._t===data._t&&a.regionName===data.regionName))return toast('这份备份已归档')
 commit(()=>S.archives.push(data),'旧版记录已归档')
 }else{
 if(data.space!==mode)return toast('仅可恢复到备份对应的演示或试用空间')
 if(!validState(data.state))throw Error()
 restoreCandidate=data.state
 dialog('恢复本机备份',`<p>备份包含 ${data.state.tasks.length} 项任务、${data.state.logs.length} 条记录和 ${data.state.reports.length} 份月报。恢复将替换当前空间，请先保存现有备份。</p>`,btn('backup','先备份','Download')+btn('restoreNow','确认恢复','','primary'))
 }
 }catch{toast('文件格式不匹配，请核对所选 JSON 的类型')}
}
function archive(a){
 let lines=[]
 for(let i=1;i<=12;i++){
 let entries=Object.entries(a.months[i]?.checked||{}).filter(([k,v])=>v)
 for(let [key,x] of entries)lines.push(`<article class="entry"><strong>${i}月 · ${esc(a.specs[key]?.name||key)}</strong><p>${esc(x.summary||'已勾选')} · ${esc(x.ts||'未记录日期')}</p></article>`)
 for(let fw of SRC.fixed){let f=a.fixedWork?.[fw.id]?.[i];for(let n of (Array.isArray(f)?f:f?.done||[]))lines.push('<p>'+i+'月 · '+esc(fw.items[n]||fw.title)+' · 已勾选</p>')}
 }
 dialog('历史备份 · '+a.regionName,lines.join('')||empty('没有已完成的历史记录'))
}
function showProfile(){
 dialog('切换试用身份',`<p>当前为本机预览，尚未接入钉钉身份验证。</p>${switcher()}<h3>切换至区域运维</h3>${boxesForPeople()}`)
}
function boxesForPeople(){return cities.map(c=>`<div class="areaLine"><strong>${c}</strong>${people(c).map(p=>btn('impersonate',p,'UserRound','soft',c+'|'+p)).join('')}</div>`).join('')}
function changeRole(isAdmin,c=city,p=''){
 modal.close();admin=isAdmin;city=c;user=p||leader(c);go('home')
}
function dispatch(a,id,el){
 if(studioAction(a,id))return
 switch(a){
 case 'profile':showProfile();break
 case 'impersonate':changeRole(false,id.split('|')[0],id.slice(id.indexOf('|')+1));break
 case 'phone':handset=true;changeRole(false,city,user);break
 case 'desktop':handset=false;changeRole(true);break
 case 'admin':handset=false;changeRole(true);break
 case 'regional':changeRole(false,city,user);break
 case 'switch':changeRole(false,id);break
 case 'go':go(id);break
 case 'prev':case 'next':setMonth(new Date(Date.UTC(+month.slice(0,4),+month.slice(5)+(a==='prev'?-2:0),1)).toISOString().slice(0,7));break
 case 'date':date=id;selectedDay=true;render();break
 case 'calreset':if(selectedDay){selectedDay=false;render()}else{date=today();month=date.slice(0,7);selectedDay=true;render()}break
 case 'allDays':selectedDay=false;render();break
 case 'detail':viewArea(id);break
 case 'close':modal.close();break
 case 'task':taskDialog(findTask(id));break
 case 'assign':commit(()=>findTask(id).owner=val('owner'),'已保存主办人员');break
 case 'log':{let snap=byReport(modal.dataset.review)
 logDialog(snap?.rows.find(r=>r.id===id)||findLog(id))
 if(snap){let foot=modal.querySelector('footer');foot.innerHTML=btn('review','返回月报','ArrowLeft','soft',snap.id)}break}
 case 'newlog':recordForm(id);break
 case 'editLog':recordForm(findLog(id).t,findLog(id));break
 case 'saveLog':saveLog(id);break
 case 'removePhoto':recordPhotos.splice(+id,1);$('gallery').innerHTML=photoGrid(recordPhotos,true);break
 case 'photo':light.innerHTML='<img alt="现场照片" src="'+esc(el.src)+'">'+btn('hideLight','','X','plain','','关闭照片');light.showModal();break
 case 'hideLight':light.close();break
 case 'publish':case 'custom':publishForm(a==='custom');break
 case 'packOut':download('运维日历配置包_'+today(),packDraft);break
 case 'toggleAreas':{let on=!choices('targets').length;$('targets').querySelectorAll('input').forEach(c=>c.checked=on);break}
 case 'issue':issue(id==='custom');break
 case 'draft':case 'submit':saveDraft(a==='submit');break
 case 'finalize':submitReport();break
 case 'exportReport':{let report=byReport(id)
 download((mode==='demo'?'演示_':'')+report.c+'区域运维月报_'+report.m+'_V'+report.v,{space:mode,schema:'zz-month-1',report});break}
 case 'review':review(byReport(id));break
 case 'reject':case 'approve':{
 let r=byReport(id),reason=val('reason');if(!admin||r.state!=='已提交')return
 if(a==='reject'&&!reason)return toast('请填写需要补充的内容')
 commit(()=>Object.assign(r,{state:a==='reject'?'已退回':'已通过',reason,reviewed:now()}),'评审结果已保存');break}
 case 'printDay':printWork(null);break
 case 'printMonth':{let {n,b}=measure(city);printWork(locked(city)?latest():{c:city,m:month,who:leader(city),n,b,rows:logs(),sum:val('sum'),plan:val('plan')});break}
 case 'printReport':printWork(byReport(id));break
 case 'team':dialog(id+'区域 · 成员设置',selectField('lead','区域负责人',people(id),leader(id))+input('member','新增区域成员','','text','填写成员姓名')+'<p>已有分工保留，新增成员可切换身份参与协办。</p>',btn('saveTeam','保存','Check','primary',id));break
 case 'saveTeam':{let p=val('member'),lead=val('lead')
 if(p&&people(id).includes(p))return toast('本区域已有同名成员')
 commit(()=>{S.team[id]=[lead,...people(id).filter(k=>k!==lead),...(p?[p]:[])]},'区域成员已更新');break}
 case 'storage':dialog('数据管理',dataTools());break
 case 'mode':{let next=mode==='demo'?'trial':'demo';modal.close();try{localStorage.setItem('zz-cal-mode',next)}catch{}loadMode(next);break}
 case 'backup':download((mode==='demo'?'演示':'试用')+'_运维完整备份_'+today(),{space:mode,state:S});break
 case 'restoreNow':commit(()=>S={inbox:[],...restoreCandidate,rev:S.rev},'已恢复备份',()=>changeRole(admin));break
 case 'archive':archive(S.archives[+id]);break
 }
}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-a]');if(!el||saving)return
 let {a,id=''}=el.dataset
 if(a!=='log'&&a!=='pdf'&&a!=='printReport'&&a!=='review'&&a!=='photo'&&a!=='hideLight')delete modal.dataset.review
 dispatch(a,id,el)
})
modal.addEventListener('close',()=>{delete modal.dataset.review})
document.addEventListener('change',e=>{
 let el=e.target,v=el.value
 switch(el.id){
 case 'actor':user=v;render();break
 case 'person':person=v;render();break
 case 'area':person='';city=v;user=leader(city);render();break
 case 'filter':case 'kind':if(el.id==='filter')filter=v;else kind=v;render();break
 case 'month':setMonth(v);break
 case 'day':if(v){date=v;month=v.slice(0,7);selectedDay=true}else selectedDay=false;render();break
 case 'method':$('one').hidden=v==='pack';$('package').hidden=v==='one';break
 case 'tid':{let t=findTask(v);if(t){$('subject').value=t.name;$('type').value=special(t)?types[1]:types[0]}break}
 case 'pics':addImages([...el.files]);el.value='';break
 case 'intake':case 'legacy':case 'restore':case 'packageFile':if(el.files[0])importFile(el.id,el.files[0]);el.value='';break
 }
})
document.addEventListener('submit',e=>e.preventDefault())
init().catch(()=>{app.textContent='本机存储打开失败，请使用 Chrome 或 Edge 浏览器重新打开。'})
