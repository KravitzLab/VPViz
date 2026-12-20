"""Prepare anatomically annotated Allen HMBA macaque MERSCOPE VP (20261101)."""
import argparse, gzip, hashlib, json, shutil, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import h5py, numpy as np, pandas as pd

RELEASE='20261101'
DATASET='HMBA-BG-MERSCOPE-Macaque'
ID='hmba_macaque_merscope'
BASE='https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/'
FILES={
 'cell_anatomical_annotations.csv':('metadata','cell_anatomical_annotations.csv','b39a006e38e28243ac911e49faa7acbe'),
 'cell_metadata.csv':('metadata','cell_metadata.csv','44fc4a84d2fe6961d337b8f2d40e6fd1'),
 'mmc_results.csv':('metadata','mmc_results.csv','3f69e17c8e1a85c91d46098bddeb6425'),
 'slab_plane_coordinates.csv':('metadata','slab_plane_coordinates.csv','2e8d330bf2c61701d9dca9bea9424e89'),
 'gene.csv':('metadata','gene.csv','c287464ddabdcb3c0d250333b7ae2273'),
 'donor.csv':('metadata','donor.csv','843c8d83b1bba929f80037d77289e8f7'),
 'raw.h5ad':('expression_matrices','MERSCOPE-QM23.50.001-BG-raw.h5ad','d703b08d8f03f3faf351d2019253b57d'),
}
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
   with urllib.request.urlopen(url,timeout=120) as r,tmp.open('wb') as f:shutil.copyfileobj(r,f,1024*1024)
   with tmp.open('rb') as f: assert hashlib.file_digest(f,'md5').hexdigest()==expected,name
   tmp.replace(path)
  with path.open('rb') as f: assert hashlib.file_digest(f,'md5').hexdigest()==expected,name
  print('Verified',name,flush=True)
  return name,{'url':url,'md5':expected}
 with ThreadPoolExecutor(max_workers=4) as ex:return dict(ex.map(fetch,FILES.items()))
