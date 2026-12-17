"""Build an anatomically defined mouse MERFISH subset; strict Kim VP label 835.
Raw public source files stay outside Git. No imputation or expression-defined ROI.
"""
import argparse, gzip, hashlib, json, shutil, struct, urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import h5py
import numpy as np
import pandas as pd

BASE='https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/'
RELEASE='20250531'
MANIFEST_SHA='12a58f42c06aff0a0cb8bdd7069b73273f64dbd144557d46a7a3242887f14478'
DATASET='MERFISH-C57BL6J-638850'
KIM='https://ndownloader.figshare.com/files/'
KIM_FILES={
 'UnifiedAtlas_Label_ontology_v2.csv':('46096116','8fc0dc6f6de293448f21d8691ddd8568',100910),
 'UnifiedAtlas_Label_v2_20um-isotropic.nii':('46096131','879bf3bc389c9392fddbefd3a9f8f1c7',300960352),
}
def sha(path,kind='sha256'):
    with path.open('rb') as f:return hashlib.file_digest(f,kind).hexdigest()
def write(path,value):
    path.write_text(json.dumps(value,separators=(',',':'),allow_nan=False),encoding='utf-8')
def download(path,url,expected,size=None,kind='md5'):
    if not path.exists():
        tmp=path.with_suffix(path.suffix+'.part')
        with urllib.request.urlopen(url,timeout=180) as r,tmp.open('wb') as w:shutil.copyfileobj(r,w,8*1024*1024)
        assert size is None or tmp.stat().st_size==size
        assert sha(tmp,kind)==expected, path
        tmp.replace(path)
    assert (size is None or path.stat().st_size==size) and sha(path,kind)==expected,path
    return {'url':url,kind:expected}
def entries(root):
    root.mkdir(parents=True,exist_ok=True);path=root/'manifest.json'
    download(path,BASE+'releases/'+RELEASE+'/manifest.json',MANIFEST_SHA,kind='sha256')
    m=json.loads(path.read_text())['file_listing']
    files={
     'annotations.csv':m[DATASET+'-CCF']['metadata']['cell_metadata_with_parcellation_annotation']['files']['csv'],
     'genes.csv':m[DATASET]['metadata']['gene']['files']['csv'],
     'allen25.nii.gz':m['Allen-CCF-2020']['image_volumes']['annotation_25']['files']['nii.gz'],
    }
    provenance={}
    for n,f in files.items():provenance[n]=download(root/n,f['url'],f['file_hash'],f['size'])
    for n,(id,md5,size) in KIM_FILES.items():provenance[n]=download(root/n,KIM+id,md5,size)
    return m,provenance
def labels_at(xyz,volume,spacing,kim=False):
    finite=np.isfinite(xyz).all(1);q=np.full(xyz.shape,-1,dtype=int)
    q[finite]=np.rint(xyz[finite][:,[2,1,0]]/spacing if kim else xyz[finite]/spacing).astype(int)
    if kim:q[:,2]=volume.shape[2]-1-q[:,2]
    ok=finite&((q>=0)&(q<volume.shape)).all(1);v=np.full(len(q),-1,dtype=int)
    v[ok]=volume[tuple(q[ok].T)];return v
def anatomy(root):
    # Kim source NIfTI has no meaningful affine. BrainGlobe's pinned packaging
    # documents native orientation RSP; Allen CCF is ASR. Voxel origins therefore
    # require reordering (ML,DV,AP) and reversing AP with round-to-nearest indices.
    p=root/'UnifiedAtlas_Label_v2_20um-isotropic.nii'
    with p.open('rb') as f:h=f.read(352)
    assert struct.unpack_from('<8h',h,40)[:4]==(3,570,400,660) and struct.unpack_from('<h',h,70)[0]==512
    kim=np.memmap(p,dtype='<u2',mode='r',offset=352,shape=(570,400,660),order='F')
    o=pd.read_csv(root/'UnifiedAtlas_Label_ontology_v2.csv').dropna(subset=['id'])
    assert o.loc[o.id==835,'name'].iloc[0]=='Ventral pallidum'
    assert set(o.loc[o.structure_id_path==835,'id'])=={298,2028} # magnocellular and basal nucleus, excluded
    with gzip.open(root/'allen25.nii.gz') as f:
        f.read(352);allen=np.frombuffer(f.read(),dtype='<u2').reshape((528,320,456),order='F')
    cols=['cell_label','brain_section_label','class','subclass','supertype','cluster','donor_label','donor_sex','parcellation_structure','parcellation_substructure','parcellation_index','x_reconstructed','y_reconstructed','z_reconstructed','x_ccf','y_ccf','z_ccf','average_correlation_score']
    # Validate coordinate units/axis order against native Allen annotation before mapping Kim.
    frames=[];n=0;matches=0;valid=0
    for c in pd.read_csv(root/'annotations.csv',usecols=cols,chunksize=100000,dtype={'cell_label':str},low_memory=False):
        xyz=c[['x_ccf','y_ccf','z_ccf']].to_numpy();a=labels_at(xyz,allen,.025)
        k=labels_at(xyz,kim,.02,True)
        good=(a>=0)&c.parcellation_index.notna().to_numpy()
        valid+=int(good.sum());matches+=int((a[good]==c.parcellation_index.to_numpy()[good]).sum())
        c['kim_id']=k;c['kim_vp']=k==835;c['allen_si_ma']=c.parcellation_structure.isin(['SI','MA'])
        frames.append(c[c.kim_vp|c.allen_si_ma]);n+=len(c)
    assert matches/valid>.9,(matches,valid)
    d=pd.concat(frames,ignore_index=True);assert d.cell_label.is_unique
    qc={'source_annotated_cells':n,'allen_coordinate_match_25um':matches/valid,'kim_vp':int(d.kim_vp.sum()),'allen_si_ma':int(d.allen_si_ma.sum()),'intersection':int((d.kim_vp&d.allen_si_ma).sum()),'kim_only':int((d.kim_vp&~d.allen_si_ma).sum()),'allen_only':int((~d.kim_vp&d.allen_si_ma).sum())}
    assert [qc[k] for k in ['source_annotated_cells','kim_vp','allen_si_ma','intersection','kim_only','allen_only']]==[3739961,16462,26227,12968,3494,13259],qc
    print('Anatomy:',qc,flush=True);return d,qc
