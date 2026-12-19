import {readFileSync} from 'node:fs'
import {validSetting,validPatch,mergeSetting,updateDraft,snapshotFields} from './preferences.mjs'
import {createTiming} from './timing.mjs'

const read = name => readFileSync(new URL(name,import.meta.url),'utf8')
const css = read('film.css')
const player = ['mp4.js','draw.js','engine.js','studio.js','export.js'].map(read).join('\n')
const picker = '/* roam-scenes:start */'
const requireMatch = condition => {
  if(!condition)throw Error('Unsupported offline film layout')
}

// Only read the private declarations from an administrator-installed Cinema
// edition. They remain in the authenticated document. Never run them in Node.
function privateData(block){
  const empty='const assets={},credits="",samples=[],titles={},presets=mi.map(p=>p.road?[2,4,2,0][Ec[p.i]]:p.i%5);'
  if(!block||block.includes(empty))return empty
  function declaration(name,terminator='\n'){
    const start=block.indexOf('const '+name+'=')
    const end=block.indexOf(terminator,start)
    requireMatch(start>=0 && end>start)
    return block.slice(start,end).replace(/;+$/, '')+';\n'
  }
  const start=block.indexOf('const samples=[')
  const end=block.indexOf('\n]',start)
  requireMatch(start>=0 && end>start)
  return declaration('assets')+block.slice(start,end+2)+';\n'+
         declaration('titles')+declaration('presets')
}

// Apply after the scene picker. All editions share one pinned Three.js shell.
// Always work on an in-memory copy, leaving the on-disk player untouched.
export function installCinema(html){
  function change(before,after){
    requireMatch(html.indexOf(before)>=0 && html.indexOf(before)===html.lastIndexOf(before))
    html=html.replace(before,()=>after)
  }
  function section(start,end,replace){
    const i=html.indexOf(start)
    const j=html.indexOf(end,i+start.length)
    requireMatch(i>=0 && j>i)
    const old=html.slice(i,j)
    html=html.slice(0,i)+replace+html.slice(j)
    return old
  }
  let data
  if(html.includes(';const cinema=')){
    data=privateData(section(';const cinema=',picker,''))
    section('#film{position:fixed',picker,'')
  }else{
    data=privateData(null)
    change('function Ef(){','function Ef(){cinema.prepare();')
    change('e=tl(r.k),n=r.road','e=cinema.demo?cinema.examples(r.k):tl(r.k),n=r.road')
    change('}var gf=', ';cinema.update()}var gf=')
    section('let e=t.inserts.find(', 'let i=t.inserts.reduce','cinema.tick(t);')
    section('let a=t.inserts.find(', 'pt("#progress").value=Pe','')
    change('Pi(Pe+t)','Pi(Pe+t*cinema.speed)')
    change('function $f(r){','function $f(r){if(cinema.exporting){requestAnimationFrame($f);Of=r;return}')
    change('function _f(){','function _f(){if(cinema.exporting)return;')
    change('pt("#world").animate','!cinema.exporting&&pt("#world").animate')
    change('id="world"></div>','id="world"></div><canvas id="film" hidden></canvas>')
    change('<nav>','<nav><button id="cut"><i data-icon="photo"></i>模板</button><button id="exportMovie"><i data-icon="out"></i>导出 MP4</button>')
    change('<span id="stats"></span>','<button id="stats" title="行程相册"></button><button id="source"></button>')
    change('id="lens" title=', 'id="speed">1×</button><button id="lens" title=')
  }
  if(!html.includes('cinema.pace(r,e.length)')){
    change('n=r.road?Tf[r.i]:e.length?2:3.3,i=0,a=[]','{base:n,hold}=cinema.pace(r,e.length),i=0,a=[]')
    change('end:t+n*c+i+5,index:s}),i+=5','end:t+n*c+i+hold,index:s}),i+=hold')
    change('En(Pe-o.begin,0,5)','En(Pe-o.begin,0,o.end-o.begin)')
    change('h1(ys)','h1(cinema.cameraU(Ke,ys))')
  }
  if(html.includes('be=await g1()}'))change('be=await g1()}','be=await g1();await cinema.loadSettings()}')
  if(html.includes('end:t+n*c+i+hold,index:s}')){
    change('a.push({x:o,begin:t+n*c+i,end:t+n*c+i+hold,index:s}),i+=hold',
      'let seconds=cinema.seconds(r.k,hold);a.push({x:o,begin:t+n*c+i,end:t+n*c+i+seconds,index:s}),i+=seconds')
  }
  if(html.includes('chapters:mi,photos:be.slice(r,n).map(ua)')){
    change('chapters:mi,photos:be.slice(r,n).map(ua)','chapters:mi,settings:cinema.backupSettings(),photos:be.slice(r,n).map(ua)')
    change('}finally{dn=!1,Xc(),rl(),e&&An(e)}',';e+=await cinema.restoreSettings(i.settings)}finally{dn=!1,Xc(),rl(),e&&An(e)}')
    change('class="hint">${ah()} ','class="hint">${ah()} 分段风格、视角和时长一并备份，导入时只补充未设置的项目。')
  }
  if(html.includes('function Pi(r){Pe=En(r,0,On)')){
    change('function Pi(r){Pe=En(r,0,On)','function Pi(r){Pe=En(cinema.constrainTrial(r),0,On)')
  }
  const parts=html.split(picker)
  requireMatch(parts.length===3 && html.includes('cinema.tick(t)'))
  const script=`;const cinema=(()=>{
    ${data}
    const validSetting=${validSetting.toString()}
    const validPatch=${validPatch.toString()}
    const mergeSetting=${mergeSetting.toString()}
    const updateDraft=${updateDraft.toString()}
    const snapshotFields=${snapshotFields.toString()}
    const hasSamples=samples.length===mi.length && samples.every(row=>row.length)
    const {pace,cameraU,isScenic,shotFrames,sourceTime}=(${createTiming.toString()})(Ec,Vf,Tf)
    ${player}
    return {prepare,update,tick,examples,pace,cameraU,seconds,loadSettings,backupSettings,restoreSettings,constrainTrial,get demo(){return demo},get speed(){return playSpeed},get exporting(){return exporting}}
  })();\n`
  return parts[0]+css+picker+parts[1]+script+picker+parts[2]
}
