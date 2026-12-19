// Runs inside the pinned film. The adapter supplies the original persistence,
// timeline, thumbnail loader, photo editor and image decoder.
export function installScenes(api, makeScenes, allocate) {
  const {chapters, modes, names, panel, icon, esc, thumb, notify, byChapter} = api
  const $ = selector => document.querySelector(selector)
  const dialog = $('#dialog')
  const groups = makeScenes(chapters, modes, names)
  const groupOf = k => groups.find(g => g.slots.some(c => c.k === k))
  const photos = g => g.slots.flatMap(c => byChapter(c.k))
  let pending, batch = [], loading = false
  const button = (cmd,text,cls='') => `<button data-scene="${cmd}" class="${cls}">${text}</button>`
  function browse(upload=false) {
    batch = []
    function card(g) {
      const files = photos(g)
      const cover = files.length ? thumb(files[0]) : '<i>'+icon(g.icon)+'</i>'
      const hint = g.slots.length > 1 ? '共 '+g.slots.length+' 次' :
        g.road && modes[g.slots[0].i]===1 ? names[g.slots[0].i] : g.slots[0].stamp
      const content = `${cover}<strong>${esc(g.name)}</strong><small>${esc(hint)} · ${files.length} 张</small>${icon(upload?'plus':'right')}`
      return button((upload?'pick:':'group:')+g.id,content,'scene-card')
    }
    const section = (road,title) =>
      `<section class="scene-section"><h4>${title}</h4><div class="scene-grid">${groups.filter(g=>g.road===road).map(card).join('')}</div></section>`
    panel(upload?'照片拍在哪儿？':'行程相册',
      `<div class="scene-tools">
      <input type="search" id="scene-search" aria-label="搜索地点或交通工具" placeholder="搜索地名、火车、轮渡…">
      <div class="scene-tabs">${['全部','地点','交通'].map((v,i)=>button('tab:'+i,v)).join('')}</div></div>
      ${section(false,'地点')+section(true,'交通')}
      <p class="empty" id="none" hidden>没有匹配的场景</p>
      <p class="hint">${upload?'选好场景后可多选照片。重复经过的场景会按拍摄日期分配。':'点场景查看照片或从这里放映。'}</p>
      <div class="actions">${button('upload','添加照片','gold')}<button data-go="backup">保存与备份</button></div>`)
    let filter = 0
    function update() {
      const q = $('#scene-search').value.toLowerCase().trim()
      let count = 0
      for (const [i,el] of [...dialog.querySelectorAll('.scene-tabs button')].entries()) el.setAttribute('aria-pressed',String(i===filter))
      for (const el of dialog.querySelectorAll('.scene-card')) {
        const g = groupOf(Number(el.dataset.scene.split(':')[1]))
        el.hidden = Boolean((filter && filter!==(g.road?2:1)) || !(g.name+' '+g.keywords).toLowerCase().includes(q))
        if (!el.hidden) count++
      }
      for (const s of dialog.querySelectorAll('.scene-section')) s.hidden = !s.querySelector('.scene-card:not([hidden])')
      $('#none').hidden = count!==0
      dialog.scrollTop = 0
    }
    $('#scene-search').oninput = update
    for (const b of dialog.querySelectorAll('.scene-tabs button')) b.onclick = () => {filter=Number(b.dataset.scene.split(':')[1]);update()}
    if (upload) dialog.querySelector('[data-scene="upload"]').remove()
    update()
  }
  function album(k) {
    const g = groupOf(k), items = photos(g)
    const first = api.current()===k ? k : (items[0]?.k ?? g.id)
    panel(esc(g.name), `<p class="hint">${items.length} 张照片 · ${g.road?'乘坐时放映':'停留时放映'}</p>
      <div class="actions">${button('pick:'+g.id,icon('plus')+'添加照片','gold')}
      <button class="border" data-go="start:${first}">${icon('play')}从这里放映</button></div>
      <div class="grid">${items.map(x=>`<button data-go="view:${x.id}">${thumb(x)}<span>${esc(x.note||x.taken.replace('T',' ')||chapters[x.k].stamp)}</span><small>${chapters[x.k].stamp}${g.road?' · '+Math.round(x.at*100)+'%':''}</small></button>`).join('')}</div>
      ${items.length?'<p class="hint">点照片可放大、改日期或调整放映位置。</p>':'<p class="empty">这里还没有照片</p>'}`,'list')
  }
  function gallery(id) {
    const x=api.get(id)
    if(!x)return
    const g=groupOf(x.k), items=photos(g), index=items.findIndex(item=>item.id===id)
    const {nav}=api
    const step=offset=>'view:'+items[(index+offset+items.length)%items.length].id
    panel(esc(g.name)+'　'+(index+1)+' / '+items.length,
      `<img id="large" alt="正在加载"><p>${esc(x.note)}</p>
      <small>${esc(x.taken.replace('T','　')||chapters[x.k].stamp)}</small>
      <div class="actions">
        ${nav(step(-1),icon('left'),'prior')}
        ${nav('edit:'+id,'编辑','border')}
        ${nav('watch:'+id,'从这张放映','gold')}
        ${nav(step(1),icon('right'),'later')}
      </div>`,'album:'+x.k,true)
    const img=$('#large')
    api.photoURL(id).then(url=>{if(img.isConnected)img.src=url}).catch(e=>notify(e.message))
  }
  let occurrence=null
  function pick(k,preferred=null) {
    occurrence=preferred
    pending=groupOf(k)
    $('#files').value=''
    $('#files').click()
  }
  function preview(files) {
    if (!files.length) return
    batch=files
    const choices=groups.map(g=>`<option value="${g.id}" ${g===pending?'selected':''}>${esc(g.name)}</option>`).join('')
    panel('确认收录', `<label for="destination" class="field">照片场景</label><select id="destination">${choices}</select>
      <div class="scene-preview">${files.slice(0,8).map(()=>'<img alt="">').join('')}</div>
      <div id="occurrence"></div><p class="hint" id="placement"></p>
      <div class="actions">${button('save','收录 '+files.length+' 张照片','gold')}${button('again','重新选图','border')}</div>
      <p class="hint">${api.storage()} 保存长边最大 2560 像素的副本，请保留原片。</p>`,'list')
    dialog.querySelectorAll('.scene-preview img').forEach((img,i)=>{img.src=api.previewURL(files[i])})
    const update=()=>{
      pending=groupOf(Number($('#destination').value))
      const repeats=pending.slots.length>1
      $('#occurrence').innerHTML=repeats?`<label for="when" class="field">放映时间</label>
        <select id="when"><option value="">自动匹配拍摄日期</option>${pending.slots.map((c,i)=>
          `<option value="${c.k}">第 ${i+1} 次 · ${esc(c.stamp)}</option>`).join('')}</select>`:''
      if(repeats && pending.slots.some(c=>c.k===occurrence))$('#when').value=String(occurrence)
      const hint=()=>{
        $('#placement').textContent=!repeats?'将在「'+pending.name+'」放映。':
          $('#when').value?'这批照片都会放在选中的这一次。':
          '没有匹配日期时，优先放到正在播放的同类片段，否则选照片较少的那次。'
      }
      if(repeats)$('#when').onchange=hint
      hint()
    }
    $('#destination').onchange=update
    update()
  }
  async function commit(retry=null) {
    if ((!retry&&!batch.length) || loading) return
    if(retry){
      loading=true
      api.busy(true)
      try{await api.recover(new Set(retry.rows.map(row=>row.meta.id)))}
      finally{loading=false;api.busy(false)}
    }
    loading=true
    api.busy(true)
    const group=retry?.group??pending, files=batch, errors=[], failed=[]
    const choice=$('#when')?.value
    const target=choice?{...group,slots:group.slots.filter(c=>c.k===Number(choice))}:group
    batch=[]
    let saved=0
    panel('正在收录到'+esc(group.name),'<p id="progress-note"></p>')
    try{
      const entries=[]
      for(const file of files){
        let taken=''
        try{taken=api.date(await file.slice(0,262144).arrayBuffer())}catch{}
        entries.push({file,taken})
      }
      entries.sort((a,b)=>(a.taken||'z').localeCompare(b.taken||'z'))
      const plan=retry?.rows??allocate(target,entries,k=>byChapter(k).length,api.current())
      for (const [index,row] of plan.entries()){
        $('#progress-note').textContent=(index+1)+' / '+plan.length+'　'+row.file.name
        try{
          const k=row.slot.k
          const fallback=plan.length===1 && api.current()===k && api.progress()>.05 && api.progress()<.95 ? api.progress() : row.at
          row.meta??={id:api.id(),k,at:api.position(k,row.taken,fallback),taken:row.taken,note:'',order:Date.now()+index}
          if(!api.get(row.meta.id)){
            const [image,small]=await api.process(row.file)
            await api.save(row.meta,image,small)
          }
          saved++
        }catch(e){
          failed.push(row)
          const why=e.name==='EncodingError'?'图片无法解码，请转成 JPEG 后重试':e.message
          errors.push(row.file.name+' · '+why)
        }
      }
    }finally{
      api.busy(false)
      loading=false
      api.refresh()
      album(group.id)
    }
    if(errors.length){
      const detail=document.createElement('section')
      detail.className='retry-uploads'
      detail.innerHTML='<strong>还有 '+failed.length+' 张未确认收录</strong><p class="hint"></p>'+
        '<button class="border">只重试这 '+failed.length+' 张</button><small>请在离开此页前重试，已成功的照片会保留。</small>'
      detail.querySelector('p').textContent=errors.join('、')
      const again=detail.querySelector('button')
      again.onclick=async()=>{
        again.disabled=true
        try{await commit({group,rows:failed})}
        catch{notify('仍无法连接，请联网后重试')}
        finally{again.disabled=false}
      }
      dialog.querySelector('.content').prepend(detail)
    }
    notify('已收录 '+saved+' 张 · '+group.name)
  }
  dialog.addEventListener('click',e=>{
    const tag=e.target.closest('[data-scene]')?.dataset.scene
    if(!tag || loading)return
    const [action,value]=tag.split(':')
    if(action==='upload')browse(true)
    if(action==='pick')pick(Number(value))
    if(action==='again')pick(pending.id,$('#when')?.value?Number($('#when').value):null)
    if(action==='group')album(Number(value))
    if(action==='save')commit().catch(e=>notify(e.message))
  })
  dialog.addEventListener('close',()=>{batch=[]})
  $('#files').onchange=e=>preview([...e.target.files])
  $('#add').onclick=()=>browse(true)
  $('#chapters').onclick=()=>browse()
  $('#here').onclick=()=>api.current()!=null&&album(api.current())
  $('#pins').onclick=e=>{
    const target=e.target.closest('[data-city]')
    if(target)album(2*api.route.indexOf(Number(target.dataset.city)))
  }
  function editOptions(k){
    // Only the optional correction screen needs to distinguish separate dates.
    return groups.map(g=>g.slots.map((c,i)=>{
      const suffix=g.slots.length>1?' · '+c.stamp+' · 第 '+(i+1)+' 次':''
      return `<option value="${c.k}" ${c.k===k?'selected':''}>${esc(g.name+suffix)}</option>`
    }).join('')).join('')
  }
  return {album, gallery, list:()=>browse(), editOptions, pick}
}