def section_counts(path,section,d,genes):
    with h5py.File(path) as f:
        ids=f['obs/cell_label'].asstr()[:];features=f['var/gene_identifier'].asstr()[:]
        assert len(features)==550 and len(set(features))==550
        lookup={v:i for i,v in enumerate(features)};col=[lookup[g] for g in genes]
        selected=np.flatnonzero(pd.Index(ids).isin(d.cell_label))
        assert len(set(ids[selected]))==len(selected) and len(selected)<=len(d)
        x=f['X'];assert x.attrs['encoding-type']=='csr_matrix'
        ptr=x['indptr'][:];assert len(ptr)==len(ids)+1
        counts=np.zeros((len(selected),len(features)),dtype=np.uint16)
        # Batch nearby rows to avoid repeated HDF5 chunk reads.
        for chunk in np.unique(selected//4096):
            ii=np.flatnonzero(selected//4096==chunk);rr=selected[ii];start=ptr[rr[0]];end=ptr[rr[-1]+1]
            v=x['data'][start:end];j=x['indices'][start:end]
            assert np.all(np.isfinite(v)&(v>=0)&(v<=65535)&(v==np.floor(v)))
            for k,r in zip(ii,rr):
                sl=slice(ptr[r]-start,ptr[r+1]-start);assert len(set(j[sl]))==len(j[sl])
                counts[k,j[sl]]=v[sl]
        return d.set_index('cell_label').loc[ids[selected]].reset_index(),counts[:,col]
def build(source,out,section_root):
    from sklearn.decomposition import PCA
    from umap import UMAP
    from prepare_discovery import build as discovery
    m,prov=entries(source);d,qc=anatomy(source)
    genes=pd.read_csv(source/'genes.csv');genes=genes[genes.gene_identifier.str.startswith('ENSMUSG')]
    assert len(genes)==500 and genes.gene_symbol.is_unique
    gene_ids=genes.gene_identifier.tolist();symbols=genes.gene_symbol.tolist()
    select=d[d.kim_vp];sections=sorted(select.brain_section_label.unique());assert len(sections)==12
    section_root.mkdir(parents=True,exist_ok=True)
    def one(s):
        f=m[DATASET+'-sections']['expression_matrices'][s]['raw']['files']['h5ad']
        path=section_root/(s+'.h5ad');meta=download(path,f['url'],f['file_hash'],f['size'])
        c,v=section_counts(path,s,select[select.brain_section_label==s],gene_ids)
        print(s,len(c),'cells',flush=True);return c,v,(s,meta)
    with ThreadPoolExecutor(max_workers=2) as ex:parts=list(ex.map(one,sections))
    c=pd.concat([v[0] for v in parts],ignore_index=True);counts=np.concatenate([v[1] for v in parts])
    prov.update(dict(v[2] for v in parts));qc['absent_raw_matrix_cells']=len(select)-len(c);assert qc['absent_raw_matrix_cells']==22;totals=counts.sum(1);keep=totals>0
    qc['zero_transcript_cells_excluded']=int((~keep).sum())
    c=c[keep].reset_index(drop=True);counts=counts[keep];totals=totals[keep]
    assert c.cell_label.is_unique and len(c)<65536 and c.donor_label.nunique()==1 and c.donor_sex.unique().tolist()==['M']
    norm=np.log1p(counts.astype(np.float32)*10000/totals[:,None]).astype(np.float32)
    pcs=PCA(n_components=30,svd_solver='randomized',random_state=42).fit_transform(norm).astype('<f4')
    xy=UMAP(n_neighbors=30,min_dist=.3,random_state=42,n_jobs=1,n_epochs=200).fit_transform(pcs)
    assert np.isfinite(xy).all()
    cells=[]
    for i,r in enumerate(c.to_dict('records')):
        cells.append(dict(id=r['cell_label'],x=round(float(xy[i,0]),5),y=round(float(xy[i,1]),5),cluster=str(r['supertype']),
         celltype=str(r['class']),neuronal_celltype=str(r['subclass']),reference_cluster=str(r['cluster']),mapping_confidence=float(r['average_correlation_score']),
         sample=r['donor_label'],sex='male',study='Allen MERFISH',region='Kim VP',allen_region=r['parcellation_structure'],kim_id=835,
         section=r['brain_section_label'],spatial_x=round(r['x_reconstructed'],5),spatial_y=round(r['y_reconstructed'],5),
         ccf_x=round(r['x_ccf'],5),ccf_y=round(r['y_ccf'],5),ccf_z=round(r['z_ccf'],5)))
    out.mkdir(parents=True,exist_ok=True);(out/'genes').mkdir(exist_ok=True)
    manifest=dict(dataset_id='allen_mouse_merfish',species='mouse',study='Allen MERFISH',assay='MERFISH',gene_panel=True,cell_unit='cells',encoding='u16-gzip',
      units='log1p(CP10K) · 500 measured genes; not comparable to whole-transcriptome normalization',embedding='VPViz UMAP · 30 PCs of measured genes, seed 42',
      cells=cells,genes=symbols,totals=totals.tolist())
    write(out/'index.json',manifest)
    for j in range(len(symbols)):
        idx=np.flatnonzero(counts[:,j]);v=np.concatenate([idx,counts[idx,j]]).astype('<u2')
        path=out/'genes'/f'{j}.bin.gz';path.write_bytes(gzip.compress(v.tobytes(),mtime=0))
        assert np.array_equal(np.frombuffer(gzip.decompress(path.read_bytes()),dtype='<u2'),v)
    qc.update(genes_roundtrip_verified=500,qc_pass_cells=len(c),donors=1,sections=len(sections),counts_match_source=True)
    write(out/'qc.json',qc)
    # The overlay has no expression data: these are the anatomy-only ROI candidates.
    overlay=[]
    for r in d.to_dict('records'):
        overlay.append([r['brain_section_label'],round(r['x_reconstructed'],5),round(r['y_reconstructed'],5),bool(r['kim_vp']),r['parcellation_structure']])
    write(out/'anatomy.json',{'columns':['section','x_mm','y_mm','kim_vp','allen_region'],'points':overlay,'qc':qc})
    write(out/'provenance.json',dict(dataset=DATASET,release=RELEASE,publication='https://doi.org/10.1038/s41586-023-06812-z',
     license='CC BY-NC 4.0',kim_license='CC BY 4.0',kim_atlas='https://doi.org/10.6084/m9.figshare.25750983',kim_publication='https://doi.org/10.1038/s41467-019-13057-w',source_files=prov,
     selection='Kim atlas v2 exact label 835; excludes descendant magnocellular and basal nucleus labels. Allen SI/MA preserved for comparison. No gene-based selection.',
     coordinates='Allen CCF ASR mm -> Kim RSP 20um round to nearest: [z/.02,y/.02,659-x/.02]; reconstructed XY displayed per physical section.',
     kim_orientation_source='https://github.com/brainglobe/brainglobe-atlasapi/blob/ad2f8bdca869876aaae459a06b5ac95caf60762b/atlas_scripts/kim_mouse_isotropic.py',
     donor={'id':'C57BL6J-638850','sex':'male'},normalization='Raw count totals across 500 measured genes; 50 blanks excluded.',qc=qc))
    umap=out/'umap';umap.mkdir(exist_ok=True);raw=pcs.tobytes();(umap/'pca.f32.gz').write_bytes(gzip.compress(raw,mtime=0))
    hash_bytes=lambda x:hashlib.sha256(x).hexdigest()
    write(umap/'index.json',dict(schema=1,dataset_id=manifest['dataset_id'],n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',
     sha256=hash_bytes(raw),cell_ids_sha256=hash_bytes(json.dumps([x['id'] for x in cells],separators=(',',':')).encode()),source_manifest_sha256=sha(out/'index.json'),feature_genes=500,normalization='log1p(CP10K), 500 measured genes'))
    discovery(out);print('Build complete:',qc,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--sections',type=Path)
    a=p.parse_args();build(a.source,a.out,a.sections or a.source/'sections')
