from PIL import Image
import numpy as np,pandas as pd,json
from scipy.ndimage import distance_transform_edt
a=np.array(Image.open('hecker_stereo_crop2.png').convert('RGB'),dtype=float)
d=pd.read_csv('stereo_figure_coords.csv.gz');d=d[d.total>=1000].copy()
# From labeled Fig.1A D1MSN region; only this class decoded.
green=np.array([37,65,35])
out=[]
for tol in (15,25,35):
 mask=np.linalg.norm(a-green,axis=2)<=tol
 mask[:35]=False;mask[:,:60]=False;mask[:,737:]=False
 dist=distance_transform_edt(~mask)
 for jitter_x,jitter_y in [(0,0),(-3,0),(3,0),(0,-3),(0,3)]:
  xx=np.rint(d.px+jitter_x).astype(int).to_numpy();yy=np.rint(d.py+jitter_y).astype(int).to_numpy()
  interior=(xx>=2)&(xx<a.shape[1]-2)&(yy>=2)&(yy<a.shape[0]-2)
  # Require at least half pixels in 5x5 patch; reject mixed boundaries.
  x=xx[interior];y=yy[interior];q=d.iloc[np.flatnonzero(interior)].copy()
  pct=np.stack([mask[y+i,x+j] for i in range(-2,3) for j in range(-2,3)]).mean(axis=0)
  green_bin=pct>=.5;near=dist[y,x]<=10
  for g in ['LHX8','LHX6','NKX2-1','PPP1R1B','GAD2','SLC17A6','PLP1']:
   rate=q[g]/q.total
   hi=(rate>=rate.quantile(.95))&(rate>0)
   out.append(dict(tolerance=tol,dx=jitter_x,dy=jitter_y,gene=g,bins=len(q),green_bins=int(green_bin.sum()),high_bins=int(hi.sum()),high_green=int((hi&green_bin).sum()),high_near_green=int((hi&near).sum()),all_near_green=int(near.sum()),green_fraction=float(green_bin.mean()),high_green_fraction=float(green_bin[hi].mean()) if hi.any() else None))
r=pd.DataFrame(out);r.to_csv('stereo_overlap.csv',index=False)
print(r[(r.tolerance==25)&(r.dx==0)&(r.dy==0)].to_string(index=False))
print(r.groupby('gene').high_green_fraction.agg(['min','max']))
