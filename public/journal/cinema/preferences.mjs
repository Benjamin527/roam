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
