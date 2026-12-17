import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const modules = Object.keys(pkg.exports).map(key => key.slice(2))
const staging = await mkdtemp(join(tmpdir(), 'gamr-package-'))
const documentation = [
  'LICENSE', 'README.md', 'NOTICE.md', 'docs/API.md', 'docs/TESTING.md', 'docs/RELEASE-NOTES.md'
]

try {
  const npm = (args, cwd) => execFileSync('npm', ['--cache', join(staging, 'cache'), ...args], {
    cwd, encoding: 'utf8'
  })
  const [pack] = JSON.parse(npm(['pack', '--json', '--pack-destination', staging], root))
  const expected = [
    'package.json', ...documentation,
    ...modules.flatMap(name => [`dist/${name}.js`, `dist/${name}.d.ts`])
  ]
  assert.deepEqual(pack.files.map(file => file.path).sort(), expected.sort())

  const archive = join(staging, pack.filename)
  const consumer = join(staging, 'consumer')
  await mkdir(consumer)
  await writeFile(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module' }))
  npm(['install', archive, '--offline', '--no-audit', '--no-fund', '--ignore-scripts'], consumer)
  const installed = (await readdir(join(consumer, 'node_modules'))).filter(name => !name.startsWith('.'))
  assert.deepEqual(installed, ['gamr'])

  const packageRoot = join(consumer, 'node_modules/gamr')
  for (const document of documentation) {
    const path = join(packageRoot, document)
    const markdown = await readFile(path, 'utf8')
    for (const [, link] of markdown.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (link.startsWith('#') || URL.canParse(link)) continue
      const target = resolve(dirname(path), decodeURIComponent(link.split('#')[0]))
      const location = relative(packageRoot, target)
      assert(location !== '..' && !location.startsWith(`..${sep}`), `${document} links outside the package: ${link}`)
      await stat(target).catch(error => {
        throw new Error(`${document} links to a missing package file: ${link}`, { cause: error })
      })
    }
  }

  await writeFile(join(consumer, 'check.mjs'), `
    import assert from 'node:assert/strict'
    import { createClock } from 'gamr/timing'
    import { createInput } from 'gamr/input'
    import { createRandom, moveTowards } from 'gamr/maths'
    import { overlaps, sweep } from 'gamr/collision'
    import { createAudio } from 'gamr/audio'
    const clock = createClock({ frequency: 2 })
    assert.equal(clock.advance(1, step => assert.equal(step, .5)), 2)
    assert.equal(clock.elapsed, 1)
    assert.equal(typeof createInput, 'function')
    assert.equal(createRandom(42).int(0, 9), createRandom(42).int(0, 9))
    assert.deepEqual(moveTowards({ x: 0, y: 0 }, { x: 2, y: 0 }, 1), { x: 1, y: 0 })
    assert.equal(createAudio().active, false)
    assert.equal(sweep({ x: -3, y: 1, radius: 1 }, { x: 4, y: 0 },
      { x: 0, y: 0, width: 2, height: 2 }).time, .5)
    assert.equal(overlaps({ x: 0, y: 0, width: 2, height: 2 }, { x: 1, y: 1, radius: 1 }), true)
  `)
  execFileSync(process.execPath, ['check.mjs'], { cwd: consumer, stdio: 'inherit' })

  await writeFile(join(consumer, 'collision.ts'), `
    import { overlaps, sweep, type Rectangle, type SweepHit } from 'gamr/collision'
    import type { Clock, ClockOptions } from 'gamr/timing'
    import type { Input } from 'gamr/input'
    import type { Random, Vector } from 'gamr/maths'
    import type { AudioSession } from 'gamr/audio'
    export type ExampleTypes = [Clock, ClockOptions, Input, Vector, Random, AudioSession]
    export function reachCoin(player: Rectangle, coin: Rectangle, movement: Vector): SweepHit | null {
      return sweep(player, movement, coin)
    }
    export function catchCoin(player: Rectangle, coin: Rectangle) {
      return overlaps(player, coin)
    }
  `)
  execFileSync(join(root, 'node_modules/.bin/tsc'), [
    '--noEmit', '--strict', '--module', 'NodeNext', '--target', 'ES2022', 'collision.ts'
  ], { cwd: consumer, stdio: 'inherit' })

  const bundled = new Set()
  await build({
    root: consumer,
    configFile: false,
    logLevel: 'error',
    build: { lib: { entry: 'collision.ts', formats: ['es'], fileName: 'collision' } },
    plugins: [{
      name: 'verify-consumer-bundle',
      generateBundle(_options, output) {
        for (const chunk of Object.values(output)) {
          if (chunk.type === 'chunk') {
            for (const id of Object.keys(chunk.modules)) {
              if (id.includes('/node_modules/gamr/')) bundled.add(id.split('/').at(-1))
            }
          }
        }
      }
    }]
  })
  assert.deepEqual([...bundled], ['collision.js'])
  assert.doesNotMatch(await readFile(join(consumer, 'dist/collision.js'), 'utf8'),
    /AudioContext|pointerdown|bindPointer|createAudio/)

  const releases = join(root, 'release')
  await mkdir(releases, { recursive: true })
  await copyFile(archive, join(releases, pack.filename))
  console.log('Verified archive contents, documentation links, five imports, TypeScript declarations, and a collision-only browser bundle.')
  console.log(`Local archive: release/${pack.filename}`)
} finally {
  await rm(staging, { recursive: true, force: true })
}
