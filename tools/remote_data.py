"""Verify the pinned public VPViz data endpoint and proxy only requested files in UI tests."""
import argparse
import gzip
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath
import time
import urllib.request
import urllib.parse

BASE = 'https://kravitzlab.github.io/VPViz-data/data/'
PIN = '892a6a9f64bbf7dd3fb78f73a7ad0252a615fa5d'
PREFIX = '/VPViz-data/data/'
ROOT = Path('test-data')
EXPECTED = {'mouse': (38130, 25699), 'macaque': (49542, 19915), 'baboon': (57724, 22048)}

def download(path, refresh=False):
    p = PurePosixPath(path)
    if p.is_absolute() or '..' in p.parts or not p.parts:
        raise ValueError('Invalid data path')
    target = ROOT.joinpath(*p.parts)
    if target.is_file() and not refresh:
        return target.read_bytes()
    req = urllib.request.Request(BASE + urllib.parse.quote(str(p), safe='/'), headers={'User-Agent':'VPViz-validation/1.0'})
    with urllib.request.urlopen(req, timeout=45) as response:
        blob = response.read()
    target.parent.mkdir(parents=True, exist_ok=True)
    # Concurrent browser requests may target the same file.
    import tempfile
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as tmp:
        tmp.write(blob)
    Path(tmp.name).replace(target)
    return blob

def verify():
    v = json.loads(download('version.json', refresh=True))
    assert v['schema'] == 1 and v['source'] == 'GSE277465' and v['pipeline_commit'] == PIN
    assert set(v['species']) == set(EXPECTED) and v['nuclei'] == 145396
    expected = dict(EXPECTED)
    if v.get('human', {}).get('verified') is True:
        assert v['human']['region'] == 'VeP' and v['human']['study'] == 'HMBA'
        assert v['human']['nuclei'] == 25455 and v['human']['genes'] == 16630
        expected['human'] = (25455, 16630)
    for sp, (n, g) in expected.items():
        d = json.loads(download(sp+'/index.json', refresh=True))
        qc = json.loads(download(sp+'/qc.json', refresh=True))
        assert d['species'] == sp and d['encoding'] == 'u16-gzip'
        assert len(d['cells']) == n and len(d['genes']) == g and len(d['totals']) == n
        assert qc['genes_roundtrip_verified'] == g
        idx = json.loads(download(sp+'/discovery/index.json', refresh=True))
        assert idx['genes'] == d['genes'] and sum(c['n'] for c in idx['clusters']) == n
        for symbol in ('Drd2','Gad2','Drd1'):
            j = next(i for i,x in enumerate(d['genes']) if x.lower() == symbol.lower())
            raw = gzip.decompress(download(f'{sp}/genes/{j}.bin.gz', refresh=True))
            assert len(raw) % 4 == 0
        c = idx['clusters'][0]
        summary = json.loads(gzip.decompress(download(sp+'/discovery/'+c['file'], refresh=True)))
        assert len(summary['detected']) == g and len(summary['sum_log1p_cp10k']) == g
        print(f'{sp}: {n} nuclei, {g} genes, source QC and discovery verified', flush=True)
    print('Independent public data host verified', flush=True)

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if not path.startswith(PREFIX):
            return super().do_GET()
        try:
            blob = download(urllib.parse.unquote(path[len(PREFIX):]))
        except Exception as e:
            self.send_error(502, str(e))
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/json' if path.endswith('.json') else 'application/octet-stream')
        self.send_header('Content-Length', str(len(blob)))
        self.end_headers()
        self.wfile.write(blob)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--wait', action='store_true')
    parser.add_argument('--serve', action='store_true')
    args = parser.parse_args()
    if args.wait:
        for attempt in range(40):
            try:
                verify()
                break
            except Exception as e:
                print(f'Data host not ready ({attempt+1}/40): {e}', flush=True)
                if attempt == 39:
                    raise
                time.sleep(30)
    elif args.serve:
        ThreadingHTTPServer(('127.0.0.1',8000),lambda *a,**kw: Handler(*a,directory='site',**kw)).serve_forever()
    else:
        verify()
