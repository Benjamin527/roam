// Settings are keyed by timeline chapter, never by city, vehicle or photo ID.
const storageKey='roam.cinema.parts.2'
const settingsURL='/api/memories/animation'
const config=new Map(), dirty=new Map()
let writing=false, storageMessage='', cameraPart=-1, audition=-1
const seconds=(k,fallback)=>config.get(k)?.hold??fallback
function applySetting(k, value){
 if(!validSetting(String(k),value))return
 if(value&&Object.keys(value).length)config.set(k,value)
 else config.delete(k)
 project[k]=config.get(k)?.style??presets[k]
}
function statusLine(message){
 storageMessage=message
 const target=$('#saveState')
 if(target)target.textContent=message
}
async function loadSettings(){
 try{
  let saved
  if(Dr){
   const res=await fetch(settingsURL,{cache:'no-store'})
   if(!res.ok)throw Error()
   saved=await res.json()
  }else saved=JSON.parse(localStorage.getItem(storageKey)||'{}')
  if(!Object.keys(saved).length&&(!Dr||!Object.keys(readDraft()).length)){
   const legacy=JSON.parse(localStorage.getItem('roam.cinema.styles.1')||'null')
   if(Array.isArray(legacy))legacy.forEach((style,k)=>{
    if(style!==presets[k])applySetting(k,{style})
   })
   if(config.size)persist([...config.keys()],['style'])
  }else for(const [k,v] of Object.entries(saved))applySetting(+k,v)
 }catch{statusLine('未能读取设置，请检查登录或浏览器存储')}
 resumeDraft()
}
const draftKey='roam.cinema.pending.1'
const oldDraftKey='roam.pending.cuts.v1'
const fields=['style','camera','hold']
function readDraft(){
 let saved={}
 try{saved=JSON.parse(localStorage.getItem(draftKey)||'{}')}catch{}
 let legacy={}
 try{legacy=JSON.parse(sessionStorage.getItem(oldDraftKey)||'{}')}catch{}
 return updateDraft(legacy,Object.entries(saved||{}))
}
function rememberDraft(changes,acknowledge=false){
 const next=updateDraft(readDraft(),changes,acknowledge)
 const value=Object.keys(next).length?JSON.stringify(next):null
 try{
  if(value)localStorage.setItem(draftKey,value)
  else localStorage.removeItem(draftKey)
 }catch{
  try{
   if(value)sessionStorage.setItem(oldDraftKey,value)
   else sessionStorage.removeItem(oldDraftKey)
  }catch{}
  return false
 }
 try{sessionStorage.removeItem(oldDraftKey)}catch{}
 return true
}
function resumeDraft(refresh=false){
 if(!Dr||writing)return
 const saved=Object.entries(readDraft())
 for(const [key,patch] of saved){
  const k=Number(key)
  const pending={...dirty.get(k),...patch}
  applySetting(k,mergeSetting(config.get(k),pending))
  dirty.set(k,pending)
 }
 if(refresh&&saved.length)refreshSettings()
 if(dirty.size)flushChanges()
}
function refreshSettings(){
 if(exporting)return
 Xc()
 if(Ke)switchCamera(Ke,true)
 Ge.dispatchEvent(new Event('settings-synced'))
}
function saveLocal(){
 try{
  localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(config)))
  localStorage.removeItem('roam.cinema.styles.1')
  statusLine('已保存到此浏览器')
  return true
 }catch{statusLine('无法保存，设置仅本次有效');return false}
}
function persist(keys,changed=fields){
 if(!Dr)return saveLocal()
 const edits=snapshotFields(config,keys,changed)
 for(const [k,patch] of edits)dirty.set(k,{...dirty.get(k),...patch})
 rememberDraft(edits)
 flushChanges()
}
async function sendSettings(changes,fillOnly=false){
 const res=await fetch(settingsURL,{method:'PATCH',headers:{'X-Roam':'1','Content-Type':'application/json',
  ...(fillOnly?{'X-Roam-Fill':'1'}:{})},body:JSON.stringify(changes),keepalive:true})
 if(!res.ok)throw Error('无法同步，请检查网络或重新登录')
 return (await res.json()).updated
}
async function flushChanges(){
 if(writing||!dirty.size)return
 writing=true
 statusLine('正在保存…')
 try{
  while(dirty.size){
   const batch=new Map(dirty)
   const updated=await sendSettings(Object.fromEntries(batch))
   let refresh=false
   for(const [k,v] of batch){
    if(dirty.get(k)!==v)continue
    dirty.delete(k)
    if(fields.some(name=>config.get(k)?.[name]!==updated[k]?.[name])){
     applySetting(k,updated[k]);refresh=true
    }
   }
   rememberDraft(batch,true)
   if(refresh)refreshSettings()
  }
  statusLine('已保存到 Roam')
  try{localStorage.removeItem('roam.cinema.styles.1')}catch{}
 }catch{
  statusLine('保存失败 · 点此重试')
  An(rememberDraft(dirty)?'改动已存入本机，联网或重新打开后会重试':'本机存储不可用，请保持此页打开并重试')
 }finally{writing=false}
}
window.addEventListener('online',()=>resumeDraft(true))
function backupSettings(){
 return Object.fromEntries(config)
}
async function restoreSettings(saved){
 if(saved===undefined)return ''
 if(typeof saved!=='object'||Array.isArray(saved)||!Object.entries(saved).every(([k,v])=>v&&validSetting(k,v)))
  return '，设置无效，已跳过'
 let incoming=saved
 if(Dr){
  try{incoming=await sendSettings(saved,true)}
  catch{return '，设置同步失败，联网后请重新导入'}
 }
 for(const [k,v] of Object.entries(incoming)){
  const key=Number(k)
  applySetting(key,Dr?mergeSetting(v,dirty.get(key)||{}):mergeSetting(config.get(key),v,true))
 }
 if(!Dr&&!saveLocal())return '，设置仅本次有效'
 return '，已合并分段设置'
}
function switchCamera(p,force=false){
 if(!force&&cameraPart===p.k)return
 cameraPart=p.k
 if(!p.road)return
 Nc=config.get(p.k)?.camera??'ride'
 $('#lens').textContent=Nc==='ride'?'向前看':'跟随'
 Sr=true
}
const toggleLens=$('#lens').onclick
$('#lens').onclick=()=>{
 toggleLens()
 if(!Ke?.road)return
 applySetting(Ke.k,{...config.get(Ke.k),camera:Nc})
 persist([Ke.k],['camera'])
}
const cutButton=$('#cut')
cutButton.innerHTML=fn('photo')+'分段风格'
cutButton.onclick=()=>studio(Ke?.k??xr.findIndex(p=>p.inserts.length>0),!Ke)
const oldHome=$('#home').onclick
$('#home').onclick=()=>{audition=cameraPart=-1;tryBadge.hidden=true;oldHome()}
const tryBadge=document.createElement('button')
tryBadge.id='tryBadge'
tryBadge.textContent='结束试映 · 返回设置'
tryBadge.hidden=true
document.body.append(tryBadge)
function finishTrial(){
 if(audition<0)return
 const k=audition
 audition=-1
 tryBadge.hidden=true
 Vs(false)
 studio(k)
}
tryBadge.onclick=finishTrial
function constrainTrial(t){
 if(audition<0||exporting)return t
 const p=xr[audition]
 return Math.min(p.end-.01,Math.max(p.start,t))
}
document.addEventListener('click',event=>{
 if(audition<0||!event.target.closest('#film,#here,#pins,#prev,#next,#cut'))return
 event.preventDefault()
 event.stopPropagation()
 finishTrial()
},true)
function trialFrame(p){
 if(audition<0||exporting)return
 if(p.k!==audition||Pe>=p.end-.04)finishTrial()
}
let stopStudio=null
function studio(initial,overview=false){
 stopStudio?.()
 const phone=()=>matchMedia('(max-width:820px)').matches
 let k=Math.max(0,initial),previewId=0,cycle,focusFrame,undo=null
 const actualCount=p=>tl(p.k).length
 const countText=p=>actualCount(p)?actualCount(p)+' 张':'待添加'
 const sheet=p=>`<button class="part" data-part="${p.k}" aria-current="false">
  <span class="partIcon">${fn(p.icon)}</span><span class="partInfo"><b>${Os(p.title)}</b>
  <small>${Os(p.stamp)} · ${p.road?Os(Vf[p.i])+' · ':''}${countText(p)}</small></span>
  <span class="partStyle"></span></button>`
 const designs=styles.map(([name,text],i)=>`<button data-style="${i}" aria-pressed="false" title="${text}">
  <canvas width="272" height="153" aria-hidden="true"></canvas><span>${name}</span></button>`).join('')
 Yr('分段风格',`<div id="studio" class="${overview?'overview':''}">
  <section id="sequence"><div class="partHead"><strong>全部行程</strong><small>${mi.length} 段 · 按时间排列</small></div>
    <div id="parts">${mi.map(sheet).join('')}</div>
  </section>
  <section id="detail">
   <div id="partNav"><button id="allParts">${fn('list')}行程</button>
   <button id="partPrev" aria-label="上一段">${fn('left')}</button><strong id="partName"></strong>
   <button id="partNext" aria-label="下一段">${fn('right')}</button></div>
   <div class="samplebox"><canvas id="monitor" width="800" height="450"></canvas><span id="sampleflag"></span></div>
   <div class="partLine"><span id="timing"></span><button id="partUpload">＋ 给本段加照片</button><button id="saveState" aria-live="polite"></button></div>
   <div id="designs">${designs}</div>
   <div id="description"></div>
   <div class="tuning">
    <label id="eyeField">视角<select id="partCamera"><option value="ride">第三人称跟随</option><option value="eye">第一人称</option></select></label>
    <label>每张照片<select id="hold"><option value="">自动</option>${Array.from({length:22},(_,i)=>1.5+i/2).map(n=>`<option value="${n}">${n} 秒</option>`).join('')}</select></label>
   </div>
   <div class="trialActions"><button id="try" class="gold">${fn('play')}试映本段</button><button id="startHere" class="border">从这里放映</button></div>
   <div class="smallActions"><button id="undoPart" disabled>撤销</button><button id="resetPart">恢复本段推荐</button><button id="every">风格应用到全部</button></div>
  </section></div>`)
 const root=$('#studio'),monitor=$('#monitor')
 function rowState(p){
   const row=root.querySelector('[data-part="'+p.k+'"]')
   row.setAttribute('aria-current',String(k===p.k))
   row.querySelector('.partStyle').textContent=styles[project[p.k]][0]
 }
 function showPart(){
   root.classList.remove('overview')
   $('#detail').scrollTop=0
   if(phone())Ge.scrollTop=0
   preview()
 }
 function focusRow(){
   const row=root.querySelector('[data-part="'+k+'"]')
   row?.scrollIntoView({block:'nearest'})
 }
 function move(target){
  if(!mi[target])return
  k=target
  if(undo?.before.size===1)undo=null
  showPart();if(!phone())focusRow()
 }
 function update(value){
  const changed=value?fields.filter(f=>config.get(k)?.[f]!==value[f]):fields
  undo={before:snapshotFields(config,[k],changed),changed}
  applySetting(k,value)
  persist([k],changed);refreshPart()
 }
 function refreshPart(){
  Xc()
  if(Ke)switchCamera(Ke,true)
  preview()
 }
 async function preview(){
  const token=++previewId
  cancelAnimationFrame(cycle)
  if(document.hidden)return
  clearFailedPictures()
  const part=xr[k],setting=config.get(k)||{},style=project[k]
  const hold=seconds(k,pace(part,1).hold)
  const src=part.inserts.length?part.inserts.slice(0,2).map(s=>s.x):examples(k)
  const useSample=demo||!part.inserts.length
  const mine=actualCount(part)
  mi.forEach(rowState)
  $('#partName').textContent=idx(k)+'　'+part.title
  $('#partPrev').disabled=k===0;$('#partNext').disabled=k===mi.length-1
  $('#partCamera').value=setting.camera??'ride'
  $('#eyeField').hidden=!part.road
  $('#hold').options[0].textContent='自动 · '+pace(part,1).hold+' 秒'
  $('#hold').value=setting.hold??''
  $('#undoPart').disabled=!undo
  $('#undoPart').textContent=undo?.before.size>1?'撤销全部应用':'撤销'
  $('#resetPart').disabled=!config.has(k)
  statusLine(storageMessage||'点选即保存')
  $('#timing').textContent=part.stamp.split(' ')[0]+' · '+Number((part.end-part.start).toFixed(1))+' 秒'
  $('#sampleflag').textContent=useSample?'示例预览':'我的照片'
  $('#description').textContent=styles[style][1]+(mine?'。本段所有照片都用这个风格。':'。加照片后自动套用。')
  const choices=[...root.querySelectorAll('[data-style]')]
  for(const b of choices)b.setAttribute('aria-pressed',String(+b.dataset.style===style))
  const ctx=monitor.getContext('2d')
  ctx.fillStyle=matte;ctx.fillRect(0,0,800,450)
  try{
   // When no private sample pack is installed, preview the frame layout using
   // the current 3D scene. It is never added to the album or the exported film.
   const list=src.length?src:[{note:'画面示意'}]
   const p={...part,inserts:list.map((x,i)=>({x,index:i,begin:i*hold,end:(i+1)*hold}))}
   const pair=src.length?await Promise.all(src.map(picture)):[je?.domElement]
   if(token!==previewId||!root.isConnected||document.hidden)return
   const frame=(out,j,t)=>{
    const sel=select(p,t,j)
    out.fillStyle=matte;out.fillRect(0,0,out.canvas.width,out.canvas.height)
    draw(out,p,sel,[pair[sel.i],pair[sel.neighbor.index]],j,1,true)
   }
   for(const b of choices)frame(b.querySelector('canvas').getContext('2d'),+b.dataset.style,hold*.44)
   const start=performance.now(),interval=1000/24
   let last=start-interval
   const loop=now=>{
    if(token!==previewId||!root.isConnected||!Ge.open||document.hidden)return
    const elapsed=now-last
    if(elapsed>=interval){
     last=now-elapsed%interval
     if(!root.classList.contains('overview')||!phone())frame(ctx,style,((now-start)/1000+hold*.3)%(hold*list.length))
    }
    cycle=requestAnimationFrame(loop)
   }
   loop(start)
  }catch{if(token===previewId)An('暂时无法读取照片，请重试')}
 }
 $('#parts').onclick=e=>{
  const b=e.target.closest('[data-part]')
  if(b)move(+b.dataset.part)
 }
 $('#allParts').onclick=()=>{
  root.classList.add('overview')
  cancelAnimationFrame(focusFrame)
  focusFrame=requestAnimationFrame(focusRow)
 }
 $('#partPrev').onclick=()=>move(k-1)
 $('#partNext').onclick=()=>move(k+1)
 $('#designs').onclick=e=>{
  const b=e.target.closest('[data-style]')
  if(b&&project[k]!==+b.dataset.style)update({...config.get(k),style:+b.dataset.style})
 }
 $('#hold').onchange=e=>{
  const value={...config.get(k)}
  if(e.target.value)value.hold=+e.target.value
  else delete value.hold
  update(value)
 }
 $('#partCamera').onchange=e=>update({...config.get(k),camera:e.target.value})
 $('#partUpload').onclick=()=>Mf(k,k)
 $('#saveState').onclick=flushChanges
 $('#resetPart').onclick=()=>update(null)
 $('#undoPart').onclick=()=>{
  if(!undo)return
  const {before,changed}=undo
  for(const [key,patch] of before)applySetting(key,mergeSetting(config.get(key),patch))
  undo=null;persist(before.keys(),changed);refreshPart()
 }
 $('#every').onclick=()=>{
  const style=project[k]
  if(!confirm('将全部片段改为「'+styles[style][0]+'」？保留各段视角和时长。'))return
  const keys=mi.map(p=>p.k)
  undo={before:snapshotFields(config,keys,['style']),changed:['style']}
  for(const key of keys)applySetting(key,{...config.get(key),style})
  persist(keys,['style']);refreshPart()
 }
 $('#startHere').onclick=()=>{cameraPart=-1;Cp(k)}
 $('#try').onclick=()=>{cameraPart=-1;audition=k;tryBadge.hidden=false;Cp(k)}
 const sync=()=>{if(root.isConnected&&Ge.open&&!document.hidden)preview()}
 const visibility=()=>{if(document.hidden)cancelAnimationFrame(cycle);else sync()}
 // Picking photos replaces the panel in place. Cancelling the picker leaves it intact.
 const observer=new MutationObserver(()=>{if(!root.isConnected)stopStudio?.()})
 stopStudio=()=>{
  ++previewId
  cancelAnimationFrame(cycle)
  cancelAnimationFrame(focusFrame)
  observer.disconnect()
  document.removeEventListener('visibilitychange',visibility)
  Ge.removeEventListener('settings-synced',sync)
  Ge.removeEventListener('close',stopStudio)
  stopStudio=null
 }
 observer.observe(Ge,{childList:true})
 document.addEventListener('visibilitychange',visibility)
 Ge.addEventListener('settings-synced',sync)
 Ge.addEventListener('close',stopStudio)
 preview();focusFrame=requestAnimationFrame(focusRow)
}
