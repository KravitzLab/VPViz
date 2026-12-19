"""Build three exploratory pallidal candidate datasets directly from pinned public sources.
Usage: python tools/prepare_fish.py --source /tmp/fish --out site/fish-data --download
Source files are not redistributed; author-mapped genes never imply verified orthology.
"""
import argparse, gzip, hashlib, json, subprocess, sys, zipfile, urllib.request
from collections import Counter
from pathlib import Path
import numpy as np, pandas as pd
from scipy.io import mmread
from scipy.sparse import csc_matrix
from sklearn.decomposition import PCA
import umap

HERE=Path(__file__).resolve().parent/'fish_sources'
HASHES={x.split()[1]:x.split()[0] for x in (HERE/'SHA256SUMS').read_text().splitlines()}
SOURCES={'goldfish_scRNAseq_data.zip':'https://storage.googleapis.com/www_zeisellab/goldfish/data_txt_files/goldfish_scRNAseq_data.zip',
'ad_tele_liger_k75.rds':'https://downloads.kaessmannlab.org/lamprey/ad_tele_liger_k75.rds',
'tables.xlsx':'https://authors.library.caltech.edu/records/22qyc-gw073/files/41559_2023_2170_MOESM4_ESM.xlsx?download=1'}
for f in HASHES:
 if f.startswith('zebrafish/'): SOURCES[f]='https://ftp.ncbi.nlm.nih.gov/geo/samples/GSM6523nnn/'+Path(f).name[:10]+'/suppl/'+Path(f).name
