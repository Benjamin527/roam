const styles=[
 ['银幕叠化','全屏缓推，两张交叠切换'],
 ['旅行手札','相纸层叠，像翻开一本相册'],
 ['车窗掠影','沿窗横移，保留身边的路途'],
 ['双幅故事','两张并排，交替点亮'],
 ['胶片放映','胶片滑动，定格在画面中央'],
 ['原幅留白','保留完整构图，适合竖拍和合影']
]
const clamp=v=>Math.max(0,Math.min(1,v)), ease=v=>clamp(v)**2*(3-2*clamp(v))
const idx=i=>String(i+1).padStart(2,'0')
const matte='#081923',gold='#f5c98d',cream='#fffaf1'
function surface(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d')
}
// One stationary tile keeps the noise stable between encoded frames.
const grain=(()=>{
 const ctx=surface(256,256),pixels=ctx.createImageData(256,256)
 const data=pixels.data
 for(let i=0;i<data.length;i+=4){
  data[i]=data[i+1]=data[i+2]=Math.floor(Math.random()*256)
  data[i+3]=255
 }
 ctx.putImageData(pixels,0,0)
 return ctx.canvas
})()
const finishes=new WeakMap()
function finishFrame(ctx,opacity){
 if(!opacity)return
 const {width:w,height:h}=ctx.canvas
 let layer=finishes.get(ctx)
 if(!layer||layer.w!==w||layer.h!==h){
  const x=w/2,y=h/2,r=Math.hypot(x,y)
  const shade=ctx.createRadialGradient(x,y,r*.28,x,y,r)
  shade.addColorStop(0,'#020c1600')
  shade.addColorStop(.54,'#020c160e')
  shade.addColorStop(1,'#020c163b')
  layer={w,h,shade,noise:ctx.createPattern(grain,'repeat')}
  finishes.set(ctx,layer)
 }
 ctx.globalAlpha=.04*opacity
 ctx.fillStyle=layer.noise;ctx.fillRect(0,0,w,h)
 ctx.globalAlpha=opacity
 ctx.fillStyle=layer.shade;ctx.fillRect(0,0,w,h)
}

