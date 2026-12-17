import { execFileSync } from 'node:child_process'
import { expect, test } from 'vitest'
import pkg from '../../package.json'

test('the package has no runtime dependencies', () => {
  expect(Object.keys(pkg.dependencies ?? {})).toEqual([])
})

test.each(['timing', 'input', 'maths', 'collision', 'audio'])(
  '%s loads in plain Node without a browser',
  name => {
    // Run outside Vitest so Node resolves the built package as a game would.
    const output = execFileSync(process.execPath, [
      '--input-type=module', '-e', `await import('gamr/${name}')`
    ], { encoding: 'utf8' })
    expect(output).toBe('')
  }
)
