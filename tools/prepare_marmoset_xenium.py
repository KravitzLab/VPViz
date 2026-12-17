"""Build the VP-only HMBA marmoset Xenium dataset from pinned public sources."""
import argparse, gzip, hashlib, json, shutil, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import pandas as pd
import h5py
from sklearn.decomposition import PCA
from umap import UMAP
from prepare_discovery import build as discovery

RELEASE = '20261101'
DATASET = 'HMBA-BG-Xenium-Marmoset'
BASE = 'https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/'
FILES = {
 'cell_anatomical_annotations.csv': ('metadata','cell_anatomical_annotations.csv','7329a993f5fb86d173241951acc70f46'),
 'cell_metadata.csv': ('metadata','cell_metadata.csv','14ac4cbb5c6c162a0701800165fec30a'),
 'slab_plane_coordinates.csv': ('metadata','slab_plane_coordinates.csv','e383e33ab1a7554df193f7a88150c701'),
 'mmc_results.csv': ('metadata','mmc_results.csv','37751335034ff06283193a6740eca3a6'),
 'gene.csv': ('metadata','gene.csv','3849a4153985ed0e77b18aff8991e6a8'),
 'donor.csv': ('metadata','donor.csv','c2c805978e3927e3a547878ff6efd438'),
 'raw.h5ad': ('expression_matrices','Xenium-CJ23.56.004-BG-raw.h5ad','9507af03e922ff971f672e85242d6d21'),
}
def digest(path):
    with path.open('rb') as f: return hashlib.file_digest(f,'md5').hexdigest()
def write_json(path,obj):
    path.write_text(json.dumps(obj,separators=(',',':'),allow_nan=False),encoding='utf-8')
def sources(directory):
    directory.mkdir(parents=True,exist_ok=True)
    def fetch(item):
        name,(kind,remote,expected)=item
        url=f'{BASE}{kind}/{DATASET}/{RELEASE}/{remote}'
        path=directory/name
        if not path.exists():
            tmp=path.with_suffix(path.suffix+'.part')
            with urllib.request.urlopen(url,timeout=120) as r,tmp.open('wb') as f: shutil.copyfileobj(r,f)
            if digest(tmp)!=expected: raise ValueError(f'Checksum mismatch: {name}')
            tmp.replace(path)
        if digest(path)!=expected: raise ValueError(f'Checksum mismatch: {name}')
        print('Verified',name,flush=True)
        return name,{'url':url,'md5':expected}
    with ThreadPoolExecutor(max_workers=4) as ex: return dict(ex.map(fetch,FILES.items()))
