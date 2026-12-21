const $=id=>document.getElementById(id), app=$('app'), modal=$('modal'), light=$('light')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ico=(k,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICONS[k]||ICONS.Circle).map(([t,a])=>'<'+t+' '+Object.entries(a).map(([p,v])=>p+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
const btn=(a,label,i='',c='soft',id='',tip='')=>`<button type="button" data-a="${a}" data-id="${esc(id)}" class="${c}" ${tip?'title="'+esc(tip)+'" aria-label="'+esc(tip)+'"':''}>${i?ico(i):''}${esc(label)}</button>`
const opt=(a,sel)=>a.map(v=>{let [key,label]=Array.isArray(v)?v:[v,v];return `<option value="${esc(key)}" ${key===sel?'selected':''}>${esc(label)}</option>`}).join('')
const tag=(label,c='')=>`<span class="tag ${c}">${esc(label)}</span>`
const pad=n=>String(n).padStart(2,'0'),uid=()=>crypto.getRandomValues(new Uint32Array(3)).join('-')
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10), now=()=>new Date(Date.now()+28800000).toISOString().slice(0,16).replace('T',' ')
const monthTitle=m=>m.slice(0,4)+'年'+Number(m.slice(-2))+'月',md=d=>Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日'
const last=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate()
const cities=Object.keys(SRC.sites),types=['日常巡检','计划性维保','临时工作','主动预防','改善优化','协调支持'],states=['已完成','进行中','待协调']
const tones=['','blue','orange','purple','green','gray'], stateTone=x=>x==='已完成'||x==='已通过'?'green':x==='已提交'||x==='进行中'?'blue':x==='未提交'?'gray':'orange'
const navA=[['home','全国概览','LayoutDashboard'],['tasks','任务管理','ClipboardList'],['logs','工作记录','NotebookPen'],['reports','月报评审','FileCheck2'],['studio','成果中心','BookOpen'],['team','人员与区域','UsersRound'],['data','数据管理','Database']]
const navR=[['home','工作台','LayoutDashboard'],['tasks','任务日历','CalendarDays'],['logs','工作日报','NotebookPen'],['reports','区域月报','FileText'],['studio','成果中心','BookOpen']]
let handset=false,person='';let admin=!matchMedia('(max-width:760px)').matches,page='home',city=cities[0],user='',filter='',kind='',query='',date=today(),month=date.slice(0,7),mode='demo',db,recordPhotos=[],loading=false,saving=false,mem=false,S,selectedDay=false
const people=c=>S.team[c],leader=c=>people(c)[0],isLead=()=>user===leader(city),special=t=>t.group==='专项任务'
const jobs=(c=city,m=month)=>S.tasks.filter(t=>t.c===c&&t.m===m)
const logs=(c=city,m=month)=>S.logs.filter(r=>(!c||c===r.c)&&r.d.startsWith(m)).sort((a,b)=>b.d.localeCompare(a.d)||b.time.localeCompare(a.time))
const latest=(c=city)=>S.reports.filter(r=>r.c===c&&r.m===month).at(-1)
const stage=c=>latest(c)?.state||'未提交', locked=c=>['已提交','已通过'].includes(stage(c))
const done=t=>S.logs.some(r=>r.t===t.id&&r.state==='已完成'),result=t=>done(t)?'已完成':logs(t.c,t.m).find(r=>r.t===t.id)?.state||'待处理'
const improvements=r=>types.slice(3,5).includes(r.type),percent=(a,b)=>b?Math.round(a*100/b):0
function measure(c){let a=jobs(c),l=logs(c),n=a.filter(done).length;return {n,b:a.length,p:percent(n,a.length),l:l.length,imp:l.filter(improvements).length}}
const spec=(v)=>({key:v.id,name:v.name,group:'专项任务',desc:[v.desc,...[1,2,3,4].map(i=>v['w'+i]?'第'+i+'周 · '+v['w'+i]:''),v.out?'交付 · '+v.out:''].filter(Boolean).join('\n')})
const fixed=SRC.fixed.flatMap(f=>f.items.map((name,i)=>({key:f.id+'-'+i,name,group:f.title,desc:'固定工作 · '+f.title})))
function plan(pack,m){return [...pack.months[Number(m.slice(5))].selected.map(id=>spec(pack.specs[id])),...fixed]}
function addJob(s,c,m,t,due,owner=''){
 if(s.tasks.some(x=>x.m===m&&x.c===c&&(x.key===t.key||x.name===t.name)))return false
 s.tasks.push({...t,id:uid(),m,c,due,owner:owner||s.team[c][0]});return true
}
function seed(demo){
 let s={schema:'zz-ops-v1',rev:0,briefs:[],team:Object.fromEntries(cities.map(c=>[c,[c+'运维岗']])),tasks:[],logs:[],reports:[],history:[],inbox:[],pack:SRC.pack,drafts:{},archives:[]}
 if(!demo)return s
 s.team.深圳=['深圳运维岗','深圳协办岗']
 let m=today().slice(0,7),day=+today().slice(-2),items=plan(s.pack,m)
 for(let [i,c] of cities.entries()){
  let a=items.map((t,k)=>({...t,id:uid(),c,m,due:m+'-'+pad(last(m)),owner:s.team[c][0]}))
  s.tasks.push(...a)
  let n=Math.min([14,19,10,16,12,18,11,15,8,17,13,9][i],a.length-1)
  for(let k=0;k<n;k++){
   let t=a[(k+items.length-1)%items.length],d=m+'-'+pad(Math.max(1,day-Math.floor((n-k)*1.1)-i%4))
   s.logs.push({id:uid(),d,c,t:t.id,title:t.name,sites:[SRC.sites[c][k%SRC.sites[c].length]],type:special(t)?types[1]:types[0],state:states[0],summary:'按计划完成'+t.name+'，现场检查结果已记录。',who:t.owner,co:[],photos:[],time:d+' 10:20'})
  }
  if(i%3!==2)s.logs.push({id:uid(),d:today(),c,t:'',title:['空调冷凝水排查','巡检记录优化','排水隐患排查','门窗五金加固'][i%4],sites:[SRC.sites[c][0]],type:types[3+i%2],state:i===1?states[2]:states[0],summary:['巡查发现冷凝水管有积水，完成疏通并复查。','整理巡检清单，待确认各诊室点位。','复查排水点位，已完成清理。','检查门窗限位件，已对松动位置加固。'][i%4],who:s.team[c][0],co:[],photos:[],time:today()+' '+pad(15-i)+':20'})
 }
 s.history.push({time:m+'-01 09:00',label:'示例任务包',m,targets:cities,count:s.tasks.length})
 return s
}
function toast(msg){let tip=$('toast');if(!tip){tip=document.createElement('div');tip.id='toast';tip.setAttribute('role','status')};(modal.open?modal:document.body).append(tip);$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),3400)}
function storeState(write=false){
 if(mem)return Promise.resolve(S)
 return new Promise((resolve,reject)=>{
 let tx=db.transaction('states',write?'readwrite':'readonly'),os=tx.objectStore('states'),req=os.get(mode),v,conflict=false
 req.onsuccess=()=>{v=req.result;if(write){if((v?.rev||0)!==S.rev){conflict=true;tx.abort();return}os.put({...S,rev:S.rev+1},mode)}}
 tx.onabort=()=>reject(new Error(conflict?'数据已在其他窗口更新，请刷新后重试':'保存失败，请检查浏览器可用空间'))
 tx.oncomplete=()=>{if(write)S.rev++;resolve(v)}
 })
}
async function loadMode(name){
 mode=name
 S=mem?null:await storeState()
 if(S)S.inbox??=[]
 if(!S){S=seed(name==='demo');if(name==='demo'){month=today().slice(0,7)
 for(let c of ['上海','北京','武汉']){
 let s=measure(c),rows=structuredClone(logs(c)),summary={sum:'本月完成 '+s.n+' 项任务，持续跟进未完成事项。',plan:'复查上月未销项隐患，按计划推进专项工作。'}
 S.drafts[c+month]=summary
 S.reports.push({id:uid(),v:1,c,m:month,who:leader(c),time:now(),state:c==='北京'?'已通过':'已提交',...summary,n:s.n,b:s.b,rows,tasks:jobs(c).map(t=>({title:t.name,state:result(t)}))})
 }} if(!mem)await storeState(true)}
 city=cities[0];user=leader(city);date=today();month=date.slice(0,7)
 go('home')
}
async function commit(fn,msg,after){
 if(saving)return
 saving=true;document.body.classList.add('writing')
 let old=structuredClone(S)
 try{fn();await storeState(true)}catch(e){S=old;saving=false;document.body.classList.remove('writing');toast(e.message);return}
 saving=false;document.body.classList.remove('writing');modal.close();if(after)after();else render();toast(msg)
}
window.addEventListener('beforeunload',e=>{if(saving||loading){e.preventDefault();e.returnValue=true}})
async function init(){
 try{db=await new Promise((resolve,reject)=>{let q=indexedDB.open('zz-calendar-preview-01',1);q.onupgradeneeded=()=>q.result.createObjectStore('states');q.onsuccess=()=>resolve(q.result);q.onerror=reject})}
 catch{mem=true}
 let name='demo';try{name=localStorage.getItem('zz-cal-mode')==='trial'?'trial':'demo'}catch{}
 await loadMode(name)
}
