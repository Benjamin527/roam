import test from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {validSetting,validPatch,mergeSetting,updateDraft,snapshotFields} from './public/journal/cinema/preferences.mjs'
import {createTiming} from './public/journal/cinema/timing.mjs'
import {installCinema} from './public/journal/cinema/install.mjs'

const timing = createTiming([0,3,1,2,1], ['flight','bus','train','boat','scenic rail'], [12,12,12,10,16])
function clip(i, positions) {
  const p = {i, road:true, start:3, inserts:[]}
  const {base,hold}=timing.pace(p,positions.length)
  p.length=base
  for (const [index,at] of positions.entries()){
    const begin=p.start+base*at+hold*index
    p.inserts.push({begin,end:begin+hold})
  }
  p.end=p.start+base+positions.length*hold
  return p
}
test('transport pacing uses mode and scenic name, independent of route order',()=>{
  assert.deepEqual([0,1,2,3,4].map(i=>clip(i,[]).length),[3,3,6,5,16])
  assert.equal(timing.shotFrames(clip(1,[]),true),48)
  assert.equal(timing.shotFrames(clip(1,[.25,.75]),false),8*24)
  assert.equal(timing.shotFrames(clip(4,[.1,.2,.3,.4,.5]),false),41*24)
  assert.equal(timing.cameraU(clip(4,[]),.1),.1)
  assert.ok(timing.cameraU(clip(0,[]),0)>0)
})
test('compact and full exports keep every shot in order, including adjacent and late photos',()=>{
  for (const i of [0,1,2,3,4]) for(const quick of [true,false]){
    const p=clip(i,[.03,.5,.5,.97])
    const frames=timing.shotFrames(p,quick)
    const counts=p.inserts.map(()=>0)
    let previous=-1
    for(let f=0;f<frames;f++){
      const t=timing.sourceTime(p,f/frames,quick)
      assert.ok(t>=p.start && t<p.end && t>previous)
      const index=p.inserts.findIndex(s=>s.begin<=t&&t<s.end)
      if(index>=0)counts[index]++
      previous=t
    }
    assert.ok(counts.every(n=>n>=30))
  }
})
test('the pinned shell gets one cinema engine and retains its own sample data',()=>{
  const mark='/* roam-scenes:start */'
  const film=`<style>#film{position:fixed}${mark}</style><script>
  cinema.pace(r,e.length);cinema.tick(t);
  ;const cinema=(()=>{const assets={},credits="test only";
  const presets=[2]
  const samples=[
  [0]
]
  const titles={0:"example"}
  })();
  ${mark}</script>`
  const result=installCinema(film)
  assert.ok(result.includes('credits="test only"'))
  assert.equal(result.split(';const cinema=').length,2)
  assert.ok(result.includes('new VideoEncoder'))
  const noSamples=result.replace(/const assets=[\s\S]*?const validSetting=/,
    'const assets={},credits="",samples=[],titles={},presets=mi.map(p=>p.road?[2,4,2,0][Ec[p.i]]:p.i%5);\n    const validSetting=')
  assert.equal(installCinema(noSamples),noSamples)
  assert.throws(()=>installCinema(film.replace('const samples','unknown')),/Unsupported/)
})

test('segment preferences accept built-in choices and refuse invalid updates',()=>{
  for(let style=0;style<6;style++){
    assert.ok(validSetting('0',{style,hold:1.5,camera:'eye'}))
    assert.ok(validSetting('22',{style,hold:12,camera:'ride'}))
  }
  assert.ok(validSetting('8',null))
  for(const k of ['-1','23','01','__proto__'])assert.ok(!validSetting(k,{}))
  for(const record of [[],{style:'2'},{style:6},{camera:'invalid'},{hold:2.2},{hold:0},{hold:'3'},{hold:13},{html:'test'}]){
    assert.ok(!validSetting('4',record))
  }
})

