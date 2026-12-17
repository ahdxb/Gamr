import { sweep } from 'gamr/collision'

const player = { x: 0, y: 2, radius: 1 }
const movement = { x: 12, y: 0 }
const targets = [
  { name: 'gate', x: 9, y: 0, width: 1, height: 4 },
  { name: 'crate', x: 4, y: 0, width: 1, height: 4 },
  { name: 'ledge', x: 2, y: 6, width: 2, height: 1 }
]

const hits = targets.flatMap(target => {
  const hit = sweep(player, movement, target)
  return hit ? [{ target, hit }] : []
}).sort((a, b) => a.hit.time - b.hit.time)

const [first] = hits
console.log('First hit:', first?.target.name ?? 'none')
console.log('All hits:', hits.map(({ target }) => target.name).join(', '))
