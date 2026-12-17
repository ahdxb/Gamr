"""Bundle the verified npm archive, source and standalone browser demos."""
import json
from zipfile import ZIP_DEFLATED, ZipFile
from pages import build, demos, modules, root, site

build()
version = json.loads((root / 'package.json').read_text())['version']
name = f'gamr-{version}'
files = [
    'LICENSE', 'NOTICE.md', 'README.md', 'docs/API.md', 'docs/TESTING.md',
    'docs/RELEASE-NOTES.md', 'package.json', 'package-lock.json', '.gitignore',
    'tsconfig.json', 'playwright.config.js', 'scripts/make-sounds.py',
    'scripts/release-local.mjs', 'scripts/release-zip.py', 'scripts/pages.py',
    'examples/collision/collect.mjs', 'examples/collision/sweep.mjs',
    'tests/pages.config.js', 'tests/pages.spec.js',
    'tests/fixtures/imports.html', 'tests/fixtures/vite.config.js',
    'tests/unit/package.test.js', 'tests/unit/utilities.test.js',
    f'release/{name}.tgz', *demos,
]
for module in modules:
    files.extend([f'src/{module}.ts', f'dist/{module}.js', f'dist/{module}.d.ts'])
for suite in ('audio', 'examples', 'game', 'imports', 'input'):
    files.append(f'tests/browser/{suite}.spec.js')

archive = root / 'release' / f'{name}.zip'
with ZipFile(archive.with_suffix('.tmp'), 'w', ZIP_DEFLATED) as bundle:
    for file in files:
        bundle.write(root / file, f'{name}/{file}')
    for path in sorted(site.rglob('*')):
        if path.is_file():
            bundle.write(path, f'{name}/browser/{path.relative_to(site)}')
archive.with_suffix('.tmp').replace(archive)
print(f'Local download: release/{archive.name}')