test('independent field edits preserve other choices and imports fill gaps only',()=>{
  const existing={style:0,hold:4}
  assert.ok(validPatch('22',{style:null,camera:'eye'}))
  for(const value of [null,[],{bad:null},{style:7},{hold:1},{camera:'side'}]){
    assert.ok(!validPatch('5',value))
  }
  assert.ok(!validPatch('23',{hold:null}))
  assert.deepEqual(mergeSetting(existing,{hold:null}),{style:0})
  assert.deepEqual(mergeSetting(existing,{style:2,camera:'eye'},true),{...existing,camera:'eye'})
  assert.deepEqual(existing,{style:0,hold:4})
})

test('bulk undo restores explicit styles and removes overrides without rolling back other fields',()=>{
  const config=new Map([[0,{style:0,hold:2}],[1,{camera:'eye'}]])
  const before=snapshotFields(config,[0,1,2],['style'])
  for(const k of before.keys())config.set(k,{...config.get(k),style:5})
  config.get(0).hold=6
  config.get(1).camera='ride'
  for(const [k,patch] of before)config.set(k,mergeSetting(config.get(k),patch))
  assert.deepEqual([...config.values()],[{style:0,hold:6},{camera:'ride'},{}])
  assert.deepEqual(before.get(2),{style:null})
})

test('pending edits survive JSON, reject malformed data and only clear acknowledged fields',()=>{
  const batch=new Map([[1,{style:0,camera:null}],[2,{hold:2}]])
  const saved=updateDraft({99:{style:2},8:{bad:1}},batch)
  assert.deepEqual(saved,Object.fromEntries(batch))
  const later=updateDraft(JSON.parse(JSON.stringify(saved)),[[1,{style:4}],[2,{camera:'eye'}]])
  const remaining=updateDraft(later,batch,true)
  assert.deepEqual(remaining,{1:{style:4},2:{camera:'eye'}})
  assert.deepEqual(updateDraft(remaining,Object.entries(remaining),true),{})
  assert.deepEqual(updateDraft(saved,[[1,{style:99}],['__proto__',{style:4}]]),saved)
})

test('Studio releases its frame and listeners on re-entry, panel replacement and close',()=>{
  const Ge=Object.assign(new EventTarget(),{open:true})
  const document=Object.assign(new EventTarget(),{body:{append(){}},createElement:()=>({})})
  const nodes=new Map(), frames=new Set(), observers=new Set()
  const $=id=>{
    if(!nodes.has(id))nodes.set(id,{isConnected:true,options:[{}],
      querySelectorAll:()=>[],getContext:()=>({canvas:{},fillRect(){}}),
      classList:{contains:()=>false}})
    return nodes.get(id)
  }
  const source=readFileSync(new URL('./public/journal/cinema/studio.js',import.meta.url),'utf8')
  const open=runInNewContext(source+'\nstudio',{
    $,Ge,document,window:new EventTarget(),performance,
    requestAnimationFrame(fn){frames.add(fn);return fn},
    cancelAnimationFrame(fn){frames.delete(fn)},
    MutationObserver:class {
      constructor(notify){this.notify=notify}
      observe(){observers.add(this)}
      disconnect(){observers.delete(this)}
    },
    Yr(){nodes.delete('#studio')},fn:()=>'',mi:[],xr:[{k:0,start:0,end:1,stamp:'',inserts:[]}],
    styles:[['','']],project:[0],tl:()=>[],examples:()=>[],demo:false,
    pace:()=>({hold:2}),idx:()=>'',matte:'',je:null,clearFailedPictures(){},
    select:()=>({i:0,neighbor:{index:0}}),draw(){},An:assert.fail,
  })
  function check(count){
    assert.equal(getEventListeners(document,'visibilitychange').length,count)
    assert.equal(getEventListeners(Ge,'settings-synced').length,count)
    assert.equal(getEventListeners(Ge,'close').length,count)
    assert.equal(frames.size,2*count) // One focus callback and one preview frame.
    if(!count)assert.equal(observers.size,0)
  }
  open(0);check(1)
  open(0);check(1)
  // The photo picker replaces the dialog contents without closing it.
  $('#studio').isConnected=false
  for(const observer of observers)observer.notify()
  check(0)
  open(0);check(1)
  Ge.dispatchEvent(new Event('close'))
  check(0)
})
