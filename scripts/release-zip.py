"""Bundle the verified npm archive, source and standalone browser demos."""
from zipfile import ZIP_DEFLATED, ZipFile
from pages import build, demos, modules, package, root, site

build()
name = f"gamr-{package['version']}"
files = [
    'LICENSE', 'NOTICE.md', 'README.md', 'docs/API.md', 'docs/TESTING.md',
    'docs/RELEASE-NOTES.md', 'package.json', 'package-lock.json', '.gitignore',
    'tsconfig.json', 'playwright.config.js', f'release/{name}.tgz', *demos,
]
for module in modules:
    files.extend([f'src/{module}.ts', f'dist/{module}.js', f'dist/{module}.d.ts'])

# Only discover public source files. This also works in an extracted ZIP without Git.
for pattern in (
    'scripts/*.py', 'scripts/*.mjs', 'examples/collision/*.mjs',
    'tests/*.config.js', 'tests/*.spec.js', 'tests/browser/*.spec.js',
    'tests/unit/*.test.js', 'tests/fixtures/*.html', 'tests/fixtures/*.js',
):
    matches = [path for path in sorted(root.glob(pattern)) if not path.name.startswith('.')]
    if not matches:
        raise FileNotFoundError(f'No release files matched {pattern}')
    files.extend(path.relative_to(root).as_posix() for path in matches)

entries = {file: root / file for file in files}
for path in sorted(site.rglob('*')):
    if path.is_file():
        entries[f'browser/{path.relative_to(site).as_posix()}'] = path

archive = root / 'release' / f'{name}.zip'
temporary = archive.with_suffix('.tmp')
with ZipFile(temporary, 'w', ZIP_DEFLATED) as bundle:
    for file, path in entries.items():
        if path.resolve() != path or not path.is_file():
            raise ValueError(f'Expected a regular release file, received {path}')
        bundle.write(path, f'{name}/{file}')

with ZipFile(temporary) as bundle:
    if sorted(bundle.namelist()) != sorted(f'{name}/{file}' for file in entries) or bundle.testzip():
        raise ValueError('ZIP contents failed verification')
temporary.replace(archive)
print(f'Local download: release/{archive.name}')
