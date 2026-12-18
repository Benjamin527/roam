import test from 'node:test'
import assert from 'node:assert/strict'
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
  assert.throws(()=>installCinema(film.replace('const samples','unknown')),/Unsupported/)
})
