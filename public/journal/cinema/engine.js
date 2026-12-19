const $=s=>document.querySelector(s)
const examples=k=>(samples[k]||[]).slice(0,mi[k].road&&[0,3].includes(Ec[mi[k].i])?1:2).map((code,i)=>({id:'sample'+code,demo:true,code,note:titles[code],taken:'',at:.5,k}))
let demo,oldCount=0,exporting=false,abort=false,playSpeed=1,readyFile,project=presets.slice()
const canvas=$('#film'),cache=new Map()
let atlas
function decode(src){let im=new Image;im.src=src;return im.decode().then(()=>im)}
function clearFailedPictures(){
 for(const [id,item] of cache)if(item.failed)cache.delete(id)
}
window.addEventListener('online',()=>{
 clearFailedPictures()
 if(!exporting)repaint()
})
function picture(x){
 if(!x)return Promise.resolve(null)
 let item=cache.get(x.id)
 if(item?.failed&&performance.now()>=item.retryAt)item=null
 if(item){cache.delete(x.id);cache.set(x.id,item);return item.promise}
 item={}
 item.promise=(async()=>{
   if(!x.demo)return decode(await Cc(x.id))
   if(typeof x.code==='string')return decode(assets[x.code])
   const im=await(atlas??=decode(assets.tiles))
   const tile=document.createElement('canvas'),l=Math.floor(im.width/3),h=Math.floor(im.height/3)
   tile.width=l-6;tile.height=h-6
   tile.getContext('2d').drawImage(im,x.code%3*l+3,Math.floor(x.code/3)*h+3,l-6,h-6,0,0,l-6,h-6)
   return tile
 })().then(im=>{item.image=im;if(!exporting)repaint();return im}).catch(e=>{item.failed=true;item.retryAt=performance.now()+5000;throw e})
 cache.set(x.id,item)
 if(cache.size>8)cache.delete(cache.keys().next().value)
 return item.promise
}
function select(p,t,style){
 const a=p.inserts,photo=a.find(v=>t>=v.begin&&t<v.end)
 if(!photo)return {fade:0}
 const i=photo.index,next=a[i+1],prev=a[i-1],u=(t-photo.begin)/(photo.end-photo.begin)
 const continuous=next&&next.begin-photo.end<.05
 const fade=Math.min(prev&&photo.begin-prev.end<.05?1:ease((t-photo.begin)/.56),continuous?1:ease((photo.end-t)/.57))
 const blend=continuous?ease((u-.77)/.23):0
 const neighbor=style===3&&i%2?prev:next||prev||photo
 return {i,u,blend,fade,photo,neighbor}
}
function repaint(){
 if(!Ke||hn||exporting){canvas.hidden=true;return}
 const p=Ke,style=project[p.k],sel=select(p,Pe,style)
 const next=p.inserts.find(v=>v.begin>Pe&&v.begin-Pe<2)
 if(next)picture(next.x).catch(()=>{})
 const row=sel.photo
 const ctx=canvas.getContext('2d')
 if(!row){canvas.hidden=true;return}
 const pair=[row,sel.neighbor].map(v=>{picture(v.x).catch(()=>{});return cache.get(v.x.id)?.image})
 if(!pair[0]){canvas.hidden=true;return}
 const ratio=Math.min(devicePixelRatio||1,2,1800/Math.max(innerWidth,innerHeight))
 const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 ctx.clearRect(0,0,w,h)
 canvas.hidden=false
 draw(ctx,p,sel,pair,style)
 canvas.setAttribute('aria-label',row.x.note||'查看照片')
}
function prepare(){
 if(demo===undefined)demo=hasSamples&&!be.length
 $('#source').hidden=!hasSamples
 if(be.length>oldCount)demo=false
 oldCount=be.length
 $('#source').textContent=demo?'切到我的':'试看示例'
 $('#source').setAttribute('aria-pressed',String(demo))
 document.body.classList.toggle('samples',demo)
}
function update(){
 $('#stats').textContent=demo?xr.length+' 段 · '+xr.reduce((n,p)=>n+p.inserts.length,0)+' 张示例':'我的照片 · '+be.length+' 张'
}
function tick(p){
 switchCamera(p)
 trialFrame(p)
 if(exporting)return
 const x=p.inserts.find(v=>Pe>=v.begin&&Pe<v.end)?.x||null
 if(Gr!==x){Gr=x;document.body.classList.toggle('photo',!!x)}
 if(demo)$('#here').textContent='本段风格'
 repaint()
}
const baseHome=eu
eu=()=>{baseHome();canvas.hidden=true}
$('#home').onclick=eu
canvas.onclick=()=>{if(Gr&&!Gr.demo)nh(Gr.id);else if(Ke)studio(Ke.k)}
window.addEventListener('resize',()=>requestAnimationFrame(repaint))
$('#source').onclick=()=>{demo=!demo;Xc();An(demo?'示例照片不会存入相册':'仅显示你收录的照片')}
$('#speed').onclick=()=>{playSpeed=playSpeed===1?2:playSpeed===2?4:1;$('#speed').textContent=playSpeed+'×'}
$('#here').addEventListener('click',e=>{if(demo){e.stopImmediatePropagation();studio(Ke.k)}},true)
function caption(p){return p.stamp+'　'+(p.road?p.detail.split('　')[0]+' · ':'')+p.title}
function label(p){return idx(p.k)+'　'+caption(p)}
function options(k){return mi.map(p=>'<option value="'+p.k+'" '+(p.k===k?'selected':'')+'>'+Os(label(p))+'</option>').join('')}
function info(){
 Yr('素材说明','<p class="hint">示例城市照片来自 Wikimedia Commons，已缩放裁切。交通图为 AI 生成的示意图。行程动画为模拟画面。示例影片按 CC BY-SA 4.0 提供。你的照片不会混入示例。</p><p class="sources">'+Os(credits)+'</p>')
}
$('#stats').onclick=hasSamples?info:()=>nu()
// Opening a real album while browsing the sample must always play personal photos.
Ge.addEventListener('click',event=>{
 const cmd=event.target.closest('[data-go]')?.dataset.go
 if(demo&&/^(watch|start):/.test(cmd||'')){demo=false;Xc()}
},true)
