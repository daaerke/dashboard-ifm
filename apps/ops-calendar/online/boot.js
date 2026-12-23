'use strict'
async function boot(){
 const panel=document.getElementById('signin'),msg=document.getElementById('message'),link=document.getElementById('auth')
 try{
 let r=await fetch('/calendar/state',{cache:'no-store',signal:AbortSignal.timeout(18000)})
 if(r.status===401){msg.textContent='请使用卓正医疗企业账号登录。';link.hidden=false;return}
 if(!r.ok)throw Error()
 let data=await r.json()
 if(!data.me)throw Error()
 if(!['admin','office','manager','lead','member'].includes(data.me.role)){
 msg.textContent=data.me.role==='pending'?'日历已登记，等待分配权限。请将以下识别码交给综合行政核对，分配后点「刷新状态」。识别码 '+data.me.code:'此账号已停用，请联系综合行政。'
 document.getElementById('retry').hidden=false
 const out=document.getElementById('quit');out.hidden=false
 out.onclick=async()=>{await fetch('/calendar/logout',{method:'POST',headers:{'X-OM':'1','Content-Type':'application/json'},body:'{}'});location.reload()}
 return
 }
 window.omInitial=data
 const script=document.createElement('script')
 script.src='/calendar/app.js'
 script.onerror=()=>{msg.textContent='加载失败，请刷新重试';document.getElementById('retry').hidden=false}
 script.onload=()=>panel.remove()
 document.head.append(script)
 }catch{msg.textContent='暂时无法连接，请稍后重试。';document.getElementById('retry').hidden=false}
}
boot()
