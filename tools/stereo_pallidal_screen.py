import numpy as np,pandas as pd,json
from PIL import Image
from scipy.ndimage import distance_transform_edt
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
d=pd.read_csv('stereo_figure_coords.csv.gz');d=d[d.total>=1000].copy()
a=np.array(Image.open('hecker_stereo_crop2.png').convert('RGB'),float)
x=np.rint(d.px).astype(int).to_numpy();y=np.rint(d.py).astype(int).to_numpy()
mask=np.linalg.norm(a-np.array([37,65,35]),axis=2)<=25
mask[:35]=False;mask[:,:60]=False;mask[:,737:]=False
# Exclude figure labels and other pixels outside raw tissue support.
support=np.zeros(mask.shape,bool);support[y,x]=True
support=distance_transform_edt(~support)<=5
mask &= support
dist=distance_transform_edt(~mask)
d['distance']=dist[y,x]
# Published midline approx x=570, approximate ventral border from tissue profiles, no gene-informed targeting
d['medial_dist']=abs(d.px-570)
# Explicitly do not call the windows VP; central tissue position only.
d['ventral_depth']=d.groupby('xbin').py.transform('max')-d.py
regions={
 'ventromedial_20_110_depth0_65':(d.medial_dist.between(20,110)&d.ventral_depth.between(0,65)),
 'midmedial_20_110_depth65_140':(d.medial_dist.between(20,110)&d.ventral_depth.between(65,140)),
 'ventrolateral_110_220_depth0_65':(d.medial_dist.between(110,220)&d.ventral_depth.between(0,65)),
 'midlateral_110_220_depth65_140':(d.medial_dist.between(110,220)&d.ventral_depth.between(65,140)),
 'midline_0_20_depth0_140':(d.medial_dist.lt(20)&d.ventral_depth.between(0,140)),
 'dorsal_20_220_depth140_260':(d.medial_dist.between(20,220)&d.ventral_depth.between(140,260)),
 'whole_tissue':np.ones(len(d),bool)}
genes=['NKX2-1','LHX6','LHX8','GAD1','GAD2','SLC32A1','SOX6','PPP1R1B','DRD1','DRD2','MEIS2','TAC1','PENK','SLC17A6','CHAT','SLC5A7','SLC18A3','SLC1A3','PLP1']
def summarize(q):
 t=q.total.sum();p=q['NKX2-1']>0;l=q.LHX6>0;g=(q.GAD1+q.GAD2+q.SLC32A1)>0
 return dict(bins=len(q),total=int(t),nkx_positive=int(p.sum()),lhx6_positive=int(l.sum()),dual_positive=int((p&l).sum()),dual_and_gaba=int((p&l&g).sum()),**{gene:float(1e4*q[gene].sum()/t) if t else None for gene in genes})
out=[]
for name,m in regions.items():
 for exclusion in [0,5,10,20]:
  q=d[m & (d.distance>exclusion)] if exclusion else d[m]
  out.append(dict(region=name,exclusion_px=exclusion,**summarize(q)))
r=pd.DataFrame(out);r.to_csv('stereo_pallidal_screen.csv',index=False)
print(r[['region','exclusion_px','bins','dual_positive','dual_and_gaba','NKX2-1','LHX6','LHX8','GAD2','PPP1R1B','MEIS2','SLC17A6','SLC18A3']].round(3).to_string(index=False))
fig,axs=plt.subplots(2,3,figsize=(13,8),layout='constrained')
for ax,gene in zip(axs.flat,['NKX2-1','LHX6','LHX8','PPP1R1B','GAD2','SLC17A6']):
 ax.scatter(d.px,d.py,s=3,c='#c3c3c3',alpha=.45)
 v=d[gene]/d.total*1e4;p=v>0
 ax.scatter(d.px[p],d.py[p],c=v[p],s=8,cmap='magma',vmin=0,vmax=v[p].quantile(.95))
 ax.contour(mask,levels=[.5],colors=['#42a5f5'],linewidths=.35)
 ax.axvline(570,color='grey',ls='--',lw=.7)
 ax.set_title(gene);ax.set_xlim(60,737);ax.set_ylim(580,35);ax.set_aspect('equal');ax.axis('off')
fig.suptitle('Chicken Stereo-seq: marker counts per 10,000 transcripts\nBlue: approximate D1MSN-dominant raster field; grey: tissue bins; not cell typing')
fig.savefig('chicken_stereo_pallidal_screen.png',dpi=180)
dual=d[(d['NKX2-1']>0)&(d.LHX6>0)].copy()
print('dual positions',dual[['xbin','ybin','px','py','distance','NKX2-1','LHX6','GAD2','PPP1R1B']].round(2).to_string(index=False))
