"""Build a portable copy of the demos with native browser module imports."""
import json
from pathlib import Path
from shutil import copyfile, rmtree

root = Path(__file__).resolve().parents[1]
site = root / 'release/preview/Gamr'
modules = ('audio', 'collision', 'input', 'maths', 'timing')
demos = ['index.html', 'examples/examples.css', 'examples/game/game.css']
for demo in (*modules, 'game'):
    script = 'game.js' if demo == 'game' else 'main.js'
    demos.extend([f'examples/{demo}/index.html', f'examples/{demo}/{script}'])
demos.extend(f'examples/audio/sounds/{sound}.wav' for sound in ('catch', 'hit', 'loop'))


def build():
    # Serve only the listed files. Never include old builds or local test fixtures.
    if site.exists():
        rmtree(site)
    imports = {f'gamr/{name}': f'../../dist/{name}.js' for name in modules}
    mapping = json.dumps({'imports': imports})
    for file in [*demos, *(f'dist/{name}.js' for name in modules)]:
        target = site / file
        target.parent.mkdir(parents=True, exist_ok=True)
        if file == "index.html":
            target.write_text((root / file).read_text().replace("./NOTICE.md", "./credits.txt"))
        elif file.startswith('examples/') and file.endswith('.html'):
            html = (root / file).read_text()
            target.write_text(html.replace('</head>', f'  <script type="importmap">{mapping}</script>\n</head>'))
        else:
            copyfile(root / file, target)
    credits = (root / 'NOTICE.md').read_text() + '\n' + (root / 'LICENSE').read_text()
    (site / 'credits.txt').write_text(credits)
    print('Static site ready in release/preview/Gamr/')


if __name__ == '__main__':
    build()
