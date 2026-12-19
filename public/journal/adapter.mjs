import {makeScenes, allocate} from './scenes.mjs'
import {installScenes} from './picker.mjs'

// Only used with the administrator-installed offline player, never an HTTP upload.
export function enhance(source,css) {
  // The pinned player previously bypassed the browser cache for all requests.
  // Only its binary GETs can use the private HTTP cache.
  source=source.replace('fetch("/api/memories"+r,{method:t,body:e,headers:{"X-Roam":"1"},cache:"no-store"}',
    'fetch("/api/memories"+r,{method:t,body:e,headers:{"X-Roam":"1"},cache:t==="GET"&&r?"default":"no-store"}')
  const end='R1();})();'
  // A previously exported copy may already include our picker. Replace both
  // blocks on upgrade so each action (especially Save) has one listener.
  const start='/* roam-scenes:start */', stop='/* roam-scenes:end */'
  if(source.includes(start)){
    const parts=source.split(start)
    if(parts.length!==3||parts.slice(1).some(p=>p.split(stop).length!==2))
      throw new Error('Incompatible film')
    source=parts[0]+parts[1].split(stop)[1]+parts[2].split(stop)[1]
  }
  if(source.split(end).length!==2 || !source.includes('</style>') ||
    !source.includes('function nh(') || !source.includes('function Cc('))
    throw new Error('Incompatible film')
  const script=`
  ;(()=>{
    const scenes=(${installScenes.toString()})({
      chapters:mi, modes:Ec, names:Vf, route:nn,
      panel:Yr, icon:fn, esc:Os, thumb:eh, notify:An, byChapter:tl,
      get:nl, photoURL:Cc, nav:we,
      storage:ah, current:()=>Ke?.k??null, progress:()=>ys,
      previewURL:file=>{const url=URL.createObjectURL(file);js.push(url);return url},
      busy:value=>{dn=value}, refresh:Xc, date:M1, process:Xf, save:tu,
      position:Cf, id:k1,
      recover:async ids=>{
        // A response can be lost after the server committed the image.
        if(!Dr)return
        for(const item of await Ms())if(ids.has(item.id)&&!nl(item.id))be.push(item)
      }
    },${makeScenes.toString()},${allocate.toString()})
    nu=scenes.list; xi=scenes.album; nh=scenes.gallery; rh=scenes.editOptions; Mf=scenes.pick
  })();
  `
  return source.replace('</style>',()=>start+css+stop+'</style>').replace(end,()=>start+script+stop+end)
}
