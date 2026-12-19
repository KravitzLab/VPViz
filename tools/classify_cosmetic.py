"""Classify changes against the last successful Pages deployment; fail closed."""
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

STYLE = re.compile(r"(<style(?:\s[^<>]*)?>)[^<]*(</style>)", re.I)
ICON = re.compile(r'(<button\b[^<>]*\bdata-species="[^"]+"[^<>]*>)(<svg class="species-icon"(?=[\s>])[^<>]*>[\s\S]*?</svg>)')
VERSION = re.compile(r'(id="vpVersion">)v\d+\.\d+\.\d+(?=<)')
TAGS = {'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect'}
ATTRS = {'class','viewBox','aria-hidden','fill','stroke','stroke-width','stroke-linecap',
         'stroke-linejoin','opacity','fill-rule','clip-rule','d','cx','cy','r','rx','ry',
         'x','y','x1','y1','x2','y2','width','height','points','transform'}

def safe_icon(svg):
    try:
        root = ET.fromstring(svg)
        return all(e.tag in TAGS and set(e.attrib) <= ATTRS
                   and not (e.text or '').strip() and not (e.tail or '').strip()
                   and all(not re.search(r'url\s*\(|javascript:|https?:', v, re.I)
                           for v in e.attrib.values()) for e in root.iter())
    except ET.ParseError:
        return False

def cosmetic_html(html):
    # Only CSS bodies, the displayed version, and safe inline species art may vary.
    # Script, data roots, controls, labels, links, and icon button attributes must match.
    html = STYLE.sub(r'\1[CSS]\2', html)
    html = VERSION.sub(r'\1[VERSION]', html)
    return ICON.sub(lambda m: m[1] + '[SPECIES ICON]' if safe_icon(m[2]) else m[0], html)

def git(*args):
    return subprocess.check_output(['git', *args], text=True)

def cosmetic(base, head):
    if not re.fullmatch(r'[0-9a-f]{40}', base):
        return False
    if subprocess.run(['git','merge-base','--is-ancestor',base,head]).returncode:
        return False
    paths = set(git('diff','--name-only','--no-renames',base,head).splitlines())
    if not paths or not paths <= {'index.html','assets/guide.css'}:
        return False
    if 'index.html' in paths:
        if cosmetic_html(git('show',base+':index.html')) != cosmetic_html(git('show',head+':index.html')):
            return False
    return True

if __name__ == '__main__':
    try:
        print('true' if cosmetic(sys.argv[1], sys.argv[2]) else 'false')
    except (IndexError, OSError, subprocess.CalledProcessError, UnicodeError):
        print('false')
