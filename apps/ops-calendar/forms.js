function dialog(title,body,foot=''){
 if($('toast')&&modal.contains($('toast')))document.body.append($('toast'));$('toast')?.classList.remove('visible')
 modal.innerHTML=`<div class="dh"><h2>${esc(title)}</h2>${btn('close','','X','plain','','关闭')}</div><div class="body">${body}</div>${foot?'<footer>'+foot+'</footer>':''}`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
const input=(id,title,val='',type='text',placeholder='')=>`<label class="field"><span>${esc(title)}</span>${type==='area'?`<textarea id="${id}" rows="3" placeholder="${esc(placeholder)}">${esc(val)}</textarea>`:`<input type="${type}" id="${id}" value="${esc(val)}" placeholder="${esc(placeholder)}">`}</label>`
const selectField=(id,label,arr,sel)=>`<label class="field"><span>${label}</span>${selector(id,arr,sel)}</label>`
const boxes=(id,arr,checked=[])=>`<div class="checks" id="${id}">${arr.map(v=>{let [k,s]=Array.isArray(v)?v:[v,v];return `<label><input type="checkbox" value="${esc(k)}" ${checked.includes(k)?'checked':''}><span>${esc(s)}</span></label>`}).join('')}</div>`
const choices=id=>[...$(id).querySelectorAll(':checked')].map(x=>x.value)
const val=id=>$(id)?.value.trim()||''
const filePick=(id,label,accept='application/json,.json',multi=false)=>`<label class="pick">${ico(multi?'Camera':'Upload')}${esc(label)}<input id="${id}" type="file" accept="${accept}" ${multi?'multiple':''}></label>`
const findTask=id=>S.tasks.find(t=>t.id===id)
const findLog=id=>S.logs.find(r=>r.id===id)
const byReport=id=>S.reports.find(r=>r.id===id)||S.inbox.find(r=>r.id===id)
function viewArea(c){
 let s=measure(c)
 dialog(c+'区域 · '+monthTitle(month),`<div class="row">${tag(stage(c),stateTone(stage(c)))} 负责人 · ${esc(leader(c))}</div>${reportBody({rows:logs(c),n:s.n,b:s.b})}<details><summary>本月任务（${s.b}）</summary>${jobs(c).map(taskRow).join('')}</details>${historyView(c)}`,btn('switch','切换至此区域','ArrowRight','primary',c))
}
function taskDialog(t){
 let a=logs(t.c,t.m).filter(r=>r.t===t.id)
 dialog('任务详情',`<div class="row">${tag(t.group)}${tag(result(t),stateTone(result(t)))}</div><h2 class="mt">${esc(t.name)}</h2><p>${t.c}区域 · ${t.due} 截止</p><p class="copy">${esc(t.desc)}</p>
 ${(admin||isLead())&&!locked(t.c)?selectField('owner','主办人员',people(t.c),t.owner):'<p>主办 · '+esc(t.owner)+'</p>'}
 <h3>关联记录</h3>${feed(a)}`,
 ((admin||isLead())&&!locked(t.c)?btn('assign','保存分工','UserRoundCheck','soft',t.id):'')+(!admin&&!locked(t.c)?btn('newlog',done(t)?'补充记录':'记录工作','Plus','primary',t.id):''))
}
function photoGrid(a,edit=false){
 return `<div class="photos">${a.map((v,i)=>`<div><img alt="现场照片 ${i+1}" src="${esc(v)}" data-a="photo">${edit?btn('removePhoto','','X','remove',i,'移除图片'):''}</div>`).join('')}</div>`
}
function logDialog(r){
 dialog('工作详情',`<div class="row">${tag(r.type)}${tag(r.state,stateTone(r.state))}</div><h2 class="mt">${esc(r.title)}</h2><p>${r.d} · ${esc(r.c)}区域 · ${esc(r.who)}</p>${r.co.length?'<p>协办 · '+esc(r.co.join('、'))+'</p>':''}<h3>涉及诊所</h3><p>${esc(r.sites.join('、'))}</p>${r.t?'<h3>关联任务</h3><p>'+esc(findTask(r.t)?.name||r.title)+'</p>':''}<h3>工作内容及结果</h3><p class="copy">${esc(r.summary)}</p>${r.photos.length?'<h3>现场照片</h3>'+photoGrid(r.photos):''}`,btn('close','知道了','','soft')+(!admin&&!locked(r.c)&&r.who===user&&r.c===city?btn('editLog','编辑','PencilLine','primary',r.id):''))
}
function recordForm(tid='',r=null){
 if(locked(city))return toast('月报已提交，请先由综合行政退回')
 let t=findTask(tid),d=r?.d||(date<=today()?date:today()),others=people(city).filter(p=>p!==user)
 if(d.slice(0,7)!==month||month>today().slice(0,7))return toast('未来月份暂不能填写工作记录')
 recordPhotos=r?[...r.photos]:[]
 dialog(r?'编辑工作记录':'记录工作',`<div class="row">${tag(city+'区域')}${esc(user)}</div>
 <div class="two">${input('workday','工作日期',d,'date')}${selectField('status','完成情况',states,r?.state)}</div>
 ${selectField('tid','关联任务',[['','不关联任务'],...jobs().map(t=>[t.id,t.name])],tid)}
 ${input('subject','工作标题',r?.title||t?.name||'','text','例如：空调冷凝水排查')}
 ${selectField('type','工作性质',types,r?.type||(t&&special(t)?types[1]:types[0]))}
 <h3>涉及诊所（可多选）</h3>${boxes('sites',[...SRC.sites[city],'区域公共事务'],r?.sites)}
 ${others.length?'<h3>协办人员</h3>'+boxes('co',others,r?.co):''}
 ${input('summary','工作内容及结果',r?.summary||'','area','发现了什么、采取了什么措施、结果如何？')}
 <div class="row">${filePick('pics','拍照或选照片','image/*',true)}<small>最多 6 张，自动压缩</small></div><div id="gallery">${photoGrid(recordPhotos,true)}</div>`,btn('close','取消')+btn('saveLog','保存记录','Check','primary',r?.id||''))
 $('workday').min=month+'-01';$('workday').max=month===today().slice(0,7)?today():month+'-'+last(month)
}
function saveLog(id){
 if(loading)return toast('照片正在处理，请稍候')
 let d=val('workday'),title=val('subject'),summary=val('summary'),sites=choices('sites'),t=val('tid')
 if(!d||!$('workday').validity.valid||!d.startsWith(month)||d>today())return toast('请选择本月且不晚于今天的日期')
 if(!title||!summary||!sites.length)return toast('请填写标题、工作结果并选择诊所')
 let entry={id:id||uid(),d,title,summary,sites,t,c:city,who:user,time:now(),type:val('type'),state:val('status'),co:$('co')?choices('co'):[],photos:recordPhotos}
 commit(()=>{if(id)Object.assign(findLog(id),entry);else S.logs.push(entry)},'记录已保存，日报已更新',()=>{date=d;selectedDay=false;kind='';render()})
}
async function addImages(files){
 if(loading)return
 if(recordPhotos.length+files.length>6)return toast('每条记录最多添加 6 张照片')
 let ref=recordPhotos
 loading=true
 try{for(let f of files){
 if(!f.type.startsWith('image/')||f.type.includes('svg'))throw Error()
 let img=new Image(),url=URL.createObjectURL(f)
 try{img.src=url;await img.decode();let ratio=Math.min(1,1440/Math.max(img.width,img.height)),canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 ref.push(canvas.toDataURL('image/jpeg',.81))}finally{URL.revokeObjectURL(url)}
 }}catch{toast('部分照片无法读取，请使用 JPG 或 PNG 格式')}finally{loading=false;if($('gallery'))$('gallery').innerHTML=photoGrid(recordPhotos,true)}
}
let packDraft
function publishForm(custom=false){
 packDraft=S.pack
 dialog(custom?'新增区域任务':'下发任务 · '+monthTitle(month),`${custom?tag(city+'区域'):selectField('method','任务来源',[['pack','月度任务包'],['one','临时专项任务']],'pack')}
 <div id="one" ${custom?'':'hidden'}>${input('taskname','任务名称','','text','填写任务名称')}${input('desc','工作要求','','area','检查范围、完成标准及所需材料')}${custom?selectField('assignee','主办人员',isLead()?people(city):[user],user):''}</div>
 ${custom?'':`<div id="package">
   <div class="row">${filePick('packageFile','导入原版 JSON 任务包')}${btn('packOut','导出配置包','Download','link')}</div>
   <div id="checklist">${listPack()}</div>
 </div>
 <div class="ph"><h3>下发范围</h3>${btn('toggleAreas','全选 / 清空','','link')}</div>
 ${boxes('targets',cities,cities)}`}
 ${input('due','截止日期',month+'-'+last(month),'date')}
 <p class="note">已下发的同名或同编号任务将跳过，保留原任务、完成记录和照片。已提交月报的区域不会变更。</p>`,btn('close','取消')+btn('issue',custom?'确认新增':'确认下发','Send','primary',custom?'custom':''))
}
function listPack(){
 let items=plan(packDraft,month)
 return `<h3>${monthTitle(month)} · ${items.length-20} 项专项与 20 项固定工作</h3>${boxes('specs',items.filter(special).map(x=>[x.key,x.name]),items.filter(special).map(x=>x.key))}<details><summary>固定工作明细</summary>${boxes('fixed',fixed.map(t=>[t.key,t.name]),fixed.map(x=>x.key))}</details>`
}
function issue(custom){
 let single=custom||val('method')==='one',due=val('due'),targets=custom?[city]:choices('targets')
 if(!due||!due.startsWith(month))return toast('截止日期应在所选月份内')
 let items
 if(single){if(!val('taskname'))return toast('请输入任务名称')
 items=[{key:uid(),name:val('taskname'),desc:val('desc'),group:custom?'区域自建':'临时专项'}]}
 else{let a=choices('specs').concat(choices('fixed'));items=plan(packDraft,month).filter(x=>a.includes(x.key))}
 if(!items.length||!targets.length)return toast('请选择任务及下发区域')
 let allowed=targets.filter(c=>!locked(c)),fresh=[]
 for(let c of allowed)for(let t of items)if(!jobs(c).some(x=>x.key===t.key||x.name===t.name))fresh.push([c,t])
 if(!fresh.length)return toast('没有新增任务，重复任务及已提交区域已跳过')
 let time=now(),owner=custom?val('assignee'):''
 commit(()=>{let n=0
 for(let [c,t] of fresh)if(addJob(S,c,month,t,due,owner))n++
 if(!single)S.pack=packDraft
 S.history.push({m:month,targets:[...new Set(fresh.map(x=>x[0]))],time,count:n,label:single?items[0].name:'月度任务包'})},'已新增 '+fresh.length+' 项区域任务',()=>go('tasks'))
}
function saveDraft(submit){
 let key=city+month,summary={sum:val('sum'),plan:val('plan')}
 if(submit){
 if(!logs().length)return toast('本月还没有工作记录')
 if(!summary.sum)return toast('请补充本月总结')
 dialog('确认提交区域月报',`<p>${city}区域 · ${monthTitle(month)}，共 ${logs().length} 条记录。还有 ${jobs().filter(t=>!done(t)).length} 项任务未完成。</p><p>提交后本月记录将锁定。如需补充，可由综合行政退回。</p>`,btn('close','继续编辑')+btn('finalize','确认提交','Send','primary'));return
 }
 commit(()=>S.drafts[key]=summary,'草稿已保存')
}
function submitReport(){
 let s=measure(city),key=city+month
 if(!isLead()||locked(city)||!val('sum'))return
 commit(()=>{
 S.drafts[key]={sum:val('sum'),plan:val('plan')}
 S.reports.push({id:uid(),v:(latest()?.v||0)+1,c:city,m:month,who:user,time:now(),oa:oaSlice(city,month+'-01',boundMonth(month)),state:'已提交',...S.drafts[key],n:s.n,b:s.b,rows:structuredClone(logs()),tasks:jobs().map(t=>({title:t.name,state:result(t)}))})
 },'区域月报已提交')
}
function review(r){
 let external=S.inbox.includes(r),can=admin&&r.state==='已提交'&&!external
 dialog(r.c+'区域 · '+monthTitle(r.m)+'月报',`<div class="row">${tag(r.state,stateTone(r.state))}第 ${r.v} 版 · ${esc(r.who)} · ${r.time}</div>
 ${external?'<p class="note">来自其他设备，仅供查阅。反馈请联系提交人。</p>':''}${oaPanel(r.oa||oaSlice(r.c,r.m+'-01',boundMonth(r.m)))}${reportBody(r)}<details><summary>任务清单</summary>${r.tasks.map(t=>'<p>'+esc(t.title)+'　'+esc(t.state)+'</p>').join('')}</details>
 ${can?input('reason','评审意见','','area','退回时请说明需要补充的内容'):r.reason?'<p class="note">评审意见　'+esc(r.reason)+'</p>':''}`,
 btn('pdf','下载 PDF','Download','primary',r.id)+updatePDFButton(r)+btn('printReport','打印','Printer','soft',r.id)+(!external?btn('exportReport','导出月报包','Download','soft',r.id):'')+(can?btn('reject','退回补充','','soft',r.id)+btn('approve','通过','Check','primary',r.id):''))
 modal.dataset.review=r.id
}
function dataTools(){
 return `<p class="note">${mem?'浏览器存储不可用，请先备份。':'当前为'+(mode==='demo'?'演示空间，含模拟人员及工作记录':'空白试用空间，独立于演示数据')+'。仅保存在当前设备和浏览器，尚未连接服务器。'}</p><div class="row">${btn('mode',mode==='demo'?'切换到空白试用':'返回演示空间','RefreshCw','primary')}${btn('profile','切换角色','UsersRound')}</div>
 <h3>完整备份</h3><p>包含当前空间的任务、成员、照片和月报，可在另一台设备恢复。妥善保管本地文件。</p><div class="row">${btn('backup','导出完整备份','Download')}${filePick('restore','恢复完整备份')}</div>
 <h3>原区域版迁移</h3><p>导入旧版「任务看板备份」用于历史查阅。照片、缺失的日期和人员无法从旧 JSON 恢复，不计入当月任务。</p>${filePick('legacy','导入旧版备份')}
 ${S.archives.map((a,i)=>btn('archive',a.regionName+' · '+a._t.slice(0,10),'History','history',i)).join('')}`
}
