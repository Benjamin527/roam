import {makeScenes, allocate} from './scenes.mjs'
import {installScenes} from './picker.mjs'

// Only used with the administrator-installed offline player, never an HTTP upload.
export function enhance(source,css) {
  const end='R1();})();'
  if(source.split(end).length!==2)throw new Error('Incompatible film')
  const script=`
  ;(()=>{
    const scenes=(${installScenes.toString()})({
      chapters:mi, modes:Ec, names:Vf, route:nn,
      panel:Yr, icon:fn, esc:Os, thumb:eh, notify:An, byChapter:tl,
      storage:ah, current:()=>Ke?.k??null, progress:()=>ys,
      previewURL:file=>{const url=URL.createObjectURL(file);js.push(url);return url},
      busy:value=>{dn=value}, refresh:Xc, date:M1, process:Xf, save:tu,
      position:Cf, id:k1
    },${makeScenes.toString()},${allocate.toString()})
    nu=scenes.list; xi=scenes.album; rh=scenes.editOptions; Mf=scenes.pick
  })();
  `
  return source.replace('</style>',()=>css+'</style>').replace(end,()=>script+end)
}
