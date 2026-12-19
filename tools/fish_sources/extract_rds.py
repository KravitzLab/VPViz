import sys,warnings,pickle
sys.setrecursionlimit(30000)
import rdata
import numpy as np
import pandas as pd
from rdata.conversion._conversion import DEFAULT_CLASS_MAP,SimpleConverter
warnings.filterwarnings('ignore')
def slots(o):
 a=o.attributes
 d={}
 while a is not None and a.info.type.name=='LIST':
  tag=a.tag
  while tag.info.type.name=='REF':tag=tag.referenced_object
  d[tag.value.value.decode()]=a.value[0]
  a=a.value[1]
 return d
def resolve(o):
 while o.info.type.name=='REF':o=o.referenced_object
 return o
def conv(o):return rdata.conversion.convert(o)
def show(o):
 o=resolve(o)
 return o.info.type.name,str(list(slots(o))),getattr(o.value,'shape',None)
print('parsing',flush=True)
p=rdata.parser.parse_file(sys.argv[1])
root=slots(p.object)
print('ROOT',[(k,show(v)) for k,v in root.items()],flush=True)
metadata=conv(root['meta.data'])
print(metadata.shape,metadata.columns,metadata.head(),flush=True)
prefix=sys.argv[2] if len(sys.argv)>2 else 'ad'; metadata.to_csv(f'lamprey_raw/{prefix}_metadata.csv')
assays=root['assays']
print('ASSAYS',show(assays),flush=True)
a=resolve(assays)
names=conv(slots(a)['names'])
print('ASSAY NAMES',names,flush=True)
for n,v in zip(names,a.value):
 print('ASSAY',n,show(v),flush=True)
 if n not in ['RNA','SCT']:continue
 s=slots(resolve(v))
 if 'counts' not in s:continue
 counts=resolve(s['counts'])
 cs=slots(counts)
 print('COUNTS',show(counts),[(k,show(v)) for k,v in cs.items()],flush=True)
 out={k:conv(cs[k]) for k in ['i','p','x','Dim','Dimnames']}
 with open(f'lamprey_raw/{prefix}_'+n+'.pkl','wb') as f:pickle.dump(out,f,protocol=5)
 print('saved',n,flush=True)
