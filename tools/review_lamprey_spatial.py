"""Wu et al. lamprey spatial atlas: detailed annotation and geometric pilot audit.
Usage: python review_lamprey_spatial.py lamrepy.3d.h5ad > lamprey_spatial_review.json
Requires h5py and numpy. No region is assigned ventral pallidum.
"""
import argparse
from collections import Counter
import json
import numpy as np
import h5py

CLASSES = {'Neu':'Neuronal', 'Glia':'Glia', 'Vasc':'Vascular', 'Epend':'Ependymal',
           'Chor':'Choroid plexus', 'Meni':'Meningeal', 'Photo':'Photoreceptor'}
BOXES = {
    'low_z_ventral_pilot': [[3,5.3],[6.25,8.25],[1.6,3.25]],
    'high_z_ventral_pilot': [[3,5.3],[6.25,8.25],[6.55,8.2]],
    'low_z_dorsal_comparator': [[5.3,7.6],[6.25,8.25],[1.6,3.25]],
    'high_z_dorsal_comparator': [[5.3,7.6],[6.25,8.25],[6.55,8.2]],
}

def cat(f,k):
    d=f['obs'][k]
    labels=d['categories'].asstr()[:]
    code=d['codes'][:]
    if np.any(code<0) or np.any(code>=len(labels)):
        raise ValueError(f'Invalid or missing category code in {k}')
    return labels[code]

def broad(cluster):
    return next((CLASSES[t] for t in cluster.split('-') if t in CLASSES),'Unresolved')

def review(f):
    coords=f['obsm/3d_align_spatial_confine'][:]
    region,section,cluster,level1=[cat(f,k) for k in ('region','slices','anno_whole_cluster','level1')]
    if coords.shape!=(len(region),3) or not np.isfinite(coords).all():
        raise ValueError('Invalid spatial coordinates')
    if not all(len(v)==len(region) for v in (section,cluster,level1)):
        raise ValueError('Annotation lengths differ')
    types=np.array([broad(c) for c in cluster])
    def count(v):
        return dict(sorted(Counter(v).items()))
    def summary(mask):
        return {'total':int(mask.sum()), 'by_detailed_cluster_class':count(types[mask]),
                'by_region':count(region[mask]), 'by_section':count(section[mask]),
                'by_author_cluster':count(cluster[mask])}
    records={'coordinate_key':'obsm/3d_align_spatial_confine',
             'shape':list(coords.shape),'min':coords.min(axis=0).tolist(),
             'max':coords.max(axis=0).tolist(),
             'class_rule':'Exact tokens from anno_whole_cluster; no marker inference',
             'whole_atlas':summary(np.ones(len(region),dtype=bool)),
             'regions':{r:summary(region==r) for r in ('Striatum','preoptic_region','thalamus','cerebral')},
             'level1_by_detailed_class':{r:count(types[level1==r]) for r in sorted(set(level1))},
             'pilots':{}}
    for name,limits in BOXES.items():
        limits=np.asarray(limits)
        mask=np.all((coords>=limits[:,0])&(coords<limits[:,1]),axis=1)
        records['pilots'][name]={'bounds_xyz_half_open':limits.tolist(),**summary(mask)}
    return records

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('h5ad')
    args=parser.parse_args()
    with h5py.File(args.h5ad,'r') as f:
        print(json.dumps(review(f),indent=2))
