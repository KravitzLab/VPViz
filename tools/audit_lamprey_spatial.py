"""Audit the author annotations in Wu et al. STDS0000403 lamrepy.3d.h5ad.

Usage: python audit_lamprey_spatial.py lamrepy.3d.h5ad > lamprey_metadata_audit.json
Requires h5py and numpy. Reads annotations, not expression; makes no VP calls.
"""
import argparse
import json
import h5py


def audit(f):
    """Accept an open HDF5 AnnData handle; return region, class and section counts."""
    def cat(k):
        d = f['obs'][k]
        return d['categories'].asstr()[:], d['codes'][:]

    regions, rc = cat('region')
    sections, sc = cat('slices')
    types, tc = cat('level1')
    n = int(f['X'].attrs['shape'][0])
    if any(len(c) != n for c in (rc, sc, tc)):
        raise ValueError('Annotation lengths differ from X rows')
    out = {
        'shape': f['X'].attrs['shape'].tolist(),
        'region_counts': {},
        'sections': {},
        'type_counts': {},
        'unassigned_region': int((rc < 0).sum()),
        'coordinates_shape': list(f['obsm/3d_align_spatial_confine'].shape),
        'X_dtype': str(f['X/data'].dtype),
    }
    for i, reg in enumerate(regions):
        sel = rc == i
        out['region_counts'][reg] = {
            'total': int(sel.sum()),
            'by_level1': {t: int((sel & (tc == j)).sum()) for j, t in enumerate(types)},
            'by_section': {s: int((sel & (sc == j)).sum()) for j, s in enumerate(sections)
                           if (sel & (sc == j)).any()},
        }
    out['sections'] = {s: int((sc == j).sum()) for j, s in enumerate(sections)}
    out['type_counts'] = {s: int((tc == j).sum()) for j, s in enumerate(types)}
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('h5ad')
    args = parser.parse_args()
    with h5py.File(args.h5ad, 'r') as source:
        print(json.dumps(audit(source), indent=2))
