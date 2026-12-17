import { execFileSync } from 'node:child_process'
import { expect, test } from 'vitest'
import pkg from '../../package.json'

test('the package has no runtime dependencies', () => {
  expect(Object.keys(pkg.dependencies ?? {})).toEqual([])
})

test('the package exports all five independent utilities', () => {
  expect(Object.keys(pkg.exports).sort()).toEqual(['./audio', './collision', './input', './maths', './timing'])
})

test.each(Object.keys(pkg.exports).map(key => key.slice(2)))(
  '%s loads in plain Node without a browser',
  name => {
    // Run outside Vitest so Node resolves the built package as a game would.
    const output = execFileSync(process.execPath, [
      '--input-type=module', '-e', 'await import(process.argv[1])', `gamr/${name}`
    ], { encoding: 'utf8' })
    expect(output).toBe('')
  }
)
