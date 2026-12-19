// Both server and browser validate the same small set of per-segment settings.
export function validSetting(key, value) {
  if (!/^(?:[0-9]|1[0-9]|2[0-2])$/.test(key)) return false
  if (value === null) return true
  if (typeof value !== 'object' || Array.isArray(value)) return false
  return Object.entries(value).every(([field, v]) => {
    if (field === 'style') return Number.isInteger(v) && v >= 0 && v < 6
    if (field === 'hold') return typeof v === 'number' && Number.isInteger(v*2) && v >= 1.5 && v <= 12
    if (field === 'camera') return v === 'ride' || v === 'eye'
    return false
  })
}

export function mergeSetting(previous, patch, fillOnly=false) {
  const merged={...previous}
  for(const [field,value] of Object.entries(patch)){
    if(fillOnly && Object.hasOwn(merged,field))continue
    if(value===null)delete merged[field]
    else merged[field]=value
  }
  return merged
}

export function validPatch(key, patch){
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||!validSetting(key,{}))return false
  return Object.entries(patch).every(([name,value])=>value===null
    ? ['style','hold','camera'].includes(name)
    : validSetting(key,{[name]:value}))
}

// Null is an unsent field deletion. Acknowledge only the values actually sent,
// preserving edits made in another tab while a request was in flight.
export function updateDraft(saved, patches, acknowledge=false){
  const next={}
  for(const [key,value] of Object.entries(saved||{})){
    if(validPatch(key,value))next[key]={...value}
  }
  for(const [key,patch] of patches){
    if(!validPatch(String(key),patch))continue
    const row=next[key]??={}
    for(const [field,value] of Object.entries(patch)){
      if(!acknowledge)row[field]=value
      else if(row[field]===value)delete row[field]
    }
    if(!Object.keys(row).length)delete next[key]
  }
  return next
}

// Snapshot only the fields this operation touches, including unset defaults.
export function snapshotFields(config, keys, changed){
  const before=new Map()
  for(const k of keys){
    const row=config.get(k)
    before.set(k,Object.fromEntries(changed.map(name=>[name,row?.[name]??null])))
  }
  return before
}
