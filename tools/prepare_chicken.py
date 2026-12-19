"""Build the experimental chicken dataset from GSE262321 public raw files.
Requires numpy, pandas, scipy, scikit-learn, umap-learn.
Use --source with the four GEO supplementary files (without GSE262321_ prefix).
"""
import argparse, gzip, hashlib, json
from pathlib import Path
from collections import Counter
import numpy as np
import pandas as pd
from scipy.io import mmread
from sklearn.decomposition import PCA
import umap

def sha(b): return hashlib.sha256(b).hexdigest()
def dump(x): return json.dumps(x, separators=(',', ':'), allow_nan=False).encode()
def build(source, out):
    files=['gex_barcodes.tsv.gz','gex_counts_matrix.mtx.gz','gex_genes.tsv.gz','meta_data.tsv.gz']
    hashes={f:sha((source/f).read_bytes()) for f in files}
    g=pd.read_csv(source/files[2], sep='\t', header=None, dtype=str, keep_default_na=False)
    b=pd.read_csv(source/files[0],sep='\t',header=None,dtype=str)[0]
    meta=pd.read_csv(source/files[3],sep='\t').set_index('cell_id').loc[b]
    with gzip.open(source/files[1]) as f: X=mmread(f).tocsr()
    assert X.shape==(15119,24488) and b.is_unique and meta.index.is_unique
    symbols=g[1].str.upper().to_numpy()
    def hits(names):
        return np.array([np.asarray(X[symbols==m].sum(axis=0)).ravel()>0 for m in names]).sum(axis=0)
    keep=meta.celltype.isin(['INH_1','INH_2']).to_numpy() & (hits(['GAD1','GAD2','SLC32A1'])>=1) & (hits(['NKX2-1','LHX6','LHX8'])>=2) & (hits(['PPP1R1B','DRD1','DRD2','TAC1','PENK','ADORA2A','RGS9'])<=1)
    meta=meta.iloc[np.flatnonzero(keep)]
    assert Counter(meta.celltype)=={'INH_1':60,'INH_2':59}
    raw=X[:,keep].toarray()
    assert raw.min()>=0 and raw.max()<=65535 and np.all(raw==raw.astype('<u2'))
    counts=Counter(symbols)
    genes=[sym if sym and counts[sym.upper()]==1 else gid for gid,sym in zip(g[0],g[1])]
    assert len(set(s.upper() for s in genes))==len(genes)
    totals=raw.sum(axis=0)
    assert np.all(totals>0)
    norm=np.log1p(raw*10000./totals)
    top=np.argsort(-norm.var(axis=1),kind='stable')[:2000]
    pca=PCA(n_components=30,svd_solver='full').fit_transform(norm[top].T).astype('<f4')
    xy=umap.UMAP(n_neighbors=15,min_dist=.3,random_state=42,n_jobs=1).fit_transform(pca)
    cells=[dict(id=i,cluster=r.celltype,celltype='GABAergic neurons',author_celltype=r.celltype,source_label=r.description_celltype,study='Hecker 2025',region='Telencephalon',sample=None,sex=None,source_sample=r.sample_name,sample_type=r.sample_type,x=float(x),y=float(y)) for (i,r),(x,y) in zip(meta.iterrows(),xy)]
    d=dict(dataset_id='hecker_chicken',species='chicken',study='Hecker 2025',assay='snRNA-seq',candidate_only=True,encoding='u16-packed-gzip',genes=genes,cells=cells,totals=totals.tolist(),units='log1p(CP10K) · raw UMI counts, marker-selected candidates; Unverified VP',embedding='UMAP of 30 PCs, top 2,000 variable genes (candidate nuclei only)')
    out.mkdir(parents=True,exist_ok=True)
    (out/'index.json').write_bytes(dump(d))
    packed=gzip.compress(raw.astype('<u2').tobytes(),mtime=0)
    (out/'expression.bin.gz').write_bytes(packed)
    assert np.array_equal(np.frombuffer(gzip.decompress(packed),dtype='<u2').reshape(raw.shape),raw)
    q=dict(cells=len(cells),genes=len(genes),source_cells=X.shape[1],candidate_only=True,counts_match_source=True,expression_sha256=sha(packed),clusters=dict(Counter(meta.celltype)),source_preparations=sorted(meta.sample_name.unique()),donors=None,ambiguous_symbol_rows=sum(counts[s]>1 for s in symbols),markers={name:int(np.sum(raw[genes.index(name)]>0)) for name in ['GAD1','GAD2','SLC32A1','NKX2-1','LHX6','LHX8'] if name in genes})
    (out/'qc.json').write_bytes(dump(q))
    provenance=dict(paper='https://doi.org/10.1126/science.adp3957',geo='https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE262321',spatial_geo=['GSE262322','GSE275097'],source_sha256=hashes,age='15-day-old domestic chicken',selection='Author INH_1 or INH_2; >=1 detected GAD1/GAD2/SLC32A1; >=2 detected NKX2-1/LHX6/LHX8; <=1 detected PPP1R1B/DRD1/DRD2/TAC1/PENK/ADORA2A/RGS9. Detection = raw count > 0, duplicate source symbols considered together for screening.',limitations=['Unverified VP: marker-selected telencephalic nuclei, not an anatomical VP dissection. Spatial data do not identify individual nuclei or confirm VP.','Two source preparations; independent biological donors not established, so sample and sex are unknown.','Selection on markers makes expression estimates for those markers biased; not representative of total VP or telencephalon.','Author inhibitory labels retained; broad GABA class supported by detection criterion, no finer homology inferred.','All measured features retained; ambiguous case-insensitive gene symbols replaced with native Ensembl IDs; shared symbol matching is not orthology.'],gene_annotation=[{'id':gid,'symbol':sym,'display':name} for gid,sym,name in zip(g[0],g[1],genes) if name!=sym],normalization='log1p(raw count * 10000 / all measured feature counts per nucleus)')
    (out/'provenance.json').write_bytes(dump(provenance))
    disc=out/'discovery';disc.mkdir(exist_ok=True)
    clusters=[]
    for k,label in enumerate(sorted(meta.celltype.unique())):
        mask=meta.celltype.to_numpy()==label
        file=f'{k}.json.gz';clusters.append(dict(label=label,n=int(mask.sum()),file=file))
        (disc/file).write_bytes(gzip.compress(dump(dict(detected=(raw[:,mask]>0).sum(axis=1).tolist(),sum_log1p_cp10k=norm[:,mask].sum(axis=1).tolist())),mtime=0))
    (disc/'index.json').write_bytes(dump(dict(version=1,species='chicken',genes=genes,clusters=clusters)))
    emb=out/'umap';emb.mkdir(exist_ok=True)
    (emb/'pca.f32.gz').write_bytes(gzip.compress(pca.tobytes(),mtime=0))
    (emb/'index.json').write_bytes(dump(dict(schema=1,dataset_id='hecker_chicken',n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',sha256=sha(pca.tobytes()),cell_ids_sha256=sha(dump([c['id'] for c in cells])),source_manifest_sha256=sha((out/'index.json').read_bytes()),feature_genes=[genes[i] for i in top],normalization='log1p(CP10K) PCA')))
    print(q)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();build(a.source,a.out)