def sha(data):return hashlib.sha256(data).hexdigest()
def filehash(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def dump(v):return json.dumps(v,separators=(',',':'),allow_nan=False).encode()
def fetch(root,files,download):
 for f in files:
  p=root/f
  if not p.exists() and download:
   p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_suffix(p.suffix+'.tmp')
   subprocess.run(['curl','--fail','--location','--retry','3','--max-time','600','--output',str(tmp),SOURCES[f]],check=True)
   tmp.rename(p)
  if filehash(p)!=HASHES[f]:raise ValueError('Source checksum mismatch: '+f)
def cell(id,cluster,study,library,region,author=None):
 return dict(id=str(id),cluster=str(cluster),celltype='GABAergic neurons',author_celltype=author,study=study,region=region,sample=None,sex=None,source_sample=str(library))
def unique_names(ids,symbols):
 counts=Counter(s.upper() for s in symbols)
 names=[sym if sym and counts[sym.upper()]==1 else ident for ident,sym in zip(ids,symbols)]
 # Avoid rare collisions between a source ID and a different display symbol.
 assert all(names)
 assert len(set(n.upper() for n in names))==len(names)
 return names
def pack(out,id,sp,study,raw,genes,cells,source_cells,provenance,expected_totals):
 raw=np.asarray(raw)
 assert raw.shape==(len(genes),len(cells)) and len(set(g.upper() for g in genes))==len(genes)
 assert len({c['id'] for c in cells})==len(cells) and raw.min()>=0 and raw.max()<=65535 and np.all(raw==raw.astype('<u2'))
 totals=raw.sum(0);assert np.array_equal(totals,expected_totals) and (totals>0).all()
 norm=np.log1p(raw*10000./totals)
 top=np.argsort(-norm.var(1),kind='stable')[:2000]
 pca=PCA(n_components=30,svd_solver='full').fit_transform(norm[top].T).astype('<f4')
 xy=umap.UMAP(n_neighbors=15,min_dist=.3,random_state=42,n_jobs=1).fit_transform(pca)
 for c,(x,y) in zip(cells,xy):c.update(x=float(x),y=float(y))
 d=dict(dataset_id=id,species=sp,study=study,assay='scRNA-seq',candidate_only=True,encoding='u16-packed-gzip',genes=genes,cells=cells,totals=totals.tolist(),units='log1p(CP10K) · raw UMI counts, Unverified VP',embedding='UMAP of 30 PCs, top 2,000 variable genes (candidate cells only)')
 out=out/id;out.mkdir(parents=True,exist_ok=True)
 (out/'index.json').write_bytes(dump(d));packed=gzip.compress(raw.astype('<u2').tobytes(),mtime=0);(out/'expression.bin.gz').write_bytes(packed)
 assert np.array_equal(np.frombuffer(gzip.decompress(packed),dtype='<u2').reshape(raw.shape),raw)
 q=dict(cells=len(cells),genes=len(genes),source_cells=source_cells,candidate_only=True,counts_match_source=True,expression_sha256=sha(packed),clusters=dict(Counter(c['cluster'] for c in cells)),source_preparations=sorted({c['source_sample'] for c in cells}),donors=None,markers={g:int((raw[genes.index(g)]>0).sum()) for g in ['GAD1','GAD2','SLC32A1','NKX2-1','LHX6','LHX8','GAD1/2','LHX6/8','NKX2-1/4a','gad1a','gad1b','gad2','slc32a1','nkx2.1','lhx6'] if g in genes})
 (out/'qc.json').write_bytes(dump(q));(out/'provenance.json').write_bytes(dump(provenance))
 disc=out/'discovery';disc.mkdir(exist_ok=True);clusters=[]
 for k,label in enumerate(sorted(q['clusters'])):
  mask=np.array([c['cluster']==label for c in cells]);file=f'{k}.json.gz';clusters.append(dict(label=label,n=int(mask.sum()),file=file))
  (disc/file).write_bytes(gzip.compress(dump(dict(detected=(raw[:,mask]>0).sum(1).tolist(),sum_log1p_cp10k=norm[:,mask].sum(1).tolist())),mtime=0))
 (disc/'index.json').write_bytes(dump(dict(version=1,species=sp,genes=genes,clusters=clusters)))
 emb=out/'umap';emb.mkdir(exist_ok=True);(emb/'pca.f32.gz').write_bytes(gzip.compress(pca.tobytes(),mtime=0))
 (emb/'index.json').write_bytes(dump(dict(schema=1,dataset_id=id,n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',sha256=sha(pca.tobytes()),cell_ids_sha256=sha(dump([c['id'] for c in cells])),source_manifest_sha256=sha((out/'index.json').read_bytes()),feature_genes=[genes[i] for i in top],normalization='log1p(CP10K) PCA')))
 print(id,q,flush=True)
def prov(paper,files,selection,limitations,**kw):
 return dict(paper=paper,sources={f:{'url':SOURCES[f],'sha256':HASHES[f]} for f in files},selection=selection,limitations=['Unverified VP; candidate population only.','Sample/library identifiers retained; independent donor identities not asserted. No sample-level comparisons.','Cross-species symbol matching is not verified orthology.']+limitations,normalization='log1p(count*10000/all measured feature counts per cell)',**kw)
def goldfish(root,out,download):
 files=['goldfish_scRNAseq_data.zip'];fetch(root,files,download)
 z=zipfile.ZipFile(root/files[0]);m=pd.read_csv(z.open('T_Metadata_6_3_2023.txt'),dtype=str);f=z.open('T_all_data_with_mouse_gene_name_18_12_2022.txt')
 hdr=f.readline().decode().strip().split(',')[1:];d=pd.DataFrame([x.split('_',4) for x in hdr],columns=['sample','region','cell_id','class','header_cluster'])
 assert len(d)==40161 and not m.duplicated(['sample','region','cell_id']).any()
 d=d.merge(m,on=['sample','region','cell_id'],how='left',validate='one_to_one',sort=False);assert d.c_new2.notna().all()
 expected=pd.read_csv(HERE/'goldfish_candidates.csv',dtype=str);keys=['sample','region','cell_id']
 ix=pd.MultiIndex.from_frame(d[keys]).get_indexer(pd.MultiIndex.from_frame(expected[keys]));assert min(ix)>=0 and len(ix)==367 and len(set(ix))==367
 totals=np.zeros(len(d),np.int64);marker={};rows=[];symbols=[]
 for line in f:
  name,nums=line.split(b',',1);name=name.decode().strip('"');a=np.fromstring(nums.decode(),sep=',',dtype=np.int32);assert len(a)==len(d) and a.min()>=0
  totals+=a;rows.append(a[ix]);symbols.append(name)
  if name.upper() in ['NKX2-1','LHX6','GAD1','GAD2','SLC32A1']:marker[name.upper()]=marker.get(name.upper(),0)+a
 assert len(rows)==21427
 keep=d.c_new2.str.startswith('GABA').to_numpy()&(marker['NKX2-1']>0)&(marker['LHX6']>0)&((marker['GAD1']+marker['GAD2']+marker['SLC32A1'])>0)
 assert set(np.flatnonzero(keep))==set(ix) and np.array_equal(totals[ix],expected.total.astype(int)) and np.array_equal(d.iloc[ix].c_new2,expected.cluster)
 ids=[f'GF_SOURCE_ROW_{i+1}' for i in range(len(rows))];genes=unique_names(ids,symbols)
 cells=[cell(r.sample+':'+r.region+':'+r.cell_id,r.c_new2,'Tibi 2023',r.sample,r.region,r.c_new2) for r in d.iloc[ix].itertuples()]
 p=prov('https://doi.org/10.1126/sciadv.adh7693',files,'Author GABA cluster AND detectable NKX2-1 and LHX6 AND at least one GAD1/GAD2/SLC32A1. Recomputed for every source cell; exact IDs and totals checked against earlier screen.', ['Marker selection biases composition and expression.','Author Visium sections show weak/non-specific VP panel concordance; no individual spatial assignment or confirmed VP.','Gene names are author mouse-symbol mappings. Duplicate display symbols use unique original row identifiers; do not infer paralog equivalence.'],gene_annotation=[dict(source_row=i+1,symbol=s,display=g) for i,(s,g) in enumerate(zip(symbols,genes)) if s!=g])
 pack(out,'tibi_goldfish','goldfish','Tibi 2023',np.stack(rows),genes,cells,len(d),p,totals[ix])
def zebrafish(root,out,download):
 files=[f for f in HASHES if f.startswith('zebrafish/')];fetch(root,files,download);raws=[];cells=[];totals=[];source_cells=0;reference=None
 for f in sorted(x for x in files if x.endswith('_matrix.mtx.gz')):
  prefix=f.removesuffix('_matrix.mtx.gz');g=pd.read_csv(root/(prefix+'_genes.tsv.gz'),sep='\t',header=None,dtype=str,keep_default_na=False);b=pd.read_csv(root/(prefix+'_barcodes.tsv.gz'),header=None,dtype=str)[0]
  X=mmread(str(root/f)).tocsr();assert X.shape==(len(g),len(b)) and b.is_unique
  if reference is None:reference=g.copy()
  else:assert reference.equals(g)
  sf=g[1].str.lower().to_numpy();t=np.asarray(X.sum(0)).ravel();n=np.asarray((X>0).sum(0)).ravel()
  def hits(names):return np.asarray(X[np.isin(sf,names)].sum(0)).ravel()>0
  keep=(t>=1000)&(n>=500)&hits(['nkx2.1'])&hits(['lhx6'])&hits(['gad1a','gad1b','gad2','slc32a1'])
  marker=hits(['sst1.1','sst1.2','npy','pvalb6','etv1','nxph1','chata','slc18a3a'])
  sample=Path(prefix).name;source_cells+=len(b)
  for i in np.flatnonzero(keep):cells.append(cell(sample+':'+b[i],'MGE dual / comparator marker-positive' if marker[i] else 'MGE dual / unresolved','Pandey 2023',sample,'Adult telencephalon'))
  raws.append(X[:,keep].toarray());totals.extend(t[keep])
 assert source_cells==27383 and len(cells)==194,(source_cells,len(cells),Counter(c['cluster'] for c in cells))
 genes=unique_names(reference[0].tolist(),reference[1].tolist())
 p=prov('https://doi.org/10.1101/gr.277278.122',files,'Adult libraries only; >=1000 UMI, >=500 detected genes, nkx2.1 and lhx6 detected, and at least one gad1a/gad1b/gad2/slc32a1 detected. Subdivide by detection of sst1.1/sst1.2/npy/pvalb6/etv1/nxph1/chata/slc18a3a (not author cell labels).',['Marker selection biases composition. Prior depth matching found no consistent mammalian VP panel enrichment; septal-like identity plausible.','Native symbols retained; no forced mammalian paralog aggregation. No spatial assignment of the individual cells.'],geo='https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE212314')
 pack(out,'pandey_zebrafish','zebrafish','Pandey 2023',np.concatenate(raws,axis=1),genes,cells,source_cells,p,np.array(totals))
def lamprey(root,out,download):
 files=['ad_tele_liger_k75.rds','tables.xlsx'];fetch(root,files,download)
 import pickle
 raw=root/'lamprey_raw';raw.mkdir(exist_ok=True)
 # Always extract pinned source rather than trust a stale intermediate.
 if not (raw/'ad_RNA.pkl').exists():subprocess.run([sys.executable,str(HERE/'extract_rds.py'),str(root/'ad_tele_liger_k75.rds'),'ad'],cwd=root,check=True)
 with open(raw/'ad_RNA.pkl','rb') as f:a=pickle.load(f)
 ids,barcodes=map(np.asarray,a['Dimnames']);X=csc_matrix((a['x'],a['i'],a['p']),shape=tuple(a['Dim']));m=pd.read_csv(raw/'ad_metadata.csv',index_col=0).loc[barcodes]
 totals=np.asarray(X.sum(0)).ravel();assert np.array_equal(totals,m.nCount_RNA) and X.shape==(16411,13505)
 keep=(m.cell_types_def=='TeInh5').to_numpy();assert int(keep.sum())==217
 lookup=pd.read_excel(root/'tables.xlsx',sheet_name='Sup. Tab. 8',header=None,names=['gene_id','author_symbol']).drop_duplicates().dropna();lookup=lookup[lookup.gene_id.isin(ids)]
 counts=lookup.groupby('gene_id').author_symbol.nunique();lookup=lookup[lookup.gene_id.isin(counts[counts==1].index)].drop_duplicates('gene_id').set_index('gene_id').author_symbol
 symbols=[str(lookup.get(g,'')) for g in ids];genes=unique_names(list(ids),symbols)
 cells=[cell(i,'TeInh5 / '+str(int(r.merged_clusters)),'Lamanna 2023',r['orig.ident'],'Adult telencephalon','TeInh5') for i,r in m.iloc[np.flatnonzero(keep)].iterrows()]
 p=prov('https://doi.org/10.1038/s41559-023-02170-1',files,'All adult author-annotated TeInh5 cells; preserve original merged clusters. No marker-based filtering.',['Authors associate TeInh5 with a putative pallidum and subpallial amygdala, not specifically VP.','Author gene family symbols (e.g. LHX6/8) retained as families, not collapsed into mammalian genes. Unmapped and ambiguous symbols retain native identifiers.','Two adult libraries; larval data not pooled.'],gene_annotation=[dict(id=str(g),symbol=s,display=n) for g,s,n in zip(ids,symbols,genes) if s])
 pack(out,'lamanna_lamprey','lamprey','Lamanna 2023',X[:,keep].toarray(),genes,cells,X.shape[1],p,totals[keep])
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--download',action='store_true');p.add_argument('--species',choices=['goldfish','zebrafish','lamprey','all'],default='all');a=p.parse_args();root=a.source.resolve()
 for fn in [goldfish,zebrafish,lamprey]:
  if a.species in ['all',fn.__name__]:fn(root,a.out.resolve(),a.download)
