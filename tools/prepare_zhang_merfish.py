"""Extract Zhang et al. MERFISH VP cells using the same strict Kim atlas mask.
Run from tools with dependencies h5py, numpy, pandas, sklearn, umap-learn.
No raw files, imputed genes or expression-defined selection are published.
"""
import argparse, gzip, json, struct, hashlib
from pathlib import Path
import h5py
import numpy as np
import pandas as pd
from prepare_mouse_merfish import BASE, RELEASE, MANIFEST_SHA, KIM, KIM_FILES, download, labels_at, sha, write
from prepare_discovery import build as discovery

DATASET='zhang_mouse_merfish'
EXPECTED=[8904,3403,5308,0]
EXPECTED_SI_MA=[14680,5685,8670,0]
EXPECTED_BOTH=[6755,2609,4125,0]

def build(source,out):
    source.mkdir(parents=True,exist_ok=True)
    prov={}
    manifest=source/'manifest.json'
    if not manifest.exists():
        download(manifest,BASE+'releases/'+RELEASE+'/manifest.json',MANIFEST_SHA,kind='sha256')
    assert sha(manifest)==MANIFEST_SHA
    m=json.loads(manifest.read_text())['file_listing']
    def fetch(n,f):
        path=source/n
        prov[n]=download(path,f['url'],f['file_hash'],f['size'])
        return path
    for local,name in [('kim.nii','UnifiedAtlas_Label_v2_20um-isotropic.nii'),('kim-ontology.csv','UnifiedAtlas_Label_ontology_v2.csv')]:
        id,md5,size=KIM_FILES[name]
        prov[local]=download(source/local,KIM+id,md5,size)
    with (source/'kim.nii').open('rb') as f:h=f.read(352)
    assert struct.unpack_from('<8h',h,40)[:4]==(3,570,400,660) and struct.unpack_from('<h',h,70)[0]==512
    kim=np.memmap(source/'kim.nii',dtype='<u2',mode='r',offset=352,shape=(570,400,660),order='F')
    o=pd.read_csv(source/'kim-ontology.csv').dropna(subset=['id'])
    assert o.loc[o.id==835,'name'].iloc[0]=='Ventral pallidum'
    assert set(o.loc[o.structure_id_path==835,'id'])=={298,2028}
    a=fetch('allen25.nii.gz',m['Allen-CCF-2020']['image_volumes']['annotation_25']['files']['nii.gz'])
    with gzip.open(a) as f:f.read(352);allen=np.frombuffer(f.read(),dtype='<u2').reshape((528,320,456),order='F')
    mem=pd.read_csv(fetch('membership.csv',m['Allen-CCF-2020']['metadata']['parcellation_to_parcellation_term_membership']['files']['csv']))
    structure=mem[mem.parcellation_term_set_name=='structure'].set_index('parcellation_index').parcellation_term_acronym
    assert structure.index.is_unique
    si_ma=set(structure[structure.isin(['SI','MA'])].index);assert si_ma=={288,332}
    genes=pd.read_csv(fetch('genes.csv',m['Zhuang-ABCA-1']['metadata']['gene']['files']['csv']))
    assert len(genes)==1122 and genes.gene_symbol.is_unique and genes.gene_identifier.is_unique and genes.gene_identifier.str.startswith('ENSMUSG').all()
    symbols=genes.gene_symbol.tolist();gene_ids=genes.gene_identifier.tolist()
    taxonomy=pd.read_csv(fetch('taxonomy.csv',m['WMB-taxonomy']['metadata']['cluster_to_cluster_annotation_membership_pivoted']['files']['csv'])).set_index('cluster_alias')
    assert taxonomy.index.is_unique
    frames=[];counts=[];overlay=[];donor_qc=[]
    for i in range(1,5):
        name=f'Zhuang-ABCA-{i}';plane='coronal' if i<=2 else 'sagittal'
        # All four CCF files are checked, even though the fourth contains no VP cells.
        path=fetch(f'coords{i}.csv',m[name+'-CCF']['metadata']['ccf_coordinates']['files']['csv'])
        chunks=[];n=matches=valid=0
        for c in pd.read_csv(path,chunksize=100000,dtype={'cell_label':str}):
            xyz=c[['x','y','z']].to_numpy();al=labels_at(xyz,allen,.025);k=labels_at(xyz,kim,.02,True)
            good=(al>=0)&c.parcellation_index.notna().to_numpy()
            valid+=int(good.sum());matches+=int((al[good]==c.parcellation_index.to_numpy()[good]).sum());n+=len(c)
            c['kim_vp']=k==835;c['allen_si_ma']=c.parcellation_index.isin(si_ma)
            chunks.append(c[c.kim_vp|c.allen_si_ma].copy())
        assert valid and matches/valid>.9
        candidates=pd.concat(chunks,ignore_index=True).rename(columns={'x':'ccf_x','y':'ccf_y','z':'ccf_z'})
        assert candidates.cell_label.is_unique
        q=dict(donor=name,plane=plane,source_annotated_cells=n,allen_coordinate_match_25um=matches/valid,
               kim_vp=int(candidates.kim_vp.sum()),allen_si_ma=int(candidates.allen_si_ma.sum()),
               intersection=int((candidates.kim_vp&candidates.allen_si_ma).sum()))
        assert [q['kim_vp'],q['allen_si_ma'],q['intersection']]==[EXPECTED[i-1],EXPECTED_SI_MA[i-1],EXPECTED_BOTH[i-1]],q
        donor_qc.append(q)
        if not len(candidates):
            print('No VP coverage:',q,flush=True);continue
        f=m[name]['metadata']['gene']['files']['csv'];assert f['file_hash']==m['Zhuang-ABCA-1']['metadata']['gene']['files']['csv']['file_hash']
        metadata=fetch(f'metadata{i}.csv',m[name]['metadata']['cell_metadata']['files']['csv'])
        ids=set(candidates.cell_label);meta=[]
        for c in pd.read_csv(metadata,chunksize=100000,dtype={'cell_label':str},low_memory=False):
            meta.append(c[c.cell_label.isin(ids)])
        c=pd.concat(meta,ignore_index=True)
        assert c.cell_label.is_unique and len(c)==len(candidates)
        assert c.donor_label.unique().tolist()==[name] and c.donor_sex.unique().tolist()==['F' if i==1 else 'M']
        assert c.high_quality_transfer.astype(str).str.lower().eq('true').all()
        c=c.merge(candidates,on='cell_label',validate='one_to_one').join(taxonomy,on='cluster_alias')
        assert c[['class','subclass','supertype','cluster']].notna().all().all()
        c['allen_region']=c.parcellation_index.map(structure).fillna('Unassigned')
        for r in c.itertuples():
            overlay.append([r.brain_section_label,round(r.x,5),round(r.y,5),bool(r.kim_vp),r.allen_region])
        c=c[c.kim_vp].copy().set_index('cell_label',drop=False)
        q['sex']='female' if i==1 else 'male';q['sections']=int(c.brain_section_label.nunique())
        assert q['sections']==[28,11,14][i-1]
        raw=fetch(f'raw{i}.h5ad',m[name]['expression_matrices'][name]['raw']['files']['h5ad'])
        # H5AD publishes dense float32 raw counts, compressed by row/column chunks.
        # Read only row bands containing selected cell IDs; no whole-brain dense allocation.
        with h5py.File(raw) as f:
            x=f['X'];assert isinstance(x,h5py.Dataset) and x.ndim==2 and x.chunks
            feature=f['var/gene_identifier'].asstr()[:].tolist()
            assert len(feature)==1122 and set(feature)==set(gene_ids)
            lookup={g:j for j,g in enumerate(feature)};cols=[lookup[g] for g in gene_ids]
            obs=f['obs/cell_label'].asstr();assert x.shape==(len(obs),len(feature))
            rows=[];found=[]
            for start in range(0,len(obs),100000):
                block=obs[start:start+100000];mask=np.array([s in c.index for s in block],dtype=bool)
                rows.extend((start+np.flatnonzero(mask)).tolist());found.extend(block[mask].tolist())
            assert len(found)==len(set(found))
            rows=np.array(rows,dtype=int)
            assert len(rows)>0
            v=np.empty((len(rows),len(gene_ids)),dtype=np.uint16)
            band=x.chunks[0]
            for start in np.unique(rows//band)*band:
                ix=np.flatnonzero((rows>=start)&(rows<start+band))
                vals=x[start:min(start+band,len(obs)),:][rows[ix]-start][:,cols]
                assert np.all(np.isfinite(vals)&(vals>=0)&(vals<=65535)&(vals==np.floor(vals)))
                v[ix]=vals.astype(np.uint16)
            c=c.loc[found].reset_index(drop=True)
        q['absent_raw_matrix_cells']=q['kim_vp']-len(c)
        keep=v.sum(axis=1)>0;q['zero_transcript_cells_excluded']=int((~keep).sum())
        c=c[keep].reset_index(drop=True);v=v[keep];q['qc_pass_cells']=len(c);q['retained_sections']=int(c.brain_section_label.nunique())
        c['plane']=plane;c['sex']=q['sex'];frames.append(c);counts.append(v)
        print('Verified donor:',q,flush=True)
        # Avoid retaining the >1 GB metadata table; the verified hashes and selected rows remain.
        metadata.unlink()
    c=pd.concat(frames,ignore_index=True);counts=np.concatenate(counts)
    assert c.cell_label.is_unique and len(c)<65536 and c.donor_label.nunique()==3
    totals=counts.sum(axis=1);assert np.all(totals>0)
    from sklearn.decomposition import PCA
    from umap import UMAP
    norm=np.log1p(counts.astype(np.float32)*10000/totals[:,None]).astype(np.float32)
    pcs=PCA(n_components=30,svd_solver='randomized',random_state=42).fit_transform(norm).astype('<f4')
    xy=UMAP(n_neighbors=30,min_dist=.3,random_state=42,n_jobs=1,n_epochs=200).fit_transform(pcs)
    assert np.isfinite(xy).all()
    cells=[]
    for j,r in enumerate(c.to_dict('records')):
        cells.append(dict(id=r['cell_label'],x=round(float(xy[j,0]),5),y=round(float(xy[j,1]),5),cluster=r['supertype'],
         celltype=r['class'],neuronal_celltype=r['subclass'],reference_cluster=r['cluster'],
         mapping_confidence=float(r['cluster_confidence_score']),sample=r['donor_label'],sex=r['sex'],study='Zhang MERFISH',
         region='Kim VP',allen_region=r['allen_region'],kim_id=835,section=r['brain_section_label'],plane=r['plane'],
         spatial_x=round(r['x'],5),spatial_y=round(r['y'],5),ccf_x=round(r['ccf_x'],5),ccf_y=round(r['ccf_y'],5),ccf_z=round(r['ccf_z'],5)))
    out.mkdir(parents=True,exist_ok=True);(out/'genes').mkdir(exist_ok=True)
    index=dict(dataset_id=DATASET,species='mouse',study='Zhang MERFISH',assay='MERFISH',gene_panel=True,cell_unit='cells',encoding='u16-gzip',
       units='log1p(CP10K) · 1,122 measured genes; targeted spatial assay',embedding='VPViz UMAP · 30 PCs of measured genes, seed 42',
       cells=cells,genes=symbols,totals=totals.tolist())
    write(out/'index.json',index)
    for j in range(len(symbols)):
        idx=np.flatnonzero(counts[:,j]);v=np.concatenate([idx,counts[idx,j]]).astype('<u2')
        path=out/'genes'/f'{j}.bin.gz';path.write_bytes(gzip.compress(v.tobytes(),mtime=0))
        assert np.array_equal(np.frombuffer(gzip.decompress(path.read_bytes()),dtype='<u2'),v)
    qc={k:sum(q.get(k,0) for q in donor_qc) for k in ['source_annotated_cells','kim_vp','allen_si_ma','intersection','absent_raw_matrix_cells','zero_transcript_cells_excluded','qc_pass_cells']}
    qc.update(kim_only=qc['kim_vp']-qc['intersection'],allen_only=qc['allen_si_ma']-qc['intersection'],
              donors=3,sections=int(c.brain_section_label.nunique()),genes_roundtrip_verified=1122,counts_match_source=True,per_donor=donor_qc)
    assert qc['kim_vp']==17615 and qc['qc_pass_cells']==17615-qc['absent_raw_matrix_cells']-qc['zero_transcript_cells_excluded']
    write(out/'qc.json',qc);write(out/'anatomy.json',dict(columns=['section','x_mm','y_mm','kim_vp','allen_region'],points=overlay,qc=qc))
    write(out/'provenance.json',dict(dataset='Zhuang-ABCA-1/2/3',release=RELEASE,publication='https://doi.org/10.1038/s41586-023-06808-9',license='CC BY 4.0',
        kim_atlas='https://doi.org/10.6084/m9.figshare.25750983',kim_license='CC BY 4.0',source_files=prov,
        selection='Exact Kim VP label 835; excludes descendants. Zhuang-ABCA-4 has no VP coverage. No gene-based selection or imputation.',
        coordinates='Allen CCF ASR mm to Kim RSP 20um: round [z/.02,y/.02,659-x/.02]. Native x/y plotted per physical section; donor 3 is sagittal.',
        normalization='Raw measured 1,122-gene panel totals, log1p(CP10K).',qc=qc))
    umap=out/'umap';umap.mkdir(exist_ok=True);raw=pcs.tobytes();(umap/'pca.f32.gz').write_bytes(gzip.compress(raw,mtime=0))
    hash_bytes=lambda x:hashlib.sha256(x).hexdigest()
    write(umap/'index.json',dict(schema=1,dataset_id=DATASET,n_cells=len(cells),n_components=30,dtype='float32-le',file='pca.f32.gz',
        sha256=hash_bytes(raw),cell_ids_sha256=hash_bytes(json.dumps([r['id'] for r in cells],separators=(',',':')).encode()),source_manifest_sha256=sha(out/'index.json'),feature_genes=1122,normalization='log1p(CP10K), 1122 measured genes'))
    discovery(out);print('Build complete:',qc,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();build(a.source,a.out)