// Keep only the last output size for each decoded photo.
const backgrounds=new WeakMap()
function backdrop(image,W,H){
 const w=Math.ceil(W/6),h=Math.ceil(H/6)
 const cached=backgrounds.get(image)
 if(cached&&cached.width===w&&cached.height===h)return cached
 const out=surface(w,h)
 const blur=Math.min(10,Math.max(1,Math.min(w,h)/16))
 // Overscan by three blur radii so transparent edges never bleed into the frame.
 const pad=Math.ceil(3*blur),sw=w+2*pad,sh=h+2*pad
 const z=Math.max(sw/image.width,sh/image.height)
 const dw=image.width*z,dh=image.height*z
 if('filter' in out){
  const src=surface(sw,sh)
  src.drawImage(image,(sw-dw)/2,(sh-dh)/2,dw,dh)
  out.filter='blur('+blur+'px)'
  out.drawImage(src.canvas,-pad,-pad)
 }else{
  // Older WebKit: downsample further, then interpolate back to cover size.
  const src=surface(Math.ceil(w/blur),Math.ceil(h/blur))
  src.scale(src.canvas.width/w,src.canvas.height/h)
  src.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh)
  out.drawImage(src.canvas,0,0,w,h)
 }
 backgrounds.set(image,out.canvas)
 return out.canvas
}
function draw(ctx,p,sel,images,style,alpha=1,preview=false){
 const W=ctx.canvas.width,H=ctx.canvas.height,P=W/H<1.08,unit=P?W/420:Math.min(W/1280,H/640)
 const {i,u,blend,fade,photo,neighbor}=sel
 const [a,b]=images, road=p.road, count=p.inserts.length
 const name=road?['飞行途中',isScenic(p)?'海景观光列车':(Vf[p.i]||'火车'),'轮渡','夜间大巴'][Ec[p.i]]:p.title
 const en=road?['IN FLIGHT',isScenic(p)?'SCENIC RAIL':'ON THE RAILS','ACROSS THE STRAIT','OVERNIGHT'][Ec[p.i]]:ha[nn[p.i]][1].toUpperCase()
 const activePhoto=blend>.5?neighbor:photo
 const label=activePhoto?.x?.note||activePhoto?.x?.taken?.replace('T','   ')||''
 const used=alpha*fade
 ctx.save()
 const rect=(x,y,w,h,r=0)=>{ctx.beginPath();if(r)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)}
 function fill(color,x=0,y=0,w=W,h=H,r=0){rect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill()}
 function shade(top,bottom,x=0,y=0,w=W,h=H,side=false){
  const g=ctx.createLinearGradient(x,y,side?x+w:x,side?y:y+h)
  g.addColorStop(0,top);g.addColorStop(1,bottom);fill(g,x,y,w,h)
 }
 function text(s,x,y,sz,col=cream,serif=false,align='left',width=W*.88,spacing=0){
  ctx.save()
  if(col===cream||col===gold){
   ctx.shadowColor='rgba(4,12,20,0.45)'
   ctx.shadowBlur=12*unit
   ctx.shadowOffsetY=2*unit
  }
  ctx.fillStyle=col;ctx.textAlign=align
  ctx.font=(serif?'600 ':'500 ')+sz*unit+'px '+(serif?'Georgia,"Songti SC","Noto Serif CJK SC",serif':'"Helvetica Neue",Arial,"PingFang SC","Noto Sans CJK SC",sans-serif')
  if('letterSpacing' in ctx)ctx.letterSpacing=spacing*unit+'px'
  ctx.fillText(s,x,y,width)
  ctx.restore()
 }
 function picture(image,x,y,w,h,scale=1,pan=.5,r=0,contain=false){
  if(!image)return
  const iw=image.width,ih=image.height
  ctx.save();rect(x,y,w,h,r);ctx.clip()
  const z=(contain?Math.min:Math.max)(w/iw,h/ih)*scale
  ctx.drawImage(image,x+(w-iw*z)*pan,y+(h-ih*z)/2,iw*z,ih*z)
  ctx.restore()
 }
 const pair=(fn)=>{fn(a,u,i,0);if(b&&blend>0){ctx.save();ctx.globalAlpha*=blend;fn(b,0,(i+1)%count,1);ctx.restore()}}
 const left=W*.072
 const capY=H*(P?.76:.775)
 function type(x,y,wide,align='left',size=1){
  text(idx(p.k)+'   /   '+en,x,y-(P?46:78)*unit*size,P?11:16,gold,false,align,wide,P?1.5:3)
  text(name,x,y,(P?32:58)*size,cream,true,align,wide,2)
  text(label||p.stamp,x,y+(P?28:42)*unit*size,P?14:21,cream,false,align,wide,1)
 }
 if(!sel.photo||!a){
   ctx.globalAlpha=alpha
   shade('#07111b88','#07111b00',0,0,W,H*.22)
   shade('#06112000','#05111eee',0,H*.36,W,H*.64)
   text('ROAM    /    '+idx(p.k)+'    +    '+p.stamp,left,H*.69,17,gold,false,'left',W*.9,3)
   text(p.title,left,H*.80,56,cream,true,'left',W*.86,2)
   text(road?name+'     ·     '+en:en,left,H*.866,19,cream,false,'left',W*.86,2)
   if(!preview)finishFrame(ctx,alpha)
   ctx.restore();return
 }
 ctx.globalAlpha=used
 if(style===0){
  pair((im,t)=>{
   const fit=im.width/im.height<W/H*.69||im.width/im.height>W/H*1.7
   if(fit){
    ctx.drawImage(backdrop(im,W,H),0,0,W,H)
    fill('#04152399')
    picture(im,0,P?H*.13:H*.045,W,P?H*.55:H*.91,1+.03*t,.5,0,true)
   }else picture(im,0,0,W,H,1.03+.07*t,.45+t*.1)
  })
  shade('#04101cb0','#04101c00',0,0,W,H*.29)
  shade('#04101c00','#04101cf7',0,H*.36,W,H*.64)
  type(left,capY,W*.82)
 }else if(style===1){
  ctx.drawImage(backdrop(b||a,W,H),0,0,W,H)
  fill('#0c1f2ca8')
  if(!P)shade('#061525ee','#10202e12',0,0,W,H,true)
  const cw=P?W*.66:Math.min(W*.4,H*.69),ch=Math.min(cw*1.065,H*(P?.44:.75))
  function polaroid(im,angle,off,seq,amt){
   ctx.save();ctx.globalAlpha*=amt;ctx.translate(W*(P?.5:.68)+off*cw,H*(P?.392:.48))
   ctx.rotate(angle)
   ctx.shadowColor='#0009';ctx.shadowBlur=30*unit;ctx.shadowOffsetY=9*unit
   fill('#f8f1e4',-cw/2,-ch/2,cw,ch,2)
   ctx.shadowColor='transparent'
   ctx.strokeStyle='#ffffffab';ctx.lineWidth=unit;ctx.stroke()
   const m=cw*.041,x=-cw/2+m,y=-ch/2+m,w=cw-2*m,h=ch*.81
   picture(im,x,y,w,h,1.012+u*.028,.5,0,im.height>im.width*1.35)
   shade('#34200f38','#34200f00',x,y,w,m*.55)
   shade('#34200f24','#34200f00',x,y,m*.42,h,true)
   fill('#ffffffb0',x,y+h,w,unit)
   text(p.stamp+'    /    '+en,-cw*.45,ch*.448,P?11:17,'#554d42',true,'left',cw*.76)
   text(idx(seq),cw*.45,ch*.448,P?11:17,'#b15b3b',false,'right')
   ctx.restore()
  }
  polaroid(b||a,.108,.093,(i+1)%count,1)
  polaroid(a,-.075+.026*u-.13*blend,-.045-blend*.48,i,1-blend)
  if(blend)polaroid(b,-.075+.178*(1-blend),.093-.138*blend,(i+1)%count,blend)
  type(P?W/2:left,H*(P?.74:.538),P?W*.88:W*.34,P?'center':'left')
 }else if(style===2){
  if(preview){picture(a,0,0,W,H,1.6);fill('#10203077')}
  shade('#06132212','#061322f2',0,H*.25,W,H*.75)
  shade('#06132292','#06132200',0,0,W,H*.27)
  const x=P?W*.095:W*.492,y=H*(P?.155:.132),cw=W*(P?.81:.435),ch=H*(P?.453:.688),rad=Math.min(cw,ch)*.147
  ctx.shadowColor='#020a13b0';ctx.shadowBlur=24*unit
  fill('#102330',x-10*unit,y-10*unit,cw+20*unit,ch+20*unit,rad+10*unit)
  ctx.shadowColor='transparent';fill('#ced6d7',x-4*unit,y-4*unit,cw+8*unit,ch+8*unit,rad+4*unit)
  ctx.save();rect(x,y,cw,ch,rad);ctx.clip()
  picture(a,x-blend*cw,y,cw,ch,1.14,.17+u*.7)
  if(blend)picture(b,x+(1-blend)*cw-1,y,cw+1,ch,1.14,.17)
  shade('#101b2e85','#101b2e00',x,y,cw,ch*.15)
  const glass=ctx.createLinearGradient(x,y,x+cw,y+ch*.5)
  glass.addColorStop(.16,'#ffffff00')
  glass.addColorStop(.32,'#ffffff21')
  glass.addColorStop(.325,'#ffffff00')
  glass.addColorStop(.36,'#ffffff00')
  glass.addColorStop(.365,'#ffffff17')
  glass.addColorStop(.48,'#ffffff00')
  fill(glass,x,y,cw,ch)
  ctx.restore()
  type(left,capY,P?W*.86:W*.397)
 }else if(style===3){
  fill(matte)
  const stack=P&&a.width>a.height&&(b||a).width>(b||a).height
  const margin=W*.067,gap=W*(stack?.024:.013),ch=stack?(H*.49-gap)/2:H*(P?.456:.48)
  const top=H*(stack?.136:P?.16:.155),cw=stack?W-2*margin:(W-margin*2-gap)/2
  const leftImage=i%2===0?a:b||a,rightImage=i%2===0?b||a:a
  for(let j=0;j<2;j++){
    const x=margin+(stack?0:j*(cw+gap)),y=top+(stack?j*(ch+gap):0),lit=i%2===j?1-blend:blend
    const im=j?rightImage:leftImage
    fill('#e4dcc9',x-2,y-2,cw+4,ch+4)
    picture(im,x,y,cw,ch,1.055-.05*lit,j?.63:.38)
    fill('rgba(6,20,33,'+(.35*(1-lit))+')',x,y,cw,ch)
  }
  type(left,H*(P?.75:.774),W*.8,'left',.86)
 }else if(style===5){
  pair(im=>{
   ctx.drawImage(backdrop(im,W,H),0,0,W,H)
   fill('#061522b5')
   const maxW=W*(P?.89:.55),maxH=H*(P?.48:.68)
   const z=Math.min(maxW/im.width,maxH/im.height)
   const x=W*(P?.5:.65),y=H*(P?.385:.48)
   const dw=z*im.width,dh=z*im.height
   ctx.save()
   ctx.shadowColor='#0008';ctx.shadowBlur=24*unit
   fill('#f8f3e8',x-dw/2-5*unit,y-dh/2-5*unit,dw+10*unit,dh+10*unit)
   ctx.restore()
   picture(im,x-dw/2,y-dh/2,dw,dh,1,.5,0,true)
  })
  type(P?W*.5:left,H*(P?.75:.53),P?W*.84:W*.26,P?'center':'left',.86)
 }else{
  fill('#14171a')
  const cw=P?W*.793:Math.min(H*.88,W*.56),ch=H*(P?.4:.463),y=H*(P?.193:.166)
  const pitch=cw+W*.018
  for(let j=-1;j<=2;j++){
   const x=W*.5-cw/2+pitch*(j-blend)
   const im=j===0||j===2?a:b||a
   picture(im,x,y,cw,ch,1+.055*u)
   fill('rgba(0,0,0,'+(.6*clamp(Math.abs(j-blend)))+')',x,y,cw,ch)
   text('R O A M    2 0 0    ▸    '+idx((i+j+count)%count),x,y-7*unit,11,gold)
  }
  for(let xx=-W*.04-((blend*pitch)%(W*.033));xx<W;xx+=W*.033)
   for(const yy of [y-34*unit,y+ch+11*unit])fill('#ded8c5',xx,yy,W*.017,10*unit,2*unit)
  type(W/2,H*(P?.75:.791),W*.84,'center',.79)
 }
 if(!preview){
  ctx.globalAlpha=used
  // On wide frames the rotated paper crosses the usual lower-right counter.
  const belowTitle=style===1&&!P
  text(idx((i+(blend>.5?1:0))%count)+'   /   '+idx(count-1),belowTitle?left:W*.929,H*(P?.846:.849),P?11:16,gold,false,belowTitle?'left':'right',W*.2,1)
  finishFrame(ctx,used)
 }
 ctx.restore()
}
