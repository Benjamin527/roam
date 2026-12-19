import {createHash} from 'node:crypto'
import {readFileSync, existsSync} from 'node:fs'
import {join} from 'node:path'
import {validSetting,validPatch,mergeSetting} from './cinema/preferences.mjs'
import {installCinema} from './cinema/install.mjs'
import {enhance} from './adapter.mjs'

// The standalone player is an administrator-installed executable, like this
// module. It is never accepted over HTTP and is never stored in the repository.
const readAsset=name=>readFileSync(new URL(name,import.meta.url),'utf8')
function page(source){
  const body=source.match(/<script>([\s\S]*?)<\/script>/)?.[1] || ''
  const hash=createHash('sha256').update(body.replace(/\r\n?/g,'\n')).digest('base64')
  const policy="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"
  return {html:Buffer.from(source),policy}
}
export function journalHandler({db,dir,fail,read,cacheBinary}){
  db.exec(`CREATE TABLE IF NOT EXISTS journal_2027(id TEXT PRIMARY KEY,k INTEGER,at REAL,note TEXT,taken TEXT,sortkey INTEGER,photo BLOB,thumb BLOB);
    CREATE TABLE IF NOT EXISTS journal_animation(target TEXT PRIMARY KEY, setting TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS album_node ON journal_2027(k,sortkey);`)
  const setup=page(readAsset('setup.html'))
  const build=src=>{
    const enhanced=enhance(src,readAsset('picker.css'))
    return page(enhanced.includes('id="world"')?installCinema(enhanced):enhanced)
  }
  const file=join(dir,'Roam-Journal.html')
  let film=null
  if(existsSync(file)){
    try {
      film=build(readFileSync(file,'utf8'))
    } catch {
      console.warn('Incompatible private film. Install the original offline edition and restart Roam.')
    }
  }
  const fields="id,k,at,note,taken,sortkey AS 'order'"
  return async (req,res,send)=>{
    const path=req.url,method=req.method
    if(method==='GET'&&path==='/api/roam-journal'){
      const result=film||setup
      res.setHeader('Content-Security-Policy',result.policy)
      res.setHeader('Referrer-Policy','no-referrer')
      return send(200,result.html,'text/html; charset=utf-8')
    }
    if(!film)fail(409,'请先开启行程相册')
    if(path==='/api/memories/animation'){
      if(method==='GET'){
        const rows=db.prepare('SELECT target,setting FROM journal_animation').all()
        return send(200,Object.fromEntries(rows.map(r=>[r.target,JSON.parse(r.setting)])))
      }
      const partial=method==='PATCH'
      const fill=partial&&req.headers['x-roam-fill']==='1'
      if(!partial&&method!=='PUT')return send(405,{})
      const changes=JSON.parse((await read(req,16384)).toString())
      if(!changes || typeof changes!=='object'||Array.isArray(changes))fail(400,'设置格式错误')
      const entries=Object.entries(changes)
      for(const [target,value] of entries){
        if(!(partial?validPatch:validSetting)(target,value))fail(400,'动画设置超出范围')
      }
      const current=db.prepare('SELECT setting FROM journal_animation WHERE target=?')
      const updated={}
      const save=db.prepare('INSERT OR REPLACE INTO journal_animation VALUES (?,?)')
      const remove=db.prepare('DELETE FROM journal_animation WHERE target=?')
      db.exec('BEGIN IMMEDIATE')
      try{
        for(const [target,patch] of entries){
          const value=partial?mergeSetting(JSON.parse(current.get(target)?.setting||'{}'),patch,fill):patch
          updated[target]=value
          if(value&&Object.keys(value).length)save.run(target,JSON.stringify(value))
          else remove.run(target)
        }
        db.exec('COMMIT')
      }catch(e){db.exec('ROLLBACK');throw e}
      return send(200,partial?{ok:true,updated}:{ok:true})
    }
    const root=path==='/api/memories'
    if(root&&method==='GET')return send(200,db.prepare('SELECT '+fields+' FROM journal_2027 ORDER BY sortkey').all())
    const match=path.match(/^\/api\/memories\/([a-f0-9]{32})(\/small)?$/)
    if(match&&method==='GET'){
      const field=match[2]?'thumb':'photo'
      const record=db.prepare('SELECT '+field+' AS jpg FROM journal_2027 WHERE id=?').get(match[1])
      if(!record)fail(404,'照片不存在')
      cacheBinary(res)
      return send(200,Buffer.from(record.jpg),'image/jpeg')
    }
    if(match&&!match[2]&&method==='DELETE'){
      db.prepare('DELETE FROM journal_2027 WHERE id=?').run(match[1])
      return send(200,{ok:true})
    }
    const insert=root&&method==='POST'
    if(insert||(match&&!match[2]&&method==='PUT')){
      // Upload package: a JSON line, thumbnail byte length, thumbnail and image.
      const bytes=await read(req,insert?13*1024**2:3072)
      const cut=insert?bytes.indexOf(10):bytes.length
      if(cut<0||cut>3072)fail(400,'照片记录错误')
      const o=JSON.parse(bytes.subarray(0,cut).toString())
      if(!o||typeof o.id!=='string'||!/^[a-f0-9]{32}$/.test(o.id)||!Number.isInteger(o.k)||o.k<0||o.k>22||
         !Number.isFinite(o.at)||o.at<0||o.at>1||typeof o.note!=='string'||o.note.length>100||
         !Number.isSafeInteger(o.order)||typeof o.taken!=='string'||(o.taken&&!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(o.taken)))fail(400,'照片信息错误')
      const values=[o.k,o.at,o.note,o.taken,o.order,o.id]
      if(insert){
        const end=bytes.indexOf(10,cut+1)
        if(end<cut+2||end>cut+8)fail(400,'照片内容错误')
        const n=Number(bytes.subarray(cut+1,end).toString())
        if(!Number.isInteger(n)||n<4||n>512*1024)fail(400,'缩略图错误')
        const thumb=bytes.subarray(end+1,end+1+n),image=bytes.subarray(end+1+n)
        const jpg=b=>b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217
        if(!jpg(thumb)||!jpg(image)||image.length>12*1024**2)fail(415,'请上传 JPEG 照片，大小不超过 12 MB')
        const result=db.prepare('INSERT OR IGNORE INTO journal_2027 (k,at,note,taken,sortkey,id,photo,thumb) VALUES (?,?,?,?,?,?,?,?)').run(...values,image,thumb)
        if(!result.changes)fail(409,'此记录已存在，请刷新')
        return send(201,{ok:true})
      }
      if(o.id!==match[1])fail(400,'编号不匹配')
      if(!db.prepare('UPDATE journal_2027 SET k=?,at=?,note=?,taken=?,sortkey=? WHERE id=?').run(...values).changes)fail(404,'照片不存在')
      return send(200,{ok:true})
    }
    return send(404,{})
  }
}