def extract(directory):
 ids=[]
 for a in pd.read_csv(directory/'cell_anatomical_annotations.csv',usecols=['cell_label','VeP','parcellation_term_symbol'],chunksize=200000):
  assert (a.VeP==a.parcellation_term_symbol.eq('VeP')).all()
  ids.extend(a.loc[a.VeP,'cell_label'])
 assert len(ids)==11183 and len(set(ids))==len(ids)
 ids=set(ids)
 def subset(name,cols):
  d=pd.concat([c[c.cell_label.isin(ids)] for c in pd.read_csv(directory/name,usecols=['cell_label',*cols],chunksize=200000,dtype={k:'string' for k in ['qc_pass','hierarchy_consistent'] if k in cols})])
  assert d.cell_label.is_unique
  return d.set_index('cell_label')
 c=subset('cell_metadata.csv',['qc_pass','total_counts_genes','n_unique_genes'])
 assert len(c)==len(ids)
 assert set(c.qc_pass.dropna().str.lower().unique())<= {"true","false"}
 c=c[c.qc_pass.str.lower().eq("true").fillna(False)]
 qc_n=len(c)
 m=subset('mmc_results.csv',['Class','Subclass','Group','Cluster','Cluster_bootstrapping_probability','hierarchy_consistent'])
 s=subset('slab_plane_coordinates.csv',['x_slab_mm','y_slab_mm','slab_plane_label'])
 c=c.join(m).join(s)
 assert c[['x_slab_mm','y_slab_mm','slab_plane_label']].notna().all().all()
 donor=pd.read_csv(directory/'donor.csv')
 assert len(donor)==1 and donor.iloc[0].donor_label=='QM23.50.001'
 donor=donor.iloc[0]
 gene=pd.read_csv(directory/'gene.csv').set_index('gene_identifier')
 assert gene.index.is_unique
 print('anatomy',len(ids),'source QC',qc_n,'sections',c.slab_plane_label.value_counts().to_dict(),'untyped',int(c.Group.isna().sum()),flush=True)
 with h5py.File(directory/'raw.h5ad') as f:
  def values(path):
   obj=f[path]
   if isinstance(obj,h5py.Dataset):return obj.asstr()[:]
   if 'values' in obj:return obj['values'].asstr()[:]
   return obj['categories'].asstr()[:][obj['codes'][:]]
  labels=values('obs/cell_label');identifiers=values('var/gene_identifier')
  assert len(set(identifiers))==len(identifiers)
  source_genes=gene.loc[identifiers]
  valid=source_genes.is_transcript.to_numpy(dtype=bool)
  symbols=source_genes.gene_symbol.to_numpy()
  assert np.array_equal(values('var/gene_symbol')[valid],symbols[valid])
  rows=np.flatnonzero(pd.Index(labels).isin(c.index))
  assert len(rows)==len(c) and valid.sum()==300 and len(set(symbols[valid]))==300
  c=c.loc[labels[rows]]
  x=f['X'];p=x['indptr'][:]
  assert len(p)==len(labels)+1
  counts=np.zeros((len(rows),len(symbols)),dtype=np.uint32)
  for chunk in np.unique(rows//4096):
   ii=np.flatnonzero(rows//4096==chunk);rr=rows[ii];start=p[rr[0]];end=p[rr[-1]+1]
   d=x['data'][start:end];j=x['indices'][start:end]
   assert np.all(np.isfinite(d)&(d>=0)&(d==np.floor(d))&(d<=np.iinfo(np.uint32).max))
   for k,r in zip(ii,rr):
    v=slice(p[r]-start,p[r+1]-start)
    assert len(np.unique(j[v]))==len(j[v])
    counts[k,j[v]]=d[v]
  counts=counts[:,valid];genes=symbols[valid].tolist()
 totals=counts.sum(1)
 assert np.array_equal(totals,c.total_counts_genes.to_numpy())
 retain=totals>0;zero=int((~retain).sum());c=c.iloc[np.flatnonzero(retain)];counts=counts[retain];totals=totals[retain]
 assert qc_n==11032 and len(c)==11032 and c.slab_plane_label.nunique()==2
 qc=dict(candidate_cells=len(ids),source_qc_pass_cells=qc_n,qc_pass_cells=len(c),zero_transcript_cells_excluded=zero,excluded_cells=len(ids)-len(c),donors=1,sections=int(c.slab_plane_label.nunique()),section_counts={str(k):int(v) for k,v in c.slab_plane_label.value_counts().items()},genes_roundtrip_verified=len(genes),counts_match_source=True,median_detected_genes=float(c.n_unique_genes.median()),untyped_cells=int(c.Group.isna().sum()),marker_detected={g:int(np.count_nonzero(counts[:,genes.index(g)])) for g in ['GAD1','GAD2','SLC17A6','DRD1','DRD2','CHAT','LHX6'] if g in genes})
 assert all(g in genes for g in ['DRD1','DRD2','GAD2','SLC17A6','CHAT','LHX6'])
 assert all(g not in genes for g in ['INSR','GAD1'])
 assert qc['marker_detected']=={'GAD2':2965,'SLC17A6':1373,'DRD1':1340,'DRD2':2562,'CHAT':1994,'LHX6':1823}
 print(json.dumps(qc),flush=True)
 return c,counts,totals,genes,donor,qc
def build(directory,out,screen=False):
 hashes=sources(directory)
 c,counts,totals,genes,donor,qc=extract(directory)
 if screen:return
 from sklearn.decomposition import PCA
 from umap import UMAP
 from prepare_discovery import build as discovery
 norm=np.log1p(counts.astype(np.float32)*10000/totals[:,None]).astype(np.float32)
 pcs=PCA(n_components=30,svd_solver='randomized',random_state=42).fit_transform(norm).astype('<f4')
 xy=UMAP(n_neighbors=30,min_dist=.3,random_state=42,n_jobs=1,n_epochs=200).fit_transform(pcs)
 assert np.isfinite(xy).all()
 def label(value):return str(value) if pd.notna(value) else 'Unresolved'
 cells=[]
 for i,(cell,r) in enumerate(c.iterrows()):
  cells.append(dict(id=cell,x=round(float(xy[i,0]),5),y=round(float(xy[i,1]),5),
    cluster=label(r.Group),celltype=label(r.Class),neuronal_celltype=label(r.Subclass),reference_cluster=label(r.Cluster),
    mapping_confidence=float(r.Cluster_bootstrapping_probability) if pd.notna(r.Cluster_bootstrapping_probability) else None,
    hierarchy_consistent=str(r.hierarchy_consistent).lower()=='true' if pd.notna(r.hierarchy_consistent) else None,
    sample=donor.donor_label,sex=str(donor.donor_sex).lower(),study='HMBA MERSCOPE',region='VeP',section=str(r.slab_plane_label),
    spatial_x=round(float(r.x_slab_mm),5),spatial_y=round(float(r.y_slab_mm),5),n_unique_genes=int(r.n_unique_genes)))
 out.mkdir(parents=True,exist_ok=True);(out/'genes').mkdir(exist_ok=True)
 # Verify the full selected dataset fits the existing uint16 encoding; never truncate it.
 assert len(cells)<=65536 and counts.max()<=65535, 'Source exceeds uint16 encoding; do not truncate'
 dtype='<u2';encoding='u16-gzip'
 manifest=dict(dataset_id=ID,species='macaque',study='HMBA MERSCOPE',assay='MERSCOPE',gene_panel=True,cell_unit='cells',encoding=encoding,units='log1p(CP10K) · measured 300-gene panel; not comparable to whole-transcriptome normalization',embedding='VPViz UMAP · 30 PCs of 300 measured genes, seed 42; not a published embedding',cells=cells,genes=genes,totals=totals.tolist())
 write_json(out/'index.json',manifest)
 for j in range(len(genes)):
  idx=np.flatnonzero(counts[:,j]);raw=np.concatenate([idx,counts[idx,j]]).astype(dtype).tobytes()
  dest=out/'genes'/f'{j}.bin.gz';dest.write_bytes(gzip.compress(raw,mtime=0))
  a,b=np.split(np.frombuffer(gzip.decompress(dest.read_bytes()),dtype=dtype),2)
  assert np.array_equal(a,idx) and np.array_equal(b,counts[idx,j])
 write_json(out/'qc.json',qc)
 write_json(out/'provenance.json',dict(dataset=DATASET,release=RELEASE,source='Allen Institute / HMBA',source_documentation='https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-Spatial-BG.html',license='CC BY-NC 4.0',license_url='https://creativecommons.org/licenses/by-nc/4.0/',source_files=hashes,selection='VeP flag AND parcellation_term_symbol VeP AND source qc_pass AND nonzero measured transcript counts; control probes excluded',anatomy='Source manually drawn anatomical polygons; not registered to HOMBA and not independently histologically validated.',donor={'id':donor.donor_label,'age_years':float(donor.donor_age_value),'sex':str(donor.donor_sex).lower()},normalization='Raw measured transcript counts, log1p(CP10K) within the measured panel.',classification='Original HMBA Group, Class, Subclass, Cluster and confidence; unassigned profiles retained as unresolved.',coordinates='Slab-plane millimeters and separate section IDs; VPViz UMAP.',qc=qc))
 umap=out/'umap';umap.mkdir(exist_ok=True);raw=pcs.tobytes();(umap/'pca.f32.gz').write_bytes(gzip.compress(raw,mtime=0))
 sha=lambda x:hashlib.sha256(x).hexdigest()
 write_json(umap/'index.json',dict(schema=1,dataset_id=ID,n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',sha256=sha(raw),cell_ids_sha256=sha(json.dumps([x['id'] for x in cells],separators=(',',':')).encode()),source_manifest_sha256=sha((out/'index.json').read_bytes()),feature_genes=300,normalization='log1p(CP10K), 300 measured genes'))
 discovery(out)
 print('Verified dataset',len(cells),len(genes),encoding,flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--screen',action='store_true')
 a=p.parse_args();build(a.source,a.out,a.screen)
