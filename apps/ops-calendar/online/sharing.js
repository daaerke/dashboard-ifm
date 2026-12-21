// 公开页只接收服务端审核过的副本，区域原稿另行保留。
function approvalReminders(){
 const n=S.members.filter(m=>m.role==='pending').length,m=pendingBriefs().length
 if(!n&&!m)return ''
 return '<div class="row card" style="margin:0 0 16px;gap:12px;flex-wrap:wrap"><strong>待处理</strong>'+
 (n?btn('go','人员待授权 '+n+' 人','UsersRound','soft','team'):'')+
 (m?btn('go','快报待审核 '+m+' 份','FileCheck2','soft','studio'):'')+'</div>'
}
const visibility=b=>b.visibility||'区域内'
const ownBrief=b=>admin||isLead()||b.writer===cloudMe.code
const pendingBriefs=()=>S.briefs.filter(b=>visibility(b)==='待审核')
function briefLink(b,shared=false){
 return `<button type="button" class="taskrow" data-a="${shared?'readShared':'pastBrief'}" data-id="${esc(b.id)}"><span class="symbol">${ico('FileText')}</span><div><strong>${esc(b.title)}</strong><small>${esc(b.c)}区域 · 第 ${b.v} 版 · ${shared?'公开于 '+esc(b.published):b.start+' 至 '+b.end}</small></div>${tag(shared?'全国公开':visibility(b),shared?'green':'blue')}${ico('ChevronRight',15)}</button>`
}
function sharedPanel(){
 let queue=admin?pendingBriefs():[],list=S.shared.slice().sort((a,b)=>b.published.localeCompare(a.published))
 return (queue.length?panel('快报待审核 · 全部月份',queue.map(b=>briefLink(b)).join(''),tag(queue.length+' 份','orange'),'mt'):'')+
 `<details class="card mt shareList" ${managerView()?'open':''}><summary>全国公开快报　${tag(list.length+' 份','green')}</summary><p>所有月份 · 仅已获日历权限的同事可见</p>${list.map(b=>briefLink(b,true)).join('')||empty('暂无审核通过的全国快报')}</details>`
}
function managerStudio(){
 const reports=S.reports.filter(r=>r.m===month).reverse()
 const briefs=S.briefs.filter(b=>b.start<=boundMonth(month)&&b.end>=month+'-01').reverse()
 return head(city+'区域工作成果','','区域管理者 · 只读')+`<div class="studioGrid"><div class="stack">${panel('区域月报',reports.map(r=>btn('review','第 '+r.v+' 版 · '+r.time+' · '+r.state,'FileText','history',r.id)).join('')||empty('暂无已提交月报'))}${panel('区域快报',briefs.map(b=>briefLink(b)).join('')||empty('本月暂无快报'))}</div>${panel('本月数据范围',oaPanel(oaSlice(city,month+'-01',boundMonth(month))))}</div>`+sharedPanel()
}
function shareButtons(b){
 if(managerView()||!ownBrief(b))return ''
 const v=visibility(b)
 if(v==='待审核')return admin?btn('moderate','审核公开申请','FileCheck2','primary',b.id):btn('cancelShare','撤回申请','','soft',b.id)
 if(v==='全国公开')return admin?btn('stopShare','撤下公开','','soft',b.id):''
 if(v==='已替代')return ''
 return (v==='已退回'?btn('reviseBrief','修改为新版','','soft',b.id):'')+btn('requestShare','申请全国公开','Send','soft',b.id)
}
function shareHeader(b){
 return `<div class="row">${tag(visibility(b),visibility(b)==='全国公开'?'green':'blue')}${esc(b.c)}区域 · ${esc(b.who)}</div>${b.feedback?'<p class="note">退回原因　'+esc(b.feedback)+'</p>':''}`
}
function shareConfirm(b,action){
 const review=action==='review'
 const titles={review:'审核全国公开申请',request:'申请全国公开',unpublish:'撤下全国公开快报',cancel:'撤回公开申请'}
 const desc={review:'请核对正文和选图，确认不含患者、人员隐私等敏感信息。通过后，所有已授权的日历用户可查看本版，之前公开的同系列版本将被替换。',request:'综合行政审核通过后，所有已授权的日历用户都能看到本版正文、所选照片和展示的 OA 统计。不会自动发群。',unpublish:'撤下后，全国快报列表不再展示本版。已下载的副本无法收回。',cancel:'本版将保留在区域快报记录中，暂不公开。'}
 const content=modal.querySelector('.flyer').outerHTML
 dialog(titles[action],`<p class="note">${desc[action]}</p>${content}${review?input('reviewNote','退回原因（退回必填）','','area'):''}`,
 btn('pastBrief','返回','','soft',b.id)+(review?btn('doReject','退回修改','','soft',b.id)+btn('doApprove','通过并公开','Check','primary',b.id):btn('do'+action,action==='request'?'确认提交':'确认'+titles[action],'','primary',b.id)))
}
function sharingAction(a,id){
 if(a==='copyInvite'){navigator.clipboard.writeText(location.origin+'/calendar/').then(()=>toast('已复制日历入口')).catch(()=>toast('请手动复制日历地址'));return true}
 if(a==='readShared'){viewBrief(S.shared.find(b=>b.id===id),true,true);return true}
 const b=S.briefs.find(x=>x.id===id)
 if(!b)return false
 const ask={moderate:'review',requestShare:'request',stopShare:'unpublish',cancelShare:'cancel'}[a]
 if(ask){shareConfirm(b,ask);return true}
 if(a==='reviseBrief'){
 draftBrief=structuredClone(b);draftBrief.oa=oaSlice(b.c,b.start,b.end,b.category)
 editBrief(true);return true
 }
 const op={doApprove:'approve',doReject:'reject',dorequest:'request',dounpublish:'unpublish',docancel:'cancel'}[a]
 if(!op)return false
 let reason=op==='reject'?val('reviewNote'):''
 if(op==='reject'&&(!reason||reason.length>500)){toast('请填写退回原因，最多 500 字');return true}
 push({op:'visibility',actor:cloudMe.code,request:uid(),data:{id,action:op,before:visibility(b),round:b.round||0,reason}},
 ({approve:'已在全国快报中公开',reject:'已退回修改',request:'已提交综合行政审核',cancel:'已撤回申请',unpublish:'已撤下公开快报'})[op])
 return true
}
