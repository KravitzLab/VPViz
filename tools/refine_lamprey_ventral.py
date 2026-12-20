"""Landmark-informed exploratory ventral pallium window, NOT a VP mask.
Input: source Wu H5AD and portal neuronal screen CSV (generated from public
portal coordinate and display-gene arrays; see companion notes).
Usage: python refine_lamprey_ventral.py lamrepy.3d.h5ad portal.csv.gz > result.json
"""
import argparse
from collections import Counter
import json
import h5py
import numpy as np
import pandas as pd
from scipy.spatial import cKDTree
from review_lamprey_spatial import broad,cat

GENES=['GAD1','SLC32A1','SLC17A6','SOX6','ISL1','LHX8','MEIS2','DRD2','ADORA2A','FOXP1']

def run(f,p):
    q=f['obsm/3d_align_spatial_confine'][:]
    r=cat(f,'region'); clusters=cat(f,'anno_whole_cluster')
    t=np.array([broad(x) for x in clusters])
    # Portal axes are labeled z,x,y; exact H5AD order is z,x,y from portal.
    dis,ix=cKDTree(q).query(p[['z','x','y']].to_numpy(),k=2)
    ok=(dis[:,0]<=1e-7)&(dis[:,1]>1e-7)
    p=p.loc[ok].copy();p['row']=ix[ok,0]
    if not p.row.is_unique:
        raise ValueError('Portal-to-H5AD mapping is not one-to-one')
    for g in GENES:
        if not np.isfinite(p[g]).all() or (p[g]<0).any():
            raise ValueError('Invalid portal display value '+g)
    p['class']=t[p.row]
    def counts(a):return dict(sorted(Counter(a).items()))
    def summary(mask):
        sel=p.loc[mask[p.row]&(p['class']=='Neuronal')]
        gaba=(sel.GAD1>0)|(sel.SLC32A1>0)
        return {'all_profiles':int(mask.sum()),'detailed_classes':counts(t[mask]),
          'source_regions':counts(r[mask]),'portal_matched_neurons':len(sel),
          'display_detected':{g:int((sel[g]>0).sum()) for g in GENES},
          'GAD1_or_SLC32A1':int(gaba.sum()),
          'GABA_and_SOX6':int((gaba&(sel.SOX6>0)).sum()),
          'GABA_and_LHX8':int((gaba&(sel.LHX8>0)).sum()),
          'GABA_and_ISL1':int((gaba&(sel.ISL1>0)).sum()),
          'GABA_and_ISL1_and_MEIS2':int((gaba&(sel.ISL1>0)&(sel.MEIS2>0)).sum())}
    out={'coordinate_tolerance':1e-7,'matched_portal_rows':int(ok.sum()),
         'unmatched_or_ambiguous':int((~ok).sum()),
         'matched_detailed_classes':counts(p['class']),'windows':{},'groups':{}}
    vv=np.zeros(len(q),bool);dd=vv.copy()
    for center in [6.5,7.0]:
        for side,z0,z1 in [('low',1,3.8),('high',6,8.8)]:
            slab=(q[:,1]>=center-.25)&(q[:,1]<center+.25)&(q[:,2]>=z0)&(q[:,2]<=z1)
            ce=q[slab&(r=='cerebral')];ep=q[slab&(r=='ependyma')];st=q[slab&(r=='Striatum')]
            if min(len(ce),len(ep),len(st))<20:
                raise ValueError('Missing landmark in selected slab')
            x0=np.quantile(ce[:,0],.05);x1=np.quantile(ep[:,0],.10)
            zlo,zhi=(np.min(ce[:,2]),np.quantile(st[:,2],.1)-.2) if side=='low' else (np.quantile(st[:,2],.9)+.2,np.max(ce[:,2])+.001)
            d0=np.quantile(ep[:,0],.90); d1=d0+(x1-x0)
            for label,lo,hi in [('ventral',x0,x1),('dorsal',d0,d1)]:
                assert hi>lo and zhi>zlo
                mask=slab&(q[:,0]>=lo)&(q[:,0]<hi)&(q[:,2]>=zlo)&(q[:,2]<zhi)
                out['windows'][f'{center}_{side}_{label}']={'bounds_xyz_half_open':[[float(lo),float(hi)],[center-.25,center+.25],[float(zlo),float(zhi)]],**summary(mask)}
                if label=='ventral':vv|=mask
                else:dd|=mask
    assert not (vv&dd).any()
    for name,mask in [('ventral',vv),('dorsal',dd),('striatum',r=='Striatum'),('cerebral',r=='cerebral')]:
        out['groups'][name]=summary(mask)
    return out

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('h5ad');a.add_argument('portal_csv');args=a.parse_args()
    with h5py.File(args.h5ad,'r') as f:print(json.dumps(run(f,pd.read_csv(args.portal_csv)),indent=2))