def build(directory,out):
    hashes=sources(directory)
    a=pd.read_csv(directory/'cell_anatomical_annotations.csv',usecols=['cell_label','VeP','parcellation_term_symbol'])
    ids=set(a.loc[a.VeP & (a.parcellation_term_symbol=='VeP'),'cell_label'])
    assert len(ids)==12581 and a.cell_label.is_unique
    def subset(name,cols):
        d=pd.concat([c[c.cell_label.isin(ids)] for c in pd.read_csv(directory/name,usecols=['cell_label',*cols],chunksize=100000)])
        assert len(d)==len(ids) and d.cell_label.is_unique
        return d.set_index('cell_label')
    c=subset('cell_metadata.csv',['qc_pass','total_counts_genes','n_unique_genes','n_nuclei_in_cell'])
    m=subset('mmc_results.csv',['Class','Subclass','Group','Cluster','Cluster_bootstrapping_probability','hierarchy_consistent'])
    s=subset('slab_plane_coordinates.csv',['x_slab_mm','y_slab_mm','slab_plane_label'])
    c=c[c.qc_pass].join(m).join(s)
    assert len(c)==12248 and c.slab_plane_label.nunique()==6 and c[['x_slab_mm','y_slab_mm']].notna().all().all()
    donor=pd.read_csv(directory/'donor.csv').iloc[0]
    assert donor.donor_label=='CJ23.56.004' and donor.donor_sex=='Male'
    gene=pd.read_csv(directory/'gene.csv').set_index('gene_symbol')
    with h5py.File(directory/'raw.h5ad') as f:
        labels=f['obs/cell_label/values'].asstr()[:]; symbols=f['var/gene_symbol/values'].asstr()[:]
        valid=gene.loc[symbols,'is_transcript'].to_numpy(dtype=bool)
        rows=np.flatnonzero(pd.Index(labels).isin(c.index))
        assert len(rows)==len(c) and valid.sum()==300 and len(set(symbols[valid]))==300
        c=c.loc[labels[rows]]
        x=f['X']; p=x['indptr'][:]; counts=np.zeros((len(rows),len(symbols)),dtype=np.uint16)
        for chunk in np.unique(rows//4096):
            ii=np.flatnonzero(rows//4096==chunk); rr=rows[ii]; start=p[rr[0]]; end=p[rr[-1]+1]
            d=x['data'][start:end]; j=x['indices'][start:end]
            for k,r in zip(ii,rr):
                v=slice(p[r]-start,p[r+1]-start); counts[k,j[v]]=d[v]
        counts=counts[:,valid]; genes=symbols[valid].tolist()
    totals=counts.sum(1)
    assert np.array_equal(totals,c.total_counts_genes.to_numpy()) and np.all(totals>0)
    assert np.count_nonzero(counts[:,genes.index('DRD1')])==1823
    assert np.count_nonzero(counts[:,genes.index('DRD2')])==1881
    norm=np.log1p(counts.astype(np.float32)*10000/totals[:,None]).astype(np.float32)
    pcs=PCA(n_components=30,svd_solver='randomized',random_state=42).fit_transform(norm).astype('<f4')
    xy=UMAP(n_neighbors=30,min_dist=.3,random_state=42,n_jobs=1,n_epochs=200).fit_transform(pcs)
    assert np.isfinite(xy).all()
    cells=[]
    for i,(label,r) in enumerate(c.iterrows()):
        cells.append(dict(id=label,x=round(float(xy[i,0]),5),y=round(float(xy[i,1]),5),
          cluster=str(r.Group),celltype=str(r.Class),neuronal_celltype=str(r.Subclass),reference_cluster=str(r.Cluster),
          mapping_confidence=float(r.Cluster_bootstrapping_probability),hierarchy_consistent=bool(r.hierarchy_consistent),
          sample=donor.donor_label,sex='male',study='HMBA Xenium',region='VeP',section=str(r.slab_plane_label),
          spatial_x=round(float(r.x_slab_mm),5),spatial_y=round(float(r.y_slab_mm),5),
          n_unique_genes=int(r.n_unique_genes),n_nuclei_in_cell=int(r.n_nuclei_in_cell)))
    out.mkdir(parents=True,exist_ok=True); (out/'genes').mkdir(exist_ok=True)
    manifest=dict(dataset_id='hmba_marmoset_xenium',species='marmoset',study='HMBA Xenium',assay='Xenium',gene_panel=True,cell_unit='cells',
      encoding='u16-gzip',units='log1p(CP10K) · measured 300-gene panel; not comparable to whole-transcriptome normalization',
      embedding='VPViz UMAP · 30 PCs of 300 measured genes, seed 42; not a published embedding',cells=cells,genes=genes,totals=totals.tolist())
    write_json(out/'index.json',manifest)
    for j in range(len(genes)):
        idx=np.flatnonzero(counts[:,j]); raw=np.concatenate([idx,counts[idx,j]]).astype('<u2').tobytes()
        dest=out/'genes'/f'{j}.bin.gz'; dest.write_bytes(gzip.compress(raw,mtime=0))
        a,b=np.split(np.frombuffer(gzip.decompress(dest.read_bytes()),dtype='<u2'),2)
        assert np.array_equal(a,idx) and np.array_equal(b,counts[idx,j])
    qc=dict(genes_roundtrip_verified=300,candidate_cells=12581,qc_pass_cells=12248,excluded_cells=333,donors=1,sections=6,
      median_detected_genes=float(c.n_unique_genes.median()),counts_match_source=True)
    write_json(out/'qc.json',qc)
    write_json(out/'provenance.json',dict(dataset=DATASET,release=RELEASE,publication='https://doi.org/10.1016/j.cell.2026.10.007',
      license='CC BY-NC 4.0',license_url='https://creativecommons.org/licenses/by-nc/4.0/',source='Allen Institute / HMBA',source_files=hashes,
      selection='VeP anatomy AND qc_pass; control probes excluded',donor={'id':donor.donor_label,'age_years':5.7,'sex':'male'},
      normalization='Raw measured transcript counts; log1p(CP10K) within 300 measured genes.',
      classification='Source HMBA BG Group, Class, Subclass, Cluster and confidence retained.',coordinates='Slab-plane millimeters and separate section IDs; VPViz UMAP.',qc=qc))
    umap=out/'umap';umap.mkdir(exist_ok=True);raw=pcs.tobytes();(umap/'pca.f32.gz').write_bytes(gzip.compress(raw,mtime=0))
    sha=lambda x:hashlib.sha256(x).hexdigest()
    write_json(umap/'index.json',dict(schema=1,dataset_id=manifest['dataset_id'],n_cells=len(cells),n_components=30,dtype='float32-le',
      file='pca.f32.gz',sha256=sha(raw),cell_ids_sha256=sha(json.dumps([x['id'] for x in cells],separators=(',',':')).encode()),
      source_manifest_sha256=sha((out/'index.json').read_bytes()),feature_genes=300,normalization='log1p(CP10K), 300 measured genes'))
    discovery(out)
    print(f'Verified {len(cells)} cells, {len(genes)} genes, {qc["sections"]} sections.',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();build(a.source,a.out)
