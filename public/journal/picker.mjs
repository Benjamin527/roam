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
  const labels = {0:'飞机',1:'火车',2:'轮渡',3:'夜间大巴'}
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
    const first = items[0]?.k ?? g.id
    panel(esc(g.name), `<p class="hint">${items.length} 张照片 · ${g.road?'乘坐时放映':'停留时放映'}</p>
      <div class="actions">${button('pick:'+g.id,icon('plus')+'添加照片','gold')}
      <button class="border" data-go="start:${first}">${icon('play')}从这里放映</button></div>
      <div class="grid">${items.map(x=>`<button data-go="view:${x.id}">${thumb(x)}<span>${esc(x.note||x.taken.replace('T',' ')||chapters[x.k].stamp)}</span><small>${chapters[x.k].stamp}${g.road?' · '+Math.round(x.at*100)+'%':''}</small></button>`).join('')}</div>
      ${items.length?'<p class="hint">点照片可放大、改日期或调整放映位置。</p>':'<p class="empty">这里还没有照片</p>'}`,'list')
  }
  function pick(k) {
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
      <p class="hint" id="placement"></p><div class="actions">${button('save','收录 '+files.length+' 张照片','gold')}${button('again','重新选图','border')}</div>
      <p class="hint">${api.storage()} 保存长边最大 2560 像素的副本，请保留原片。</p>`,'list')
    dialog.querySelectorAll('.scene-preview img').forEach((img,i)=>{img.src=api.previewURL(files[i])})
    const update=()=>{
      pending=groupOf(Number($('#destination').value))
      $('#placement').textContent='放映场景 · '+pending.name+(pending.slots.length>1?'。按当地拍摄日期匹配，未匹配的照片优先放在照片较少的同类场景。可在编辑里改日期。':'。')
    }
    $('#destination').onchange=update
    update()
  }
  async function commit() {
    if (!batch.length || loading) return
    loading=true
    api.busy(true)
    const group=pending, files=batch, errors=[]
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
      const plan=allocate(group,entries,k=>byChapter(k).length,api.current())
      for (const [index,row] of plan.entries()){
        $('#progress-note').textContent=(index+1)+' / '+files.length+'　'+row.file.name
        try{
          const k=row.slot.k
          const [image,small]=await api.process(row.file)
          const fallback=plan.length===1 && api.current()===k && api.progress()>.05 && api.progress()<.95 ? api.progress() : row.at
          await api.save({id:api.id(), k, at:api.position(k,row.taken,fallback),taken:row.taken,note:'',order:Date.now()+index},image,small)
          saved++
        }catch(e){errors.push(row.file.name+' · '+e.message)}
      }
    }finally{
      api.busy(false)
      loading=false
      api.refresh()
      album(group.id)
    }
    if(errors.length){
      const detail=document.createElement('p')
      detail.className='hint del'
      detail.textContent='未能保存 '+errors.join('、')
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
    if(action==='again')pick(pending.id)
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
  return {album, list:()=>browse(), editOptions, pick}
}
