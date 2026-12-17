import { overlaps } from 'gamr/collision'

const player = { x: 3, y: 1, width: 2, height: 2 }
let coins = [{ x: 4, y: 2, radius: 0.5 }, { x: 12, y: 6, radius: 0.5 }]
let score = 0

coins = coins.filter(coin => {
  if (!overlaps(player, coin)) return true
  score++
  return false
})

console.log(`Score ${score} · ${coins.length} coin left`)
