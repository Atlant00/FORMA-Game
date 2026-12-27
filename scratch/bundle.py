"""Run after npm run build to pack the game into a single offline file."""
from pathlib import Path
import base64
import mimetypes
import re
import subprocess

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
html = (dist / 'index.html').read_text(encoding='utf-8')


def data(path):
    mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def file_for(url):
    return dist / url.lstrip('./')


def stylesheet(match):
    css = file_for(match[1]).read_text(encoding='utf-8')
    for asset in (dist / 'assets').glob('*'):
        if asset.suffix not in ['.css', '.js']:
            css = css.replace('/assets/' + asset.name, data(asset))
    return '<style>' + css + '</style>'


def script(match):
    code = file_for(match[1]).read_text(encoding='utf-8')
    source = code.replace('</script', r'<\/script')
    subprocess.run(['node', '--input-type=module', '--check'], input=source, text=True, check=True)
    return '<script type="module">' + source + '</script>'


html = re.sub(r'<link rel="stylesheet"[^>]*href="([^"]+)">', stylesheet, html)
html = re.sub(r'<script type="module"[^>]*src="([^"]+)"></script>', script, html)
html = re.sub(r'(src|href)="((?:/|\./)[^"]+)"',
              lambda m: m[1] + '="' + data(file_for(m[2])) + '"', html)
assert '/assets/' not in html
assert html.count('data:font/woff2;base64,') == len(list((dist / 'assets').glob('*.woff2')))
assert html.count('data:image/webp;base64,') == 4
output = root / 'Forma.html'
output.write_text(html, encoding='utf-8')
(root / 'index.html').write_bytes(output.read_bytes())
print(f'{output} — {output.stat().st_size:,} bytes')
