// One album per visited place or mode of travel. Keep original chapter numbers
// in storage so previous photos, backups and the timeline continue to work.
export function makeScenes(chapters, modes, names) {
  const groups = new Map()
  for (const c of chapters) {
    const type = modes[c.i]
    const scenic = type === 1 && /观光|海景|景观|scenic/i.test(names[c.i])
    const name = !c.road ? c.title : scenic ? '观光火车' :
      ['飞机','火车','轮渡','夜间大巴'][type]
    const key = (c.road ? 'transport:' : 'city:') + name
    if (!groups.has(key)) {
      groups.set(key, {
        id: c.k, name, road: c.road, icon: c.icon,
        keywords: !c.road ? name : [
          '飞机 航班 客机 机场','列车 铁路 火车','渡轮 船 轮渡','夜间大巴 夜巴 巴士 汽车'
        ][type],
        slots: []
      })
    }
    const scene = groups.get(key)
    if (c.road) scene.keywords += ' ' + names[c.i]
    scene.slots.push(c)
  }
  return [...groups.values()]
}

// Use the local camera date, including the morning after an overnight ride.
// If it is unknown, distribute only the new files. Never reshuffle old photos.
export function allocate(scene, incoming, counts, focus = null) {
  const slots = scene.slots
  const load = new Map(slots.map(c => [c.k, counts(c.k)]))
  const fallback = slots.find(c => c.k === focus)
  function day(stamp) {
    const [month, date] = stamp.split('.').map(Number)
    return Date.UTC(2000, month - 1, date)
  }
  const dateRange = c => {
    const parts = c.stamp.match(/\d\d\.\d\d/g) || []
    return [day(parts[0] || ''), day(parts.at(-1) || '')]
  }
  function match(taken) {
    if (!taken) return
    const date = day(taken.slice(5, 10).replace('-', '.'))
    const hour = Number(taken.slice(11, 13))
    return slots.find(c => {
      const [first,last] = dateRange(c)
      return (first <= date && date <= last) ||
        (scene.name === '夜间大巴' && hour < 12 && date === first + 86400000)
    })
  }
  const plan = incoming.map(entry => ({...entry, slot:match(entry.taken)}))
  for (const row of plan) if (row.slot) load.set(row.slot.k, load.get(row.slot.k)+1)
  for (const row of plan) {
    if (row.slot) continue
    row.slot = fallback || slots.reduce((a,b) => load.get(b.k)<load.get(a.k) ? b : a)
    load.set(row.slot.k,load.get(row.slot.k)+1)
  }
  // With no timestamps, preserve selection order across successive appearances.
  if (plan.every(row => !row.taken)) {
    const order = plan.map(row => row.slot).sort((a,b) => a.k-b.k)
    plan.forEach((row,i) => row.slot = order[i])
  }
  const sizes = new Map(), seen = new Map()
  for (const row of plan) sizes.set(row.slot.k, (sizes.get(row.slot.k)||0)+1)
  for (const row of plan) {
    const k = row.slot.k
    seen.set(k,(seen.get(k)||0)+1)
    row.at = seen.get(k)/(sizes.get(k)+1)
  }
  return plan
}
