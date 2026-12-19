"""Fast-path regression tests: compare cumulative changes, never just the latest commit."""
import contextlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from classify_cosmetic import cosmetic, cosmetic_html

HTML = '<style>body{color:red}</style><span id="vpVersion">v0.1.0</span><button data-species="x"><svg class="species-icon" viewBox="0 0 10 10"><path d="M1 1"/></svg></button><input id="gene"><script>render()</script>'

def run(*args):
    return subprocess.check_output(['git', *args], text=True, stderr=subprocess.DEVNULL).strip()

def commit():
    run('add','.')
    run('commit','-m','test')
    return run('rev-parse','HEAD')

assert cosmetic_html(HTML) == cosmetic_html(HTML.replace('red','blue').replace('M1 1','M2 2').replace('v0.1.0','v0.1.1'))
for new in (HTML.replace('render()','bad()'), HTML.replace('id="gene"','id="other"'),
            HTML.replace('<path','<path onclick="bad()"'), HTML.replace('data-species="x"','data-species="y"')):
    assert cosmetic_html(HTML) != cosmetic_html(new)

cwd = Path.cwd()
with tempfile.TemporaryDirectory() as temp:
    try:
        os.chdir(temp)
        run('init')
        run('config','user.email','test@example.invalid')
        run('config','user.name','Test')
        Path('index.html').write_text(HTML)
        Path('app.js').write_text('const result=1;')
        first=commit()
        Path('index.html').write_text(HTML.replace('red','blue'))
        visual=commit()
        assert cosmetic(first,visual)
        Path('app.js').write_text('const result=2;')
        logic=commit()
        Path('index.html').write_text(HTML.replace('red','green'))
        latest=commit()
        assert cosmetic(logic,latest)
        assert not cosmetic(first,latest)  # unvalidated logic must not be skipped
        assert not cosmetic('',latest)
        assert not cosmetic(latest,first)
    finally:
        os.chdir(cwd)
print('Cosmetic scope regression checks passed')
