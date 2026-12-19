"""Prepare exploratory Wang et al. 2026 pallidal candidate, not atlas-defined VP.
Selection uses the complete published spatial cluster 4 in the forebrain bundle.
Raw counts are never imputed, merged across gene IDs, or filtered by marker detection.
"""
import argparse,csv,gzip,hashlib,json
from pathlib import Path
from urllib.request import urlretrieve
import h5py
import numpy as np
from scipy.sparse import csr_matrix
from umap import UMAP
from prepare_discovery import build as discovery

DATASET='wang_axolotl'
NAME='GSM9477714_Adult_telencephalon_rep3_DP8400015234BL_A4-1_region_ann.h5ad'
URL='https://ftp.ncbi.nlm.nih.gov/geo/samples/GSM9477nnn/GSM9477714/suppl/'+NAME
SHA='906256ba6266f6b4484542f2a2d201f571a86a34a5cbfb2b1645b747b8d50269'
REGION='Lateral_medial_forebrain_bundle'
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def write(p,d): p.write_text(json.dumps(d,separators=(',',':'),allow_nan=False))
def build(source,out):
    source.mkdir(parents=True,exist_ok=True)
    path=source/NAME
    if not path.exists():urlretrieve(URL,path)
    if sha(path)!=SHA:raise ValueError('Unexpected GEO H5AD SHA256')
    with h5py.File(path,'r') as f:
        def strings(p):return f[p].asstr()[:]
        def labels(key):return strings('obs/__categories/'+key)[f['obs/'+key][:]]
        genes=strings('var/Gene');ids=strings('obs/CellID')
        assert len(set(genes))==18876 and len(set(ids))==7566
        region=labels('structure');spatial_cluster=labels('spatial_leiden_e30_s8')
        original=labels('seurat_clusters')
        xy=f['obsm/spatial'][:]
        keep=spatial_cluster=='4'
        assert keep.sum()==667 and np.all(region[keep]==REGION)
        p=f['layers/counts']
        raw=csr_matrix((p['data'][:],p['indices'][:],p['indptr'][:]),shape=(len(ids),len(genes)))[keep].tocsc()
        assert raw.data.size and np.all(np.isfinite(raw.data)&(raw.data>0)&(raw.data<=65535)&(raw.data==np.floor(raw.data)))
        assert raw.has_canonical_format
        totals=np.asarray(raw.sum(axis=1)).ravel().astype(np.int64)
        assert np.all(totals>0)
        pcs=f['obsm/X_pca'][:][keep].astype('<f4')
        assert pcs.shape==(667,30) and np.isfinite(pcs).all()
    mapping={r['native_gene_id']:r['display_symbol'] for r in csv.DictReader((Path(__file__).parent/'axolotl_gene_symbols.tsv').open(),delimiter='\t')}
    assert len(mapping)==8533 and set(mapping).issubset(genes)
    symbols=[mapping.get(g,g) for g in genes]
    assert len(set(s.upper() for s in symbols))==len(genes)
    # Make GAD1 the default if a previously selected gene is not measured.
    order=sorted(range(len(genes)),key=lambda j:(symbols[j]!='GAD1',symbols[j].startswith('AMEX'),symbols[j]))
    genes=genes[order];symbols=[symbols[j] for j in order];raw=raw[:,order].tocsc()
    embedding=UMAP(n_neighbors=30,min_dist=.3,random_state=42,n_jobs=1,n_epochs=200).fit_transform(pcs)
    assert np.isfinite(embedding).all()
    cells=[]
    for j,i in enumerate(np.flatnonzero(keep)):
        cells.append(dict(id=str(ids[i]),x=round(float(embedding[j,0]),5),y=round(float(embedding[j,1]),5),
            cluster='Seurat '+str(original[i]),celltype='Unclassified',study='Wang 2026',sample='Adult A',sex='male',
            region=REGION,spatial_cluster='4',section='Adult telencephalon rep3',spatial_x=float(xy[i,1]),spatial_y=float(xy[i,0])))
    out.mkdir(parents=True,exist_ok=True);(out/'genes').mkdir(exist_ok=True)
    manifest=dict(dataset_id=DATASET,species='axolotl',study='Wang 2026',assay='Stereo-seq',cell_unit='cells',
        encoding='u16-gzip',gene_panel=False,units='log1p(CP10K) · candidate pallidal region; symbols are not verified orthologs',
        embedding='VPViz UMAP · author 30 PCs, seed 42',cells=cells,genes=symbols,native_gene_ids=genes.tolist(),totals=totals.tolist(),
        spatial_context=[[float(y),float(x),bool(z)] for (x,y),z in zip(xy,keep)])
    write(out/'index.json',manifest)
    for j in range(len(genes)):
        start,end=raw.indptr[j:j+2]
        idx=raw.indices[start:end];counts=raw.data[start:end]
        v=np.concatenate([idx,counts]).astype('<u2')
        assert np.array_equal(v[:len(idx)],idx) and np.array_equal(v[len(idx):],counts)
        p=out/'genes'/f'{j}.bin.gz';p.write_bytes(gzip.compress(v.tobytes(),mtime=0))
        assert np.array_equal(np.frombuffer(gzip.decompress(p.read_bytes()),dtype='<u2'),v)
    discovery(out)
    q=dict(source_cells=len(ids),qc_pass_cells=len(cells),genes_roundtrip_verified=len(genes),mapped_symbols=len(mapping),
        donors=1,sections=1,spatial_cluster='4',region=REGION,counts_match_source=True,
        candidate_only=True,source_sha256=SHA)
    # Independent marker check against the original count matrix, with no use in selection.
    for symbol,expected in [('GAD1',513),('LHX6',307),('LHX8',366),('NKX2-1',77),('PPP1R1B',9)]:
        n=int(raw[:,symbols.index(symbol)].nnz);assert n==expected,(symbol,n,expected)
    q['marker_check_passed']=True;write(out/'qc.json',q)
    write(out/'provenance.json',dict(publication='https://doi.org/10.1038/s41597-026-06917-w',geo='GSE317755',
        sample='GSM9477714',source=URL,source_sha256=SHA,selection='All 667 cells in published spatial Leiden cluster 4; author region lateral/medial forebrain bundle. Candidate pallidal territory only, not validated VP; no marker-based inclusion.',
        gene_mapping='ARTISTA Wei et al. 2022 Adult.h5ad var/Gene and var/new_name, exact unique plain symbols and two explicitly reviewed aliases (LHX8, PPP1R1B); no gene aggregation; remaining genes retain AMEX IDs. Matching symbols do not establish orthology. GAD2 and the other putative GAD2 feature AMEX60DD021875 remain separate.',
        mapping_source='https://db.cngb.org/stomics/artista/download/',mapping_source_sha256='0e2651462472d809f943a303ad8e82d089247a05c25a7890e782fa0ae1c98cd5',
        normalization='Raw full feature counts, log1p(CP10K). Author spatial coordinates, displayed with axes swapped; native coordinate units. Author PCA subset used for UMAP.',qc=q))
    u=out/'umap';u.mkdir(exist_ok=True);rawpcs=pcs.tobytes();(u/'pca.f32.gz').write_bytes(gzip.compress(rawpcs,mtime=0))
    digest=lambda x:hashlib.sha256(x).hexdigest()
    write(u/'index.json',dict(schema=1,dataset_id=DATASET,n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',sha256=digest(rawpcs),
        cell_ids_sha256=digest(json.dumps([c['id'] for c in cells],separators=(',',':')).encode()),source_manifest_sha256=sha(out/'index.json'),
        feature_genes=len(genes),normalization='Author 30 PCs (full section), subset to cluster 4'))
    print(q,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();build(a.source,a.out)
