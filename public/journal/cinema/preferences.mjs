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
