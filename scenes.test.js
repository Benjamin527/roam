import test from 'node:test'
import assert from 'node:assert/strict'
import {makeScenes, allocate} from './public/journal/scenes.mjs'
import {enhance} from './public/journal/adapter.mjs'

const modes=[1,2,2,3,1,3]
const names=['普通列车','轮渡','轮渡','跨境夜巴','观光列车','夜巴']
const places=['A','B','C','B','D','E','A']
const chapters=Array.from({length:13},(_,k)=>{
  const i=k>>1, road=!!(k%2)
  return {i,k,road,title:road?'route':places[i],stamp:'05.0'+(i+1)}
})
const scenes=makeScenes(chapters,modes,names)
const group=name=>scenes.find(g=>g.name===name)
const assign=(name,times,count=()=>0,focus=null)=>allocate(group(name),times.map(taken=>({taken})),count,focus).map(f=>f.slot.k)
test('one tile per city or travel experience without changing timeline indices',()=>{
  assert.equal(scenes.length,9)
  assert.deepEqual(group('B').slots.map(x=>x.k),[2,6])
  assert.deepEqual(assign('火车',['']),[1])
  assert.deepEqual(assign('观光火车',['']),[9])
  assert.deepEqual(assign('轮渡',['2030-05-03T13:00','2030-05-02T15:30']),[5,3])
})
test('night travel, missing metadata, manual context and uneven counts',()=>{
  assert.deepEqual(assign('夜间大巴',['2030-05-05T04:50','2030-05-06T21:00']),[7,11])
  assert.deepEqual(assign('夜间大巴',['','']),[7,11])
  assert.deepEqual(assign('夜间大巴',[''],k=>k===7?3:0),[11])
  assert.deepEqual(assign('轮渡',[''],()=>0,5),[5])
  assert.deepEqual(assign('轮渡',['2030-05-02T16:30'],()=>0,5),[3])
})
test('an incompatible local player is not silently patched',()=>{
  assert.throws(()=>enhance('<html></html>',''),/Incompatible/)
})

test('installing a previously enhanced player replaces the picker once',()=>{
  const source='<style></style><script>(()=>{function nh(){}function Cc(){}R1();})();</script>'
  const upgraded=enhance(enhance(source,'old-css'),'new-css')
  assert.equal(upgraded,enhance(source,'new-css'))
  assert.equal(upgraded.split('nh=scenes.gallery').length,2)
  assert.throws(()=>enhance(upgraded.replace('/* roam-scenes:end */',''),''),/Incompatible/)
})

test('an explicit occurrence overrides the camera date for the whole batch',()=>{
  const scene=group('轮渡')
  const target={...scene,slots:[scene.slots[1]]}
  const plan=allocate(target,[{taken:'2030-05-02T12:00'},{taken:''}],()=>0,3)
  assert.deepEqual(plan.map(row=>[row.slot.k,row.at]),[[5,1/3],[5,2/3]])
})
