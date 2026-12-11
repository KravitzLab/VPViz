"""Build exact descriptive cluster summaries from verified VPViz sparse files.
Requires NumPy. Run: python prepare_discovery.py data/mouse
"""
import argparse
import gzip
import json
from pathlib import Path
import tempfile
import numpy as np


def build(root):
    root = Path(root)
    d = json.loads((root / 'index.json').read_text())
    if d['encoding'] != 'u16-gzip':
        raise ValueError('Expected raw uint16 sparse encoding')
    genes, cells = d['genes'], d['cells']
    totals = np.asarray(d['totals'], dtype=np.float64)
    if len(totals) != len(cells) or not np.all(np.isfinite(totals) & (totals > 0)):
        raise ValueError('Invalid library totals')
    clusters, group = np.unique([c['cluster'] for c in cells], return_inverse=True)
    n = len(clusters)
    sizes = np.bincount(group, minlength=n)
    detected = np.zeros((n, len(genes)), dtype=np.uint32)
    sums = np.zeros((n, len(genes)), dtype=np.float64)
    observed = np.zeros(len(cells), dtype=np.float64)
    for j in range(len(genes)):
        raw = gzip.decompress((root / 'genes' / f'{j}.bin.gz').read_bytes())
        if len(raw) % 4:
            raise ValueError(f'Invalid sparse length: gene {j}')
        idx, count = np.split(np.frombuffer(raw, dtype='<u2'), 2)
        if np.any(idx >= len(cells)) or np.any(count == 0) or np.any(idx[1:] <= idx[:-1]):
            raise ValueError(f'Invalid sparse entries: gene {j}')
        observed[idx] += count
        detected[:, j] = np.bincount(group[idx], minlength=n)
        sums[:, j] = np.bincount(group[idx], weights=np.log1p(10000.0 * count / totals[idx]), minlength=n)
    if not np.array_equal(observed, totals):
        raise ValueError('Decoded counts disagree with manifest library totals')
    out = root / 'discovery'
    out.mkdir(exist_ok=True)
    for k in range(n):
        payload = {'detected': detected[k].tolist(), 'sum_log1p_cp10k': sums[k].tolist()}
        (out / f'{k}.json.gz').write_bytes(gzip.compress(json.dumps(payload, separators=(',', ':')).encode(), mtime=0))
    manifest = {'version': 1, 'species': d['species'], 'genes': genes,
                'clusters': [{'label': str(c), 'n': int(sizes[k]), 'file': f'{k}.json.gz'} for k, c in enumerate(clusters)]}
    (out / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')))
    print(f"Verified {len(genes)} genes and {len(cells)} nuclei; wrote {n} cluster summaries")


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / 'genes').mkdir()
        d = {'species': 'test', 'encoding': 'u16-gzip', 'genes': ['A', 'B', 'Empty'],
             'cells': [{'cluster': 'x'}, {'cluster': 'y'}, {'cluster': 'x'}], 'totals': [5, 2, 3]}
        (root / 'index.json').write_text(json.dumps(d))
        for j, (idx, count) in enumerate([([0, 1], [2, 2]), ([0, 2], [3, 3]), ([], [])]):
            (root / 'genes' / f'{j}.bin.gz').write_bytes(gzip.compress(np.asarray(idx + count, dtype='<u2').tobytes()))
        build(root)
        a = json.loads(gzip.decompress((root / 'discovery/0.json.gz').read_bytes()))
        assert a['detected'] == [1, 2, 0]
        np.testing.assert_allclose(a['sum_log1p_cp10k'], [np.log1p(4000), np.log1p(6000) + np.log1p(10000), 0])
        d['totals'][0] += 1
        (root / 'index.json').write_text(json.dumps(d))
        try:
            build(root)
        except ValueError as e:
            assert 'library totals' in str(e)
        else:
            raise AssertionError('Corrupt totals accepted')
        print('Synthetic discovery test passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', nargs='?')
    parser.add_argument('--selftest', action='store_true')
    args = parser.parse_args()
    if args.selftest:
        selftest()
    elif args.root:
        build(args.root)
    else:
        parser.error('Specify a converted species folder or --selftest')
