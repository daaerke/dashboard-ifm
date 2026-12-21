/* 在浏览器内生成中文长图和分页 A4 月报。照片只从当前会话可读的日历记录获取。 */
const sea='#006d81',deep='#123649',mist='#edf6f6',steel='#4e6875'
function painter(canvas){
 let p=canvas.getContext('2d')
 const font=(size,bold)=>{p.font=(bold?'600 ':'400 ')+size+'px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",system-ui,sans-serif';p.textBaseline='top'}
 const box=(x,y,w,h,color,rad=0)=>{p.fillStyle=color;p.beginPath();if(p.roundRect)p.roundRect(x,y,w,h,rad);else p.rect(x,y,w,h);p.fill()}
 const write=(v,x,y,size,col=deep,bold=false)=>{font(size,bold);p.fillStyle=col;p.fillText(String(v),x,y)}
 const lines=(v,width,size,bold=false)=>{
  font(size,bold);let out=[]
  for(let part of String(v??'').replace(/\r/g,'').split('\n')){
   let line=''
   for(let ch of part){if(line&&p.measureText(line+ch).width>width){out.push(line);line=''}line+=ch}
   out.push(line)
  }
  return out
 }
 const picture=(img,x,y,w,h)=>{let k=Math.min(w/img.width,h/img.height);p.drawImage(img,x+(w-k*img.width)/2,y+(h-k*img.height)/2,k*img.width,k*img.height)}
 return {box,write,lines,picture}
}
async function getPic(src){
 const img=new Image()
 img.src=src
 try{await img.decode();return img}catch{throw Error('照片读取失败，请核对网络和登录状态。未导出缺图文件。')}
}
function encodeCanvas(c,kind='image/jpeg'){
 return new Promise((yes,no)=>c.toBlob(x=>x?yes(x):no(Error('图片尺寸过大，请精简照片后重试')),kind,.93))
}
async function poster(b){
 let c=document.createElement('canvas');c.width=1000
 let g=painter(c),plan=[],y=0
 function line(t,size,color=deep,bold=false,space=1.55){
  let v=String(t).replace(/\s+/g,' ').trim()
  if(!v)return
  for(let s of g.lines(v,872,size,bold)){let yy=y;plan.push(()=>g.write(s,64,yy,size,color,bold));y+=Math.ceil(size*space)}
 }
 function rect(x,w,h,color,r=0){let yy=y;plan.push(()=>g.box(x,yy,w,h,color,r))}
 y=46
 let mark=await getPic(logo)
 plan.push(()=>g.picture(mark,62,38,233,70))
 plan.push(()=>g.write(mode==='demo'?'演示数据  /  区域运维':'后勤服务  /  区域运维',612,58,28,sea,true))
 y=142;let top=y;y+=51
 line(b.title,54,'#fff',true,1.35);y+=13;line(b.start+'   至   '+b.end,31,'#d9f5f7');y+=37
 let h=y-top;plan.unshift(()=>g.box(0,top,1000,h,sea));y+=43
 line('OA 维修工单'+(b.oa.count===null?'':'  ·  '+b.oa.scope),31,sea,true)
 if(b.oa.count!==null){line('报修 '+b.oa.count+' 单     审批同意并完结 '+b.oa.closed+' 单',40,deep,true);line('分别按提交日和完结日统计，城市口径，不与日历相加。',26,steel)}
 line(b.oa.status,28,steel)
 if(b.k==='专项'&&b.category!=='不关联')line('同期同类工单仅作背景，不代表专项完成量。',27,steel)
 for(let [i,r] of b.rows.entries()){
  y+=33;rect(64,872,2,'#dce9eb');y+=36
  line('0'+(i+1)+'   /   '+r.d+'    '+r.state,27,sea,true)
  y+=7;line(r.title,39,deep,true,1.4);y+=10;line(r.text,32)
  if(r.photos.length){let pic=await getPic(r.photos[0]),hei=Math.round(Math.min(495,872*pic.height/pic.width));y+=21
  let yy=y;rect(64,872,hei,mist,12);plan.push(()=>g.picture(pic,64,yy,872,hei));y+=hei}
 }
 if(b.note){y+=30;line('服务提醒',29,sea,true);line(b.note,31,deep)}
 y+=38;rect(0,1000,92,mist);y+=24;line('卓正医疗    ·    '+b.c+'区域运维',28,sea,true);y+=23
 if(y>15300)throw Error('内容较多，请减少图片或缩短文案')
 c.height=Math.ceil(y);g=painter(c);g.box(0,0,c.width,c.height,'#fff');plan.forEach(x=>x())
 return encodeCanvas(c,'image/png')
}
function pdfFile(parts){
 const blocks=[],offset=[0];let pos=0
 const put=x=>{if(typeof x==='string')x=new TextEncoder().encode(x);blocks.push(x);pos+=x.size??x.length}
 const obj=(id,...data)=>{offset[id]=pos;put(id+' 0 obj\n');data.forEach(put);put('\nendobj\n')}
 put('%PDF-1.4\n%âãÏÓ\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Count '+parts.length+' /Kids ['+parts.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')
 parts.forEach((image,i)=>{
  const n=3+i*3,cmd='q 595.28 0 0 841.89 0 0 cm /P Do Q\n'
  obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /P '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>')
  obj(n+1,'<< /Type /XObject /Subtype /Image /Width 1400 /Height 1980 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length '+image.size+' >>\nstream\n',image,'\nendstream')
  obj(n+2,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'endstream')
 })
 let start=pos
 put('xref\n0 '+offset.length+'\n0000000000 65535 f \n')
 offset.slice(1).forEach(n=>put(String(n).padStart(10,'0')+' 00000 n \n'))
 put('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
 return new Blob(blocks,{type:'application/pdf'})
}
async function monthlyPDF(r){
 const c=document.createElement('canvas');c.width=1400;c.height=1980
 const g=painter(c),mark=await getPic(logo),pages=[]
 let y=0,heading=''
 const brand=mode==='demo'?'演示数据 · ':''
 const vor=r.v?'第 '+r.v+' 版 · '+r.state:'草稿'
 function begin(){
 g.box(0,0,1400,1980,'white');g.picture(mark,88,60,255,80)
 g.write(brand+r.c+'区域  /  '+monthTitle(r.m)+'  /  '+vor,677,85,28,steel,true)
 g.box(90,165,1220,3,sea);y=218
 }
 async function end(){
 g.box(90,1860,1220,2,'#dae6e9')
 g.write('综合行政  ·  区域运维工作月报      内部使用',90,1890,25,steel)
 g.write('第 '+(pages.length+1)+' 页',1182,1890,25,steel)
 pages.push(await encodeCanvas(c))
 }
 async function room(n){if(y+n<=1816)return;await end();begin();if(heading){g.write(heading+'（续）',90,y,36,sea,true);y+=78}}
 async function line(v,size=30,col=deep,bold=false){
 if(!v)return
 for(let s of g.lines(v,1210,size,bold)){await room(size*1.6);g.write(s,92,y,size,col,bold);y+=Math.ceil(size*1.6)}
 }
 async function section(label,hard=false){
 if(hard||y>1590){await end();begin()}else y+=24
 heading=label;g.box(90,y+5,8,40,sea);g.write(label,119,y,37,sea,true);y+=75
 }
 begin()
 g.write('区域运维工作月报',90,y,63,deep,true);y+=104
 await line('提交人  '+(r.who||'未指定')+'     '+(r.time||'尚未提交'),28,steel)
 const highlights=r.rows.filter(improvements),waiting=r.rows.filter(x=>x.state!=='已完成')
 y+=35
 ;[['计划完成',r.n+' / '+r.b],['日历记录',r.rows.length+' 条'],['预防与改善',highlights.length+' 条'],['待跟进',waiting.length+' 条']].forEach(([label,v],i)=>{
 let left=90+i*310;g.box(left,y,288,164,mist,14);g.write(label,left+26,y+26,28,steel);g.write(v,left+26,y+78,44,sea,true)
 })
 y+=190
 const o=r.oa||oaSlice(r.c,r.m+'-01',boundMonth(r.m))
 await section('维修工单')
 await line(oaLine(o),31)
 await line('提交日统计报修，完结日统计审批同意的工单。按诊所城市汇总，和工作日历分别计数。',26,steel)
 await line('数据快照 '+(o.cut||'待同步')+(r.oa?' · 提交时留存':' · 导出时核对'),26,steel)
 await section('本月工作总结');await line(r.sum||'未填写')
 await section('下月重点与支持需求');await line(r.plan||'未填写')
 if(r.reason){await section('审核意见');await line(r.reason)}
 if(highlights.length&&y<1460){
 await section('主动预防与改善 · 本月选摘')
 for(let x of highlights.slice(0,2)){if(y>1610)break;await line(x.d.slice(5)+'　'+x.title+' · '+x.state,29,sea,true);await line(x.summary.length>66?x.summary.slice(0,65)+'…':x.summary,28)}
 }
 await section('月度计划执行',true)
 if(!r.tasks.length)await line('本月未下发计划任务。')
 for(const t of r.tasks){
 const ls=g.lines(t.title,965,29);await room(32+ls.length*41);let top=y
 for(let x of ls){g.write(x,94,y,29);y+=41}
 g.write(t.state,1105,top,29,t.state==='已完成'?sea:'#a75b0d',true);y+=10;g.box(90,y,1220,1,'#dbe7e9');y+=12
 }
 const detail=async (x,photos=false)=>{
 await room(photos&&x.photos.length?690:267);y+=8;await line(x.d+'   ·   '+x.type+'   ·   '+x.state,27,sea,true)
 await line(x.title,33,deep,true)
 await line([x.who,...x.co].join('、')+'  /  '+x.sites.join('、'),26,steel)
 await line(x.summary)
 if(photos)for(let i=0;i<x.photos.length;i+=2){
 if(y+460>1816){await room(520);await line(x.d+' · '+x.title+'（现场照片）',26,steel)}y+=10
 for(let j=i;j<Math.min(i+2,x.photos.length);j++){
 let pic=await getPic(x.photos[j]),left=90+(j-i)*620
 g.box(left,y,595,385,mist,10);g.picture(pic,left,y,595,385)
 }
 y+=396
 }
 y+=21;g.box(90,y,1220,2,'#deeaeb');y+=24
 }
 await section('主动预防与改善',y>1440)
 if(!highlights.length)await line('本月暂无主动预防或改善记录。',28,steel)
 for(const x of highlights)await detail(x,true)
 await section('待跟进事项')
 if(!waiting.length)await line('本月无进行中或待协调的工作记录。',28,steel)
 for(let x of waiting)await line(x.d+'　'+x.title+' · '+x.state)
 let others=r.rows.filter(x=>!improvements(x))
 if(others.length){await section('其他工作与现场记录',y>1430);for(let x of others)await detail(x,true)}
 await end()
 return pdfFile(pages)
}
function draftMonth(){
 let s=measure(city),d=S.drafts[city+month]||{}
 return {c:city,m:month,n:s.n,b:s.b,who:leader(city),rows:logs(),tasks:jobs().map(t=>({title:t.name,state:result(t)})),sum:$('sum')?val('sum'):d.sum,plan:$('plan')?val('plan'):d.plan}
}
async function produce(format,id,currentOA=false){
 if(busyOutput)return toast('文件正在生成，请稍候')
 busyOutput=true;toast('正在排版，请稍候…')
 try{
 const isPDF=format==='pdf',original=isPDF?(id==='draft'?draftMonth():byReport(id)):activeBrief
 const r=currentOA?{...original,oa:null}:original
 const blob=await (isPDF?monthlyPDF(r):poster(r))
 let name=(mode==='demo'?'演示_':'')+r.c+'区域_'+(isPDF?r.m+'_运维月报'+(r.v?'_V'+r.v:'_草稿')+(currentOA?'_OA更新至'+oaSource().end:'')+'.pdf':r.start+'_'+r.end+'_'+r.k+'快报'+(r.v?'_V'+r.v:'')+'.png')
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),180000)
 if(!isPDF&&$('outputArea'))$('outputArea').innerHTML='<p>若浏览器未直接下载，请长按图片保存。</p><img class="posterImg" src="'+a.href+'" alt="快报长图">'
 toast('文件已生成')
 }catch(e){toast(e.message||'文件生成失败，请重试')}finally{busyOutput=false}
}
