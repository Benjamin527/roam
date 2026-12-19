let lastDownload=''
const bitrate=width=>width===1920?7300000:4200000
const nap=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function encode(parts,short,width,fps,progress){
 if(!window.VideoEncoder||!window.VideoFrame)throw Error('请在支持 WebCodecs 的桌面 Chrome 或 Edge 中打开，在线版需要 HTTPS。')
 const height=width*9/16,frames=[]
 const cfg={codec:width===1920?'avc1.420028':'avc1.42001f',width,height,bitrate:bitrate(width),framerate:fps,latencyMode:'realtime',avc:{format:'avc'}}
 if(!(await VideoEncoder.isConfigSupported(cfg)).supported)throw Error('设备缺少 H.264 编码器，请换用新版桌面 Chrome 或 Edge。')
 if(abort)throw Error('已取消导出')
 const out=document.createElement('canvas');out.width=width;out.height=height
 const ctx=out.getContext('2d',{alpha:false})
 let config,error,number=0,size=0
 const encoder=new VideoEncoder({output(chunk,metadata){
   const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);size+=bytes.length
   if(metadata?.decoderConfig?.description)config=metadata.decoderConfig.description
   frames.push({bytes,key:chunk.type==='key'})
 },error(e){error=e}})
 const lengths=parts.map(p=>shotFrames(p,short,fps))
 let still=-1
 const total=lengths.reduce((a,b)=>a+b,0)
 const prev=[hn,Pe,el,bf,Nc]
 const warning=$('#exportWarning')
 const visibility=()=>{
  if(warning&&document.hidden)warning.textContent='导出期间请保持页面在前台，切到后台可能导致暂停或丢帧。'
 }
 exporting=true;Vs(false)
 try{
  document.addEventListener('visibilitychange',visibility)
  visibility()
  encoder.configure(cfg)
  el=()=>false
  Xe=width;De=height
  if(je){je.setPixelRatio(1);je.setSize(width,height,false)}
  for(const [index,p] of parts.entries()){
   switchCamera(p,true)
   const n=lengths[index],style=project[p.k]
   for(let f=0;f<n;f++){
    if(abort)throw Error('已取消导出')
    if(error)throw error
    if(size>650000000)throw Error('影片太大，请分段导出')
    const t=sourceTime(p,f/n,short)
    const sel=select(p,t,style)
    const need3d=!sel.photo||style===2||sel.fade<.999
    if(need3d){
      if(p.road||still!==p.k){bf=t;Pi(t);if(style!==2)Qf=0;T1();still=p.k}
      if(je)ctx.drawImage(je.domElement,0,0,width,height)
      else{ctx.fillStyle=matte;ctx.fillRect(0,0,width,height)}
      if(!sel.photo||sel.fade<1)draw(ctx,p,{},[],style,1-(sel.fade||0))
    }
    if(sel.photo){
      const pair=await Promise.all([picture(sel.photo.x),picture(sel.neighbor.x)])
      draw(ctx,p,sel,pair,style)
    }
    const fadeLoss=1-Math.min(ease((f+1)/(fps*.22)),ease((n-f)/(fps*.22)))
    ctx.save()
    ctx.font='500 '+Math.round(width/84)+'px Arial, sans-serif'
    ctx.fillStyle='#fff6e3';ctx.shadowColor='#000';ctx.shadowBlur=5
    ctx.fillText('R O A M     /     J O U R N A L',width*.07,height*.083)
    if(demo){ctx.textAlign='right';ctx.fillText('示例放映   /   '+styles[style][0],width*.93,height*.083)}
    ctx.restore()
    if(fadeLoss){ctx.fillStyle='rgba(4,14,24,'+fadeLoss+')';ctx.fillRect(0,0,width,height)}
    while(encoder.encodeQueueSize>5&&!abort&&!error)await nap(8)
    if(error)throw error
    const frame=new VideoFrame(out,{timestamp:Math.round(number*1e6/fps),duration:Math.round(1e6/fps)})
    try{encoder.encode(frame,{keyFrame:!f||f%(fps*2)===0})}finally{frame.close()}
    number++
    if(number%5===1){progress(number,total,p);await nap(1)}
   }
  }
  await encoder.flush()
  if(abort)throw Error('已取消导出')
  if(error)throw error
  if(frames.length!==number)throw Error('编码器丢帧，请关闭其他页面再试。')
  return mux(frames,config,width,height,fps,demo?credits:'Roam')
 }finally{
  document.removeEventListener('visibilitychange',visibility)
  if(encoder.state!=='closed')encoder.close()
  exporting=false;dn=false;el=prev[2];bf=prev[3];_f()
  cameraPart=-1;Nc=prev[4];Ke=null;Gr=null;document.body.classList.remove('photo')
  if(prev[0])eu();else Pi(prev[1])
 }
}
$('#exportMovie').onclick=()=>{
 Yr('导出 MP4',`<p class="hint">${demo?'示例放映 · 仅使用示例图片':'我的放映 · '+be.length+' 张个人照片，不含示例'}　/　按各段风格与视角导出</p>
 <label class="field" for="range">影片范围</label><select id="range"><option value="short">全程速览 · ${gf(Math.round(xr.reduce((sum,p)=>sum+shotFrames(p,true),0)/24))}</option><option value="all">完整放映 · ${gf(Math.round(On))}</option><option value="one">单独导出一段</option></select>
 <select hidden aria-label="指定导出片段" id="rangeChapter">${options(Ke?.k??Math.min(6,mi.length-1))}</select>
 <label class="field" for="quality">横屏画质</label><select id="quality"><option value="1280">HD · 720p / 24 fps</option><option value="1920">Full HD · 1080p / 24 fps</option></select>
 <p id="estimate" class="hint" aria-live="polite"></p>
 <p class="hint">本机合成无声影片，保留 3D 场景、模板和照片文字。请保持窗口在前台，长片建议在电脑上导出。速览会缩短过场，照片较多时自动延长，海景列车的照片保留更久。</p>
 <div class="actions"><button class="gold" id="generate">开始导出</button></div>
 <p class="hint" id="recent" hidden><a id="lastFilm" style="color:inherit"></a>（本页上次生成的版本）</p>`)
 if(readyFile&&lastDownload.startsWith('Roam-Demo-')===demo){
  const link=$('#lastFilm')
  link.href=readyFile
  link.download=lastDownload
  link.textContent='重新保存 '+lastDownload
  $('#recent').hidden=false
 }
 function estimate(){
  const scope=$('#range').value
  $('#rangeChapter').hidden=scope!=='one'
  const parts=scope==='one'?[xr[+$('#rangeChapter').value]]:xr
  const secs=parts.reduce((sum,p)=>sum+shotFrames(p,scope==='short'),0)/24
  const count=parts.reduce((sum,p)=>sum+p.inserts.length,0)
  const size=secs*bitrate(+$('#quality').value)/8/1048576
  $('#estimate').textContent=gf(Math.round(secs))+' · '+count+' 张照片 · 约 '+size.toFixed(1)+' MB'+
    (size>550?'　影片较大，建议分段导出。':'')+(!je?'　当前设备未启用 3D，背景将使用纯色。':'')
 }
 for(const id of ['#range','#rangeChapter','#quality'])$(id).onchange=estimate
 estimate()
 $('#generate').onclick=async()=>{
  const scope=$('#range').value,chapter=+$('#rangeChapter').value,width=+$('#quality').value
  clearFailedPictures()
  abort=false;dn=true
  Yr('正在合成影片','<p class="hint" id="state">正在准备画面…</p><progress id="encodeProgress" max="1" value="0"></progress><div class="hint" id="exportWarning" role="status"></div><div class="actions"><button class="border" id="cancel">取消导出</button></div>')
  $('#cancel').onclick=()=>{abort=true;$('#cancel').disabled=true}
  try{
   const blob=await encode(scope==='one'?[xr[chapter]]:xr,scope==='short',width,24,(n,total,p)=>{
    $('#state').textContent=Math.floor(n/total*100)+'%　'+p.title
    $('#encodeProgress').value=n/total
   })
   Yr('影片已生成','<p class="hint">MP4　·　'+(blob.size/1048576).toFixed(1)+' MB　·　'+width+' × '+(width*9/16)+'</p><div class="actions"><a class="gold" id="saveFilm">保存 MP4</a></div>')
   const a=$('#saveFilm');a.download='Roam-'+(demo?'Demo-':'')+(scope==='one'?idx(chapter):scope)+'.mp4'
   if(readyFile)URL.revokeObjectURL(readyFile)
   lastDownload=a.download
   a.href=readyFile=URL.createObjectURL(blob)
  }catch(e){Yr('导出未完成','<p class="hint">'+Os(e.message)+'</p>')}finally{dn=false}
 }
}
