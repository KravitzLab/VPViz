"""Broad landmark-constrained pilot, not anatomical VP segmentation."""
import numpy as np,pandas as pd,json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
from PIL import Image
d=pd.read_csv('plate12.mapped_bins.csv.gz')
z=json.load(open('registration.json'))['plate12']
x0,y0=z['xy_min'];x1,y1=z['xy_max'];h,w=z['preview_shape'];tx,ty,sx,sy=z['params']
d=d[(d.total>=1000)&d.xbin.between(x0,x1)&d.ybin.between(y0,y1)].copy()
px=tx+sx*(d.xbin-x0);py=ty+sy*(y1-d.ybin)
# 90 degree CCW, left edge provisional medial, superior/inferior orientation unresolved.
d['u']=py/(h-1);d['v']=1-px/(w-1)
d=d[d.u.between(0,1)&d.v.between(0,1)].copy()
# Predetermined broad windows, anatomically positioned, before evaluating marker values.
regions={'lower medial pilot':(.26,.49,.74,.95),'middle medial comparison':(.26,.49,.28,.49),'lower lateral comparison':(.55,.78,.74,.95),'reflected medial pilot':(.26,.49,.05,.26),'reflected lateral comparison':(.55,.78,.05,.26)}
genes=['NKX2-1','LHX6','LHX8','GAD1','GAD2','SLC32A1','PPP1R1B','DRD1','DRD2','MEIS2','TAC1','PENK','SLC17A6','SLC17A7','CHAT','SLC5A7','SLC18A3','SLC1A3','PLP1','MBP']
def select(box):
 a,b,c,e=box;return d[d.u.between(a,b)&d.v.between(c,e)]
results=[]
for region,box in regions.items():
 for dx,dy in [(0,0),(-.04,0),(.04,0),(0,-.04),(0,.04)]:
  a,b,c,e=box;s=select((a+dx,b+dx,c+dy,e+dy));t=s.total.sum()
  results.append(dict(region=region,dx=dx,dy=dy,bins=len(s),total=t,**{g:1e4*s[g].sum()/t if t else np.nan for g in genes}))
r=pd.DataFrame(results);r.to_csv('chicken_anatomy_pilot.csv',index=False)
print(r[r.dx.eq(0)&r.dy.eq(0)].round(2).to_string(index=False))
im=Image.open('plate12.histology_preview.png').rotate(90,expand=True)
fig,axes=plt.subplots(1,2,figsize=(12,5),layout='constrained')
for ax in axes:
 ax.imshow(im,extent=(0,1,1,0));ax.set_xlim(0,1);ax.set_ylim(1,0);ax.axis('off')
for region,(a,b,c,e) in regions.items():
 axes[0].add_patch(Rectangle((a,c),b-a,e-c,fill=False,ec='#00ffff',lw=2))
 axes[0].text(a,c-.014,region,c='white',fontsize=9,bbox={'facecolor':'#202020','alpha':.85,'pad':2})
axes[0].set_title('H&E: position-based windows; orientation unresolved')
for g,col in [('LHX8','#F6D743'),('PPP1R1B','#57D8FF')]:
 rate=d[g]/d.total;sel=rate>=rate.quantile(.95);sel&=rate>0
 axes[1].scatter(d.u[sel],d.v[sel],c=col,s=8,alpha=.65,label=g)
axes[1].legend(loc='upper right');axes[1].set_title('Top 5% per-bin marker rates; no VP boundary')
fig.suptitle('Chicken Nova-ST plate12 | exploratory central telencephalon anatomy\nTissue-footprint alignment only; multicell bins, not nuclei')
fig.savefig('chicken_anatomy_pilot.png',dpi=180)
