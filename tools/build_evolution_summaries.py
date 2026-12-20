"""Precompute exact pooled expression summaries for the evolutionary trend screen.

Reads the verified per-original-cluster summaries, never individual gene files.
The UI validates the source-manifest SHA before using the compact sidecar.
"""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import time
import urllib.request
import urllib.error

REMOTE = {
    **{i: 'https://kravitzlab.github.io/VPViz-data/data/' for i in ('mouse', 'macaque', 'baboon')},
    **{i: 'https://kravitzlab.github.io/VPViz-HMBA/data/' for i in ('human', 'hmba_macaque')},
    **{i: 'https://kravitzlab.github.io/VPViz-Ottenheimer/data/' for i in ('ottenheimer_mouse', 'ottenheimer_rat')},
}
LOCAL = {
    'hmba_marmoset_xenium': 'xenium-data', 'allen_mouse_merfish': 'merfish-data',
    'zhang_mouse_merfish': 'zhang-data', 'hmba_human_merscope': 'human-merscope-data',
    'hmba_macaque_merscope': 'macaque-merscope-data',
}

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def get_remote(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'VPViz-evolution-aggregate/1.0'})
            with urllib.request.urlopen(req, timeout=45) as response:
                return response.read()
        except (OSError, urllib.error.URLError):
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)

def validate_manifest(d, m):
    counts = Counter(c['cluster'] for c in d['cells'])
    if (m['version'] != 1 or m['species'] != d['species'] or m['genes'] != d['genes']
        or len(m['clusters']) != len(counts)
        or len({c['label'] for c in m['clusters']}) != len(counts)
        or any(c['n'] != counts.get(c['label']) or not re.fullmatch(r'\d+\.json\.gz', c['file']) for c in m['clusters'])
        or len({c['file'] for c in m['clusters']}) != len(counts)):
        raise ValueError('Discovery manifest does not match source annotations')
    return len(d['genes']), len(d['cells'])

def aggregate(read, d, m, workers=12):
    g, n = validate_manifest(d, m)
    det, sums = [0]*g, [0.0]*g
    def load(c):
        p = json.loads(gzip.decompress(read('discovery/'+c['file'])))
        a, b = p['detected'], p['sum_log1p_cp10k']
        if len(a) != g or len(b) != g or any(type(v) is not int or not 0 <= v <= c['n'] for v in a) or any(type(v) not in (int,float) or not math.isfinite(v) or v < 0 for v in b):
            raise ValueError('Invalid cluster summary '+c['label'])
        return a,b
    # Bound queued payloads; consume in source order for reproducible sums.
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for i in range(0,len(m['clusters']),workers*2):
            for a,b in pool.map(load,m['clusters'][i:i+workers*2]):
                det = [x+y for x,y in zip(det,a)]
                sums = [x+y for x,y in zip(sums,b)]
    if any(v>n for v in det) or any(not math.isfinite(v) for v in sums):
        raise ValueError('Invalid aggregate')
    return det,sums

def build_one(site, cache, id, read):
    raw=read('index.json')
    d=json.loads(raw)
    manifest_raw=read('discovery/index.json')
    m=json.loads(manifest_raw)
    g,n=validate_manifest(d,m)
    identity={'version':1,'dataset_id':id,'source_sha256':digest(raw),'discovery_sha256':digest(manifest_raw),'n':n}
    target=cache/(id+'.json.gz')
    payload=None
    if target.exists():
        try:
            p=json.loads(gzip.decompress(target.read_bytes()))
            if all(p.get(k)==v for k,v in identity.items()) and len(p['detected'])==g and len(p['sum_log1p_cp10k'])==g and all(type(v) is int and 0<=v<=n for v in p['detected']) and all(type(v) in (int,float) and math.isfinite(v) and v>=0 for v in p['sum_log1p_cp10k']):
                payload=p
        except (OSError,ValueError,KeyError,TypeError):
            pass
    if payload is None:
        det,sums=aggregate(read,d,m)
        payload={**identity,'detected':det,'sum_log1p_cp10k':sums}
        target.write_bytes(gzip.compress(json.dumps(payload,separators=(',',':'),allow_nan=False).encode(),mtime=0))
        print(id, 'aggregated', g, 'genes /', len(m['clusters']), 'clusters', flush=True)
    else:
        print(id, 'verified cached aggregate', flush=True)
    (site/'evolution'/target.name).write_bytes(target.read_bytes())

def selftest():
    d={'species':'mouse','genes':['A','B'],'cells':[{'cluster':'x'},{'cluster':'y'},{'cluster':'x'}]}
    m={'version':1,'species':'mouse','genes':d['genes'],'clusters':[{'label':'x','n':2,'file':'0.json.gz'},{'label':'y','n':1,'file':'1.json.gz'}]}
    files={'discovery/0.json.gz':{'detected':[2,0],'sum_log1p_cp10k':[5.0,0]},'discovery/1.json.gz':{'detected':[0,1],'sum_log1p_cp10k':[0,3.0]}}
    def read(path):return gzip.compress(json.dumps(files[path]).encode())
    assert aggregate(read,d,m)==([2,1],[5.0,3.0])
    files['discovery/0.json.gz']['detected'][0]=3
    try:aggregate(read,d,m)
    except ValueError:pass
    else:raise AssertionError('Invalid detection count accepted')
    print('Evolution aggregate self-test passed')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--site',type=Path,default=Path('site'))
    parser.add_argument('--cache',type=Path,default=Path('.evolution-cache'))
    parser.add_argument('--selftest',action='store_true')
    args=parser.parse_args()
    if args.selftest:selftest()
    else:
        args.cache.mkdir(parents=True,exist_ok=True)
        (args.site/'evolution').mkdir(parents=True,exist_ok=True)
        for id,base in REMOTE.items():
            build_one(args.site,args.cache,id,lambda p,base=base,id=id:get_remote(base+id+'/'+p))
        for id,folder in LOCAL.items():
            path=args.site/folder/id
            build_one(args.site,args.cache,id,lambda p,path=path:(path/p).read_bytes())
