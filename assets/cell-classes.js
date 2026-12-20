/* VPViz shared cell classes, version 1.2.
 * A display crosswalk of source annotations, not a new transcriptomic taxonomy.
 * Original annotations and native expression are never changed.
 * WMB neurotransmitter assignments come from Allen's published per-cluster
 * annotations, not from a gene threshold or a substring in a subclass name.
 * The embedded subset is the union of reference clusters used by the two
 * Ottenheimer datasets. Unknown or inconsistent annotations remain unresolved.
 */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.VPVizCellClasses=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const version='1.3';
  const catalog=Object.freeze([
    ['gaba','GABAergic neurons','#E46C8B'],
    ['glut','Glutamatergic neurons','#4FA5E8'],
    ['chol','Cholinergic neurons','#D9B84C'],
    ['gaba_glut','GABA / glutamate neurons','#35B99B'],
    ['other_transmitter','Other transmitter neurons','#B18ADC'],
    ['immature','Immature neurons','#8D94DC'],
    ['astro','Astrocytes','#E99B55'],
    ['oligo','Oligodendrocytes','#55BFAF'],
    ['opc','Oligo. precursors','#A2C45A'],
    ['immune','Microglia / immune','#CC85B7'],
    ['vascular','Vascular cells','#B59A78'],
    ['ependymal','Ependymal / choroid','#79B5CA'],
    ['oec','Olfactory ensheathing','#97A767'],
    ['unresolved','Unresolved','#999999']
  ].map(([id,label,color],order)=>Object.freeze({id,label,color,order})));
  const byId=new Map(catalog.map(c=>[c.id,c]));
  const references=Object.freeze({
    yang:'https://doi.org/10.1126/sciadv.adq6017',
    hmba:'https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-BG-taxonomy.html',
    wmb:'https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/metadata/WMB-taxonomy/20231215/views/cluster_to_cluster_annotation_membership_pivoted.csv',
    wmbDocumentation:'https://alleninstitute.github.io/abc_atlas_access/notebooks/cluster_annotation_tutorial.html',
    axolotl:'https://doi.org/10.6084/m9.figshare.30082183',
    pogona:'https://doi.org/10.17617/3.TBZ4RG',
    chicken:'https://doi.org/10.1126/science.adp3957',
    goldfish:'https://doi.org/10.1126/sciadv.adh7693',zebrafish:'https://doi.org/10.1101/gr.277278.122',lamprey:'https://doi.org/10.1038/s41559-023-02170-1'
  });
  const provenance=Object.freeze({
    version,
    method:'Broad display classes derived from source annotations; no new expression-based retyping or fine-type homology claim.',
    taxonomy:'CCN20230722',
    metadataRelease:'20231215',
    source:references.wmb,
    sourceSHA256:'396e690a16638791dd0ef4d29e3053cf92b01e373f9f7a7b0688f7c209337f8d',
    referenceClusterCount:5322,
    includedReferenceClusterCount:957,
    cholinergicNote:'Cholinergic classes may also express or use GABA and/or glutamate; this display category does not claim exclusive acetylcholine transmission.',
    mixedNote:'Transmitter categories follow source/reference annotations and do not demonstrate transmitter release by each nucleus.',
    vascularNote:'Endothelial, mural and vascular leptomeningeal cells share one vascular row because some sources provide only an unsplit vascular label.',
    precursorNote:'Oligodendrocyte precursor and committed precursor annotations share the precursor row.',
    epithelialNote:'Ependymal and choroid epithelial annotations share a broad epithelial row; this does not assert that they are the same fine cell type.'
  });
  // Exact original labels and metadata reviewed in the currently loaded studies.
  const sourceRows={
  "mouse": {
    "Astrocyte": [
      "Astrocyte",
      "",
      "astro"
    ],
    "Bnc2_Ebf1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Chat_Slc5a7": [
      "Neuronal",
      "Cholinergic",
      "chol"
    ],
    "Choroid epithelial": [
      "Choroid epithelial",
      "",
      "ependymal"
    ],
    "Dach1_Plekhh2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Dnah5_Vipr2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Pdzd2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Sema5b": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Pdzd2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd3_Tac1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_St18": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Lypd1_Chst9": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Macrophage": [
      "Macrophage",
      "",
      "immune"
    ],
    "Mcc_Prox1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Microglia": [
      "Microglia",
      "",
      "immune"
    ],
    "Mitf_Dock2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "OPC": [
      "OPC",
      "",
      "opc"
    ],
    "Oligodendrocyte": [
      "Oligodendrocyte",
      "",
      "oligo"
    ],
    "Pde11a_Zfhx3": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Pde1c_Calcr": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Prdm16_Ano1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Slc17a6_Masp1": [
      "Neuronal",
      "Glutamatergic",
      "glut"
    ],
    "Slc17a6_Tcf7l2": [
      "Neuronal",
      "Glutamatergic",
      "glut"
    ],
    "Slc17a7_Cck": [
      "Neuronal",
      "Glutamatergic",
      "glut"
    ],
    "Srrm4_Ndst4": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Sst_Npy": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Vascular": [
      "Vascular",
      "",
      "vascular"
    ]
  },
  "macaque": {
    "Astrocyte": [
      "Astrocyte",
      "",
      "astro"
    ],
    "Bnc2_Ebf1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Chat_Mcc": [
      "Neuronal",
      "Cholinergic",
      "chol"
    ],
    "Chat_Vipr2": [
      "Neuronal",
      "Cholinergic",
      "chol"
    ],
    "Cntn5_Arhgap24": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Dach1_Plekhh2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Pdzd2_Crisp3": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Pdzd2_Pmepa1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Pdzd2_Tac1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Sema5b": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Pdzd2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Pmepa1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd3_Tac1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_Bmp6": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_St18_Ano1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_St18_Nxph2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Gbx1_Hcrtr2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Gli3_Scgn": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Lypd1_Chst9": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Microglia": [
      "Microglia",
      "",
      "immune"
    ],
    "Mitf_Dock2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "OPC": [
      "OPC",
      "",
      "opc"
    ],
    "Oligodendrocyte": [
      "Oligodendrocyte",
      "",
      "oligo"
    ],
    "Prox1_Hcrtr2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Slc17a6_Cck": [
      "Neuronal",
      "Glutamatergic",
      "glut"
    ],
    "Srrm4_Ndst4": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Sst_Npy": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Tmem259_Prune2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Vascular": [
      "Vascular",
      "",
      "vascular"
    ]
  },
  "baboon": {
    "Astrocyte": [
      "Astrocyte",
      "",
      "astro"
    ],
    "Bnc2_Scgn": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Chat_Mcc": [
      "Neuronal",
      "Cholinergic",
      "chol"
    ],
    "Chat_Vipr2": [
      "Neuronal",
      "Cholinergic",
      "chol"
    ],
    "Dach1_Tac1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Ano2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Pdzd2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Scml4": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd1_Sema5b": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Gpc5": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Pdzd2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd2_Pmepa1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Drd3_Tac1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_St18_Ano1": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Egfr_St18_Nxph2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Lypd1_Chst9": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Microglia": [
      "Microglia",
      "",
      "immune"
    ],
    "Mitf_Dock2": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "OPC": [
      "OPC",
      "",
      "opc"
    ],
    "Oligodendrocyte": [
      "Oligodendrocyte",
      "",
      "oligo"
    ],
    "Plekhh2_Npy": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Slc17a6_Slc17a7": [
      "Neuronal",
      "Glutamatergic",
      "glut"
    ],
    "Srrm4_Ndst4": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Sst_Npy": [
      "Neuronal",
      "GABAergic",
      "gaba"
    ],
    "Vascular": [
      "Vascular",
      "",
      "vascular"
    ]
  },
  "human": {
    "AMY-SLEA-BNST D1 GABA": [
      "F M GABA",
      "F GABA",
      "gaba"
    ],
    "AMY-SLEA-BNST GABA": [
      "F M GABA",
      "F GABA",
      "gaba"
    ],
    "Astrocyte": [
      "Astro-Epen",
      "Astrocyte",
      "astro"
    ],
    "BAM": [
      "Immune",
      "Macrophage",
      "immune"
    ],
    "BF SKOR1 Glut": [
      "F M Glut",
      "F Glut",
      "glut"
    ],
    "COP": [
      "OPC-Oligo",
      "COP",
      "opc"
    ],
    "Endo": [
      "Vascular",
      "Endo",
      "vascular"
    ],
    "Ependymal": [
      "Astro-Epen",
      "Ependymal",
      "ependymal"
    ],
    "GPe MEIS2-SOX6 GABA": [
      "CN LGE GABA",
      "CN MEIS2 GABA",
      "gaba"
    ],
    "GPe SOX6-CTXND1 GABA": [
      "F M GABA",
      "CN LHX8 GABA",
      "gaba"
    ],
    "GPe-NDB-SI LHX6-LHX8-GBX1 GABA": [
      "F M GABA",
      "CN LHX8 GABA",
      "gaba"
    ],
    "GPi Core GABA": [
      "F M GABA",
      "CN ONECUT1 GABA",
      "gaba"
    ],
    "GPi Shell GABA-Glut": [
      "CN GABA-Glut",
      "CN GABA-Glut",
      "gaba_glut"
    ],
    "GPin-BF Cholinergic GABA": [
      "CN MGE GABA",
      "CN Cholinergic GABA",
      "chol"
    ],
    "ImAstro": [
      "Astro-Epen",
      "Astrocyte",
      "astro"
    ],
    "ImOligo": [
      "OPC-Oligo",
      "Oligodendrocyte",
      "oligo"
    ],
    "LAMP5-CXCL14 GABA": [
      "CN CGE GABA",
      "CN LAMP5-CXCL14 GABA",
      "gaba"
    ],
    "LAMP5-LHX6 GABA": [
      "CN MGE GABA",
      "CN LAMP5-LHX6 GABA",
      "gaba"
    ],
    "Microglia": [
      "Immune",
      "Microglia",
      "immune"
    ],
    "Monocyte": [
      "Immune",
      "Monocyte",
      "immune"
    ],
    "OB Dopa-GABA": [
      "Cx GABA",
      "OB MEIS2 GABA",
      "other_transmitter"
    ],
    "OB FRMD7 GABA": [
      "Cx GABA",
      "OB MEIS2 GABA",
      "gaba"
    ],
    "OPC": [
      "OPC-Oligo",
      "OPC",
      "opc"
    ],
    "OT ICj Granule": [
      "CN LGE GABA",
      "OT Granule GABA",
      "gaba"
    ],
    "Oligo OPALIN": [
      "OPC-Oligo",
      "Oligodendrocyte",
      "oligo"
    ],
    "Oligo PLEKHG1": [
      "OPC-Oligo",
      "Oligodendrocyte",
      "oligo"
    ],
    "Pericyte": [
      "Vascular",
      "Pericyte",
      "vascular"
    ],
    "SMC": [
      "Vascular",
      "SMC",
      "vascular"
    ],
    "SN-VTR-HTH GATA3-TCF7L2 GABA": [
      "F M GABA",
      "F M GATA3 GABA",
      "gaba"
    ],
    "STR Cholinergic GABA": [
      "CN MGE GABA",
      "CN Cholinergic GABA",
      "chol"
    ],
    "STR D1D2 eSPN": [
      "CN LGE GABA",
      "STR Eccentric SPN",
      "gaba"
    ],
    "STR D2 SMYD2-HTR7 SPN": [
      "CN LGE GABA",
      "STR D2 SPN",
      "gaba"
    ],
    "STR FS PTHLH-PVALB GABA": [
      "CN MGE GABA",
      "CN ST18 GABA",
      "gaba"
    ],
    "STR LYPD6-RSPO2 GABA": [
      "CN MGE GABA",
      "STR RSPO2 GABA",
      "gaba"
    ],
    "STR SST-ADARB2 GABA": [
      "CN MGE GABA",
      "STR SST GABA",
      "gaba"
    ],
    "STR SST-CHODL GABA": [
      "CN MGE GABA",
      "STR SST-CHODL GABA",
      "gaba"
    ],
    "STR SST-RSPO2 GABA": [
      "CN MGE GABA",
      "STR RSPO2 GABA",
      "gaba"
    ],
    "STR TAC3-PLPP4 GABA": [
      "CN MGE GABA",
      "CN ST18 GABA",
      "gaba"
    ],
    "STR-BF TAC3-PLPP4-LHX8 GABA": [
      "CN MGE GABA",
      "CN ST18 GABA",
      "gaba"
    ],
    "STRd Cholinergic GABA": [
      "CN MGE GABA",
      "CN Cholinergic GABA",
      "chol"
    ],
    "STRd D1 Matrix SPN": [
      "CN LGE GABA",
      "STR D1 SPN",
      "gaba"
    ],
    "STRd D1 Striosome SPN": [
      "CN LGE GABA",
      "STR D1 SPN",
      "gaba"
    ],
    "STRd D2 Matrix SPN": [
      "CN LGE GABA",
      "STR D2 SPN",
      "gaba"
    ],
    "STRd D2 Striosome SPN": [
      "CN LGE GABA",
      "STR D2 SPN",
      "gaba"
    ],
    "STRv D1 NUDAP eSPN": [
      "CN LGE GABA",
      "STR Eccentric SPN",
      "gaba"
    ],
    "STRv D1 SPN": [
      "CN LGE GABA",
      "STR D1 SPN",
      "gaba"
    ],
    "STRv D2 SPN": [
      "CN LGE GABA",
      "STR D2 SPN",
      "gaba"
    ],
    "T cell": [
      "Immune",
      "Lymphocyte",
      "immune"
    ],
    "VIP GABA": [
      "CN CGE GABA",
      "CN VIP GABA",
      "gaba"
    ],
    "VLMC": [
      "Vascular",
      "VLMC",
      "vascular"
    ],
    "VTR-HTH Glut": [
      "F M Glut",
      "F M Glut",
      "glut"
    ],
    "ZI-HTH GABA": [
      "F M GABA",
      "F GABA",
      "gaba"
    ]
  }
};
  // cluster_label -> [cluster_name, subclass_name, official neurotransmitter].
  const wmbRows={
 "CS20230722_CLUS_0079":[
  "0079 L4/5 IT CTX Glut_2",
  "006 L4/5 IT CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0096":[
  "0096 L4/5 IT CTX Glut_5",
  "006 L4/5 IT CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0138":[
  "0138 L2/3 IT PIR-ENTl Glut_1",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0139":[
  "0139 L2/3 IT PIR-ENTl Glut_1",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0140":[
  "0140 L2/3 IT PIR-ENTl Glut_1",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0141":[
  "0141 L2/3 IT PIR-ENTl Glut_1",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0144":[
  "0144 L2/3 IT PIR-ENTl Glut_2",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0145":[
  "0145 L2/3 IT PIR-ENTl Glut_2",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0149":[
  "0149 L2/3 IT PIR-ENTl Glut_3",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0151":[
  "0151 L2/3 IT PIR-ENTl Glut_3",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0152":[
  "0152 L2/3 IT PIR-ENTl Glut_3",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0156":[
  "0156 L2/3 IT PIR-ENTl Glut_4",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0157":[
  "0157 L2/3 IT PIR-ENTl Glut_4",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0163":[
  "0163 L2/3 IT PIR-ENTl Glut_6",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0164":[
  "0164 L2/3 IT PIR-ENTl Glut_7",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0165":[
  "0165 L2/3 IT PIR-ENTl Glut_7",
  "009 L2/3 IT PIR-ENTl Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0168":[
  "0168 IT AON-TT-DP Glut_1",
  "010 IT AON-TT-DP Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0169":[
  "0169 IT AON-TT-DP Glut_1",
  "010 IT AON-TT-DP Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0173":[
  "0173 IT AON-TT-DP Glut_2",
  "010 IT AON-TT-DP Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0203":[
  "0203 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0205":[
  "0205 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0206":[
  "0206 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0207":[
  "0207 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0208":[
  "0208 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0209":[
  "0209 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0210":[
  "0210 MEA Slc17a7 Glut_2",
  "012 MEA Slc17a7 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0232":[
  "0232 LA-BLA-BMA-PA Glut_2",
  "014 LA-BLA-BMA-PA Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0355":[
  "0355 L5 ET CTX Glut_1",
  "022 L5 ET CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0361":[
  "0361 L5 ET CTX Glut_2",
  "022 L5 ET CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0429":[
  "0429 L6b CTX Glut_2",
  "029 L6b CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0441":[
  "0441 L6 CT CTX Glut_2",
  "030 L6 CT CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0472":[
  "0472 L5 NP CTX Glut_4",
  "032 L5 NP CTX Glut",
  "Glut"
 ],
 "CS20230722_CLUS_0518":[
  "0518 OB Meis2 Thsd7b Gaba_1",
  "039 OB Meis2 Thsd7b Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0520":[
  "0520 OB Meis2 Thsd7b Gaba_1",
  "039 OB Meis2 Thsd7b Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0521":[
  "0521 OB Meis2 Thsd7b Gaba_2",
  "039 OB Meis2 Thsd7b Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0522":[
  "0522 OB Meis2 Thsd7b Gaba_2",
  "039 OB Meis2 Thsd7b Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0528":[
  "0528 OB Meis2 Thsd7b Gaba_5",
  "039 OB Meis2 Thsd7b Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0544":[
  "0544 OB-in Frmd7 Gaba_2",
  "041 OB-in Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0561":[
  "0561 OB-in Frmd7 Gaba_5",
  "041 OB-in Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0564":[
  "0564 OB-in Frmd7 Gaba_5",
  "041 OB-in Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0567":[
  "0567 OB-in Frmd7 Gaba_8",
  "041 OB-in Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0568":[
  "0568 OB-out Frmd7 Gaba_1",
  "042 OB-out Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0581":[
  "0581 OB-mi Frmd7 Gaba_1",
  "043 OB-mi Frmd7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0585":[
  "0585 OB Dopa-Gaba_1",
  "044 OB Dopa-Gaba",
  "Dopa"
 ],
 "CS20230722_CLUS_0590":[
  "0590 OB Dopa-Gaba_2",
  "044 OB Dopa-Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0599":[
  "0599 OB-STR-CTX Inh IMN_1",
  "045 OB-STR-CTX Inh IMN",
  ""
 ],
 "CS20230722_CLUS_0601":[
  "0601 OB-STR-CTX Inh IMN_2",
  "045 OB-STR-CTX Inh IMN",
  "GABA"
 ],
 "CS20230722_CLUS_0610":[
  "0610 OB-STR-CTX Inh IMN_3",
  "045 OB-STR-CTX Inh IMN",
  "GABA"
 ],
 "CS20230722_CLUS_0617":[
  "0617 OB-STR-CTX Inh IMN_5",
  "045 OB-STR-CTX Inh IMN",
  "GABA"
 ],
 "CS20230722_CLUS_0618":[
  "0618 OB-STR-CTX Inh IMN_5",
  "045 OB-STR-CTX Inh IMN",
  ""
 ],
 "CS20230722_CLUS_0619":[
  "0619 OB-STR-CTX Inh IMN_5",
  "045 OB-STR-CTX Inh IMN",
  "GABA"
 ],
 "CS20230722_CLUS_0623":[
  "0623 Vip Gaba_1",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0625":[
  "0625 Vip Gaba_1",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0628":[
  "0628 Vip Gaba_2",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0630":[
  "0630 Vip Gaba_2",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0631":[
  "0631 Vip Gaba_2",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0633":[
  "0633 Vip Gaba_3",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0634":[
  "0634 Vip Gaba_3",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0635":[
  "0635 Vip Gaba_3",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0636":[
  "0636 Vip Gaba_4",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0637":[
  "0637 Vip Gaba_4",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0641":[
  "0641 Vip Gaba_5",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0645":[
  "0645 Vip Gaba_6",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0653":[
  "0653 Vip Gaba_8",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0656":[
  "0656 Vip Gaba_9",
  "046 Vip Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0667":[
  "0667 Sncg Gaba_1",
  "047 Sncg Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0675":[
  "0675 Sncg Gaba_3",
  "047 Sncg Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0692":[
  "0692 RHP-COA Ndnf Gaba_2",
  "048 RHP-COA Ndnf Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0696":[
  "0696 RHP-COA Ndnf Gaba_3",
  "048 RHP-COA Ndnf Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0703":[
  "0703 RHP-COA Ndnf Gaba_5",
  "048 RHP-COA Ndnf Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0708":[
  "0708 Lamp5 Gaba_1",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0709":[
  "0709 Lamp5 Gaba_1",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0710":[
  "0710 Lamp5 Gaba_1",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0711":[
  "0711 Lamp5 Gaba_1",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0713":[
  "0713 Lamp5 Gaba_1",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0723":[
  "0723 Lamp5 Gaba_4",
  "049 Lamp5 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0731":[
  "0731 Lamp5 Lhx6 Gaba_1",
  "050 Lamp5 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0738":[
  "0738 Pvalb Gaba_2",
  "052 Pvalb Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0760":[
  "0760 Sst Gaba_1",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0761":[
  "0761 Sst Gaba_1",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0764":[
  "0764 Sst Gaba_2",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0765":[
  "0765 Sst Gaba_2",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0766":[
  "0766 Sst Gaba_2",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0786":[
  "0786 Sst Gaba_6",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0789":[
  "0789 Sst Gaba_6",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0807":[
  "0807 Sst Gaba_12",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0809":[
  "0809 Sst Gaba_12",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0823":[
  "0823 Sst Gaba_17",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0824":[
  "0824 Sst Gaba_17",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0825":[
  "0825 Sst Gaba_18",
  "053 Sst Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0829":[
  "0829 STR Prox1 Lhx6 Gaba_1",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0831":[
  "0831 STR Prox1 Lhx6 Gaba_1",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0832":[
  "0832 STR Prox1 Lhx6 Gaba_1",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0833":[
  "0833 STR Prox1 Lhx6 Gaba_2",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0834":[
  "0834 STR Prox1 Lhx6 Gaba_2",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0835":[
  "0835 STR Prox1 Lhx6 Gaba_2",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0836":[
  "0836 STR Prox1 Lhx6 Gaba_2",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0837":[
  "0837 STR Prox1 Lhx6 Gaba_3",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0838":[
  "0838 STR Prox1 Lhx6 Gaba_3",
  "054 STR Prox1 Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0839":[
  "0839 STR Lhx8 Gaba_1",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0840":[
  "0840 STR Lhx8 Gaba_1",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0841":[
  "0841 STR Lhx8 Gaba_1",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0842":[
  "0842 STR Lhx8 Gaba_1",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0843":[
  "0843 STR Lhx8 Gaba_2",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0844":[
  "0844 STR Lhx8 Gaba_2",
  "055 STR Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0845":[
  "0845 Sst Chodl Gaba_1",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0846":[
  "0846 Sst Chodl Gaba_1",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0847":[
  "0847 Sst Chodl Gaba_1",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0848":[
  "0848 Sst Chodl Gaba_1",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0849":[
  "0849 Sst Chodl Gaba_2",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0850":[
  "0850 Sst Chodl Gaba_2",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0852":[
  "0852 Sst Chodl Gaba_2",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0853":[
  "0853 Sst Chodl Gaba_2",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0854":[
  "0854 Sst Chodl Gaba_2",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0855":[
  "0855 Sst Chodl Gaba_3",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0856":[
  "0856 Sst Chodl Gaba_3",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0857":[
  "0857 Sst Chodl Gaba_3",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0858":[
  "0858 Sst Chodl Gaba_4",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0859":[
  "0859 Sst Chodl Gaba_4",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0860":[
  "0860 Sst Chodl Gaba_5",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0861":[
  "0861 Sst Chodl Gaba_5",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0862":[
  "0862 Sst Chodl Gaba_6",
  "056 Sst Chodl Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0863":[
  "0863 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0864":[
  "0864 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0865":[
  "0865 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0866":[
  "0866 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0867":[
  "0867 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0868":[
  "0868 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0869":[
  "0869 NDB-SI-MA-STRv Lhx8 Gaba_1",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0870":[
  "0870 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0871":[
  "0871 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0872":[
  "0872 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0873":[
  "0873 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0874":[
  "0874 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0875":[
  "0875 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0876":[
  "0876 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0877":[
  "0877 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0878":[
  "0878 NDB-SI-MA-STRv Lhx8 Gaba_2",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0879":[
  "0879 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0880":[
  "0880 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0881":[
  "0881 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0882":[
  "0882 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0883":[
  "0883 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0884":[
  "0884 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0885":[
  "0885 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0887":[
  "0887 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0888":[
  "0888 NDB-SI-MA-STRv Lhx8 Gaba_3",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0889":[
  "0889 NDB-SI-MA-STRv Lhx8 Gaba_4",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0890":[
  "0890 NDB-SI-MA-STRv Lhx8 Gaba_4",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0891":[
  "0891 NDB-SI-MA-STRv Lhx8 Gaba_4",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0892":[
  "0892 NDB-SI-MA-STRv Lhx8 Gaba_4",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0893":[
  "0893 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0894":[
  "0894 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0895":[
  "0895 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0896":[
  "0896 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0897":[
  "0897 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0898":[
  "0898 NDB-SI-MA-STRv Lhx8 Gaba_5",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0899":[
  "0899 NDB-SI-MA-STRv Lhx8 Gaba_6",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0900":[
  "0900 NDB-SI-MA-STRv Lhx8 Gaba_6",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0901":[
  "0901 NDB-SI-MA-STRv Lhx8 Gaba_6",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0902":[
  "0902 NDB-SI-MA-STRv Lhx8 Gaba_6",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0903":[
  "0903 NDB-SI-MA-STRv Lhx8 Gaba_6",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0904":[
  "0904 NDB-SI-MA-STRv Lhx8 Gaba_7",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0905":[
  "0905 NDB-SI-MA-STRv Lhx8 Gaba_7",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0906":[
  "0906 NDB-SI-MA-STRv Lhx8 Gaba_7",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0907":[
  "0907 NDB-SI-MA-STRv Lhx8 Gaba_8",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0908":[
  "0908 NDB-SI-MA-STRv Lhx8 Gaba_8",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0909":[
  "0909 NDB-SI-MA-STRv Lhx8 Gaba_8",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0910":[
  "0910 NDB-SI-MA-STRv Lhx8 Gaba_9",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0911":[
  "0911 NDB-SI-MA-STRv Lhx8 Gaba_9",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0912":[
  "0912 NDB-SI-MA-STRv Lhx8 Gaba_10",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0913":[
  "0913 NDB-SI-MA-STRv Lhx8 Gaba_10",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0914":[
  "0914 NDB-SI-MA-STRv Lhx8 Gaba_10",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0915":[
  "0915 NDB-SI-MA-STRv Lhx8 Gaba_11",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0916":[
  "0916 NDB-SI-MA-STRv Lhx8 Gaba_12",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0917":[
  "0917 NDB-SI-MA-STRv Lhx8 Gaba_13",
  "057 NDB-SI-MA-STRv Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0918":[
  "0918 GPe-SI Sox6 Cyp26b1 Gaba_1",
  "059 GPe-SI Sox6 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0919":[
  "0919 GPe-SI Sox6 Cyp26b1 Gaba_2",
  "059 GPe-SI Sox6 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0920":[
  "0920 GPe-SI Sox6 Cyp26b1 Gaba_2",
  "059 GPe-SI Sox6 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0921":[
  "0921 GPe-SI Sox6 Cyp26b1 Gaba_2",
  "059 GPe-SI Sox6 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0922":[
  "0922 GPe-SI Sox6 Cyp26b1 Gaba_2",
  "059 GPe-SI Sox6 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0923":[
  "0923 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0924":[
  "0924 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0925":[
  "0925 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0926":[
  "0926 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0927":[
  "0927 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0928":[
  "0928 PAL-STR Gaba-Chol_1",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0929":[
  "0929 PAL-STR Gaba-Chol_2",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0930":[
  "0930 PAL-STR Gaba-Chol_2",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0931":[
  "0931 PAL-STR Gaba-Chol_2",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0932":[
  "0932 PAL-STR Gaba-Chol_2",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0933":[
  "0933 PAL-STR Gaba-Chol_2",
  "058 PAL-STR Gaba-Chol",
  "Chol"
 ],
 "CS20230722_CLUS_0934":[
  "0934 PAL-STR Gaba-Chol_3",
  "058 PAL-STR Gaba-Chol",
  "GABA"
 ],
 "CS20230722_CLUS_0935":[
  "0935 PAL-STR Gaba-Chol_3",
  "058 PAL-STR Gaba-Chol",
  "GABA"
 ],
 "CS20230722_CLUS_0936":[
  "0936 PAL-STR Gaba-Chol_3",
  "058 PAL-STR Gaba-Chol",
  "GABA"
 ],
 "CS20230722_CLUS_0937":[
  "0937 PAL-STR Gaba-Chol_3",
  "058 PAL-STR Gaba-Chol",
  "GABA"
 ],
 "CS20230722_CLUS_0938":[
  "0938 PAL-STR Gaba-Chol_3",
  "058 PAL-STR Gaba-Chol",
  "GABA"
 ],
 "CS20230722_CLUS_0939":[
  "0939 OT D3 Folh1 Gaba_1",
  "060 OT D3 Folh1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0940":[
  "0940 OT D3 Folh1 Gaba_2",
  "060 OT D3 Folh1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0941":[
  "0941 OT D3 Folh1 Gaba_3",
  "060 OT D3 Folh1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0942":[
  "0942 OT D3 Folh1 Gaba_3",
  "060 OT D3 Folh1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0943":[
  "0943 STR D1 Gaba_1",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0944":[
  "0944 STR D1 Gaba_1",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0945":[
  "0945 STR D1 Gaba_1",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0946":[
  "0946 STR D1 Gaba_1",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0947":[
  "0947 STR D1 Gaba_1",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0948":[
  "0948 STR D1 Gaba_2",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0949":[
  "0949 STR D1 Gaba_2",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0950":[
  "0950 STR D1 Gaba_3",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0955":[
  "0955 STR D1 Gaba_5",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0956":[
  "0956 STR D1 Gaba_5",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0957":[
  "0957 STR D1 Gaba_5",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0958":[
  "0958 STR D1 Gaba_6",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0959":[
  "0959 STR D1 Gaba_6",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0960":[
  "0960 STR D1 Gaba_7",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0961":[
  "0961 STR D1 Gaba_8",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0962":[
  "0962 STR D1 Gaba_8",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0963":[
  "0963 STR D1 Gaba_8",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0964":[
  "0964 STR D1 Gaba_9",
  "061 STR D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0965":[
  "0965 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0966":[
  "0966 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0968":[
  "0968 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0969":[
  "0969 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0970":[
  "0970 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0971":[
  "0971 STR D2 Gaba_1",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0972":[
  "0972 STR D2 Gaba_2",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0974":[
  "0974 STR D2 Gaba_2",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0975":[
  "0975 STR D2 Gaba_2",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0976":[
  "0976 STR D2 Gaba_2",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0977":[
  "0977 STR D2 Gaba_2",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0978":[
  "0978 STR D2 Gaba_3",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0979":[
  "0979 STR D2 Gaba_4",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0980":[
  "0980 STR D2 Gaba_4",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0981":[
  "0981 STR D2 Gaba_4",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0983":[
  "0983 STR D2 Gaba_5",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0984":[
  "0984 STR D2 Gaba_5",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0985":[
  "0985 STR D2 Gaba_5",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0986":[
  "0986 STR D2 Gaba_6",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0987":[
  "0987 STR D2 Gaba_6",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0988":[
  "0988 STR D2 Gaba_6",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0989":[
  "0989 STR D2 Gaba_7",
  "062 STR D2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0990":[
  "0990 STR D1 Sema5a Gaba_1",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0991":[
  "0991 STR D1 Sema5a Gaba_1",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0992":[
  "0992 STR D1 Sema5a Gaba_2",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0993":[
  "0993 STR D1 Sema5a Gaba_2",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0995":[
  "0995 STR D1 Sema5a Gaba_2",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0996":[
  "0996 STR D1 Sema5a Gaba_2",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0997":[
  "0997 STR D1 Sema5a Gaba_3",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0998":[
  "0998 STR D1 Sema5a Gaba_3",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_0999":[
  "0999 STR D1 Sema5a Gaba_4",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1000":[
  "1000 STR D1 Sema5a Gaba_4",
  "063 STR D1 Sema5a Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1001":[
  "1001 STR-PAL Chst9 Gaba_1",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1002":[
  "1002 STR-PAL Chst9 Gaba_1",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1003":[
  "1003 STR-PAL Chst9 Gaba_1",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1004":[
  "1004 STR-PAL Chst9 Gaba_2",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1005":[
  "1005 STR-PAL Chst9 Gaba_2",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1006":[
  "1006 STR-PAL Chst9 Gaba_2",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1007":[
  "1007 STR-PAL Chst9 Gaba_2",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1008":[
  "1008 STR-PAL Chst9 Gaba_3",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1009":[
  "1009 STR-PAL Chst9 Gaba_3",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1010":[
  "1010 STR-PAL Chst9 Gaba_3",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1011":[
  "1011 STR-PAL Chst9 Gaba_4",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1012":[
  "1012 STR-PAL Chst9 Gaba_4",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1013":[
  "1013 STR-PAL Chst9 Gaba_5",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1014":[
  "1014 STR-PAL Chst9 Gaba_5",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1015":[
  "1015 STR-PAL Chst9 Gaba_5",
  "064 STR-PAL Chst9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1016":[
  "1016 IA Mgp Gaba_1",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1017":[
  "1017 IA Mgp Gaba_1",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1018":[
  "1018 IA Mgp Gaba_1",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1019":[
  "1019 IA Mgp Gaba_2",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1020":[
  "1020 IA Mgp Gaba_2",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1022":[
  "1022 IA Mgp Gaba_3",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1023":[
  "1023 IA Mgp Gaba_3",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1025":[
  "1025 IA Mgp Gaba_5",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1026":[
  "1026 IA Mgp Gaba_5",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1027":[
  "1027 IA Mgp Gaba_5",
  "065 IA Mgp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1029":[
  "1029 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1030":[
  "1030 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1031":[
  "1031 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1032":[
  "1032 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1033":[
  "1033 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1035":[
  "1035 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1037":[
  "1037 NDB-SI-ant Prdm12 Gaba_1",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1038":[
  "1038 NDB-SI-ant Prdm12 Gaba_2",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1039":[
  "1039 NDB-SI-ant Prdm12 Gaba_3",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1040":[
  "1040 NDB-SI-ant Prdm12 Gaba_3",
  "066 NDB-SI-ant Prdm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1044":[
  "1044 LSX Sall3 Pax6 Gaba_2",
  "067 LSX Sall3 Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1069":[
  "1069 LSX Otx2 Gaba_5",
  "068 LSX Otx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1088":[
  "1088 LSX Nkx2-1 Gaba_3",
  "069 LSX Nkx2-1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1092":[
  "1092 LSX Nkx2-1 Gaba_3",
  "069 LSX Nkx2-1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1094":[
  "1094 LSX Nkx2-1 Gaba_4",
  "069 LSX Nkx2-1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1096":[
  "1096 LSX Nkx2-1 Gaba_4",
  "069 LSX Nkx2-1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1108":[
  "1108 LSX Nkx2-1 Gaba_8",
  "069 LSX Nkx2-1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1115":[
  "1115 LSX Prdm12 Slit2 Gaba_1",
  "070 LSX Prdm12 Slit2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1117":[
  "1117 LSX Prdm12 Slit2 Gaba_1",
  "070 LSX Prdm12 Slit2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1126":[
  "1126 LSX Prdm12 Slit2 Gaba_2",
  "070 LSX Prdm12 Slit2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1137":[
  "1137 LSX Prdm12 Slit2 Gaba_4",
  "070 LSX Prdm12 Slit2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1144":[
  "1144 LSX Prdm12 Slit2 Gaba_6",
  "070 LSX Prdm12 Slit2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1190":[
  "1190 MEA-BST Sox6 Gaba_1",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1198":[
  "1198 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1200":[
  "1200 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1201":[
  "1201 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1202":[
  "1202 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1203":[
  "1203 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1204":[
  "1204 MEA-BST Sox6 Gaba_3",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1210":[
  "1210 MEA-BST Sox6 Gaba_4",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1213":[
  "1213 MEA-BST Sox6 Gaba_5",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1219":[
  "1219 MEA-BST Sox6 Gaba_6",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1223":[
  "1223 MEA-BST Sox6 Gaba_6",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1226":[
  "1226 MEA-BST Sox6 Gaba_7",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1227":[
  "1227 MEA-BST Sox6 Gaba_7",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1234":[
  "1234 MEA-BST Sox6 Gaba_9",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1236":[
  "1236 MEA-BST Sox6 Gaba_10",
  "073 MEA-BST Sox6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1244":[
  "1244 MEA-BST Lhx6 Sp9 Gaba_2",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1246":[
  "1246 MEA-BST Lhx6 Sp9 Gaba_2",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1247":[
  "1247 MEA-BST Lhx6 Sp9 Gaba_2",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1248":[
  "1248 MEA-BST Lhx6 Sp9 Gaba_3",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1249":[
  "1249 MEA-BST Lhx6 Sp9 Gaba_3",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1251":[
  "1251 MEA-BST Lhx6 Sp9 Gaba_3",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1258":[
  "1258 MEA-BST Lhx6 Sp9 Gaba_5",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1260":[
  "1260 MEA-BST Lhx6 Sp9 Gaba_5",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1261":[
  "1261 MEA-BST Lhx6 Sp9 Gaba_6",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1262":[
  "1262 MEA-BST Lhx6 Sp9 Gaba_6",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1265":[
  "1265 MEA-BST Lhx6 Sp9 Gaba_7",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1266":[
  "1266 MEA-BST Lhx6 Sp9 Gaba_7",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1267":[
  "1267 MEA-BST Lhx6 Sp9 Gaba_7",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1268":[
  "1268 MEA-BST Lhx6 Sp9 Gaba_7",
  "074 MEA-BST Lhx6 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1274":[
  "1274 MEA-BST Lhx6 Nr2e1 Gaba_2",
  "075 MEA-BST Lhx6 Nr2e1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1279":[
  "1279 MEA-BST Lhx6 Nr2e1 Gaba_2",
  "075 MEA-BST Lhx6 Nr2e1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1280":[
  "1280 MEA-BST Lhx6 Nr2e1 Gaba_3",
  "075 MEA-BST Lhx6 Nr2e1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1283":[
  "1283 MEA-BST Lhx6 Nfib Gaba_1",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1288":[
  "1288 MEA-BST Lhx6 Nfib Gaba_1",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1289":[
  "1289 MEA-BST Lhx6 Nfib Gaba_2",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1294":[
  "1294 MEA-BST Lhx6 Nfib Gaba_2",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1301":[
  "1301 MEA-BST Lhx6 Nfib Gaba_4",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1302":[
  "1302 MEA-BST Lhx6 Nfib Gaba_4",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1304":[
  "1304 MEA-BST Lhx6 Nfib Gaba_5",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1305":[
  "1305 MEA-BST Lhx6 Nfib Gaba_5",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1306":[
  "1306 MEA-BST Lhx6 Nfib Gaba_5",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1307":[
  "1307 MEA-BST Lhx6 Nfib Gaba_5",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1309":[
  "1309 MEA-BST Lhx6 Nfib Gaba_5",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1312":[
  "1312 MEA-BST Lhx6 Nfib Gaba_6",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1313":[
  "1313 MEA-BST Lhx6 Nfib Gaba_6",
  "076 MEA-BST Lhx6 Nfib Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1315":[
  "1315 CEA-BST Gal Avp Gaba_1",
  "077 CEA-BST Gal Avp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1316":[
  "1316 CEA-BST Gal Avp Gaba_1",
  "077 CEA-BST Gal Avp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1317":[
  "1317 SI-MA-ACB Ebf1 Bnc2 Gaba_1",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1318":[
  "1318 SI-MA-ACB Ebf1 Bnc2 Gaba_1",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1319":[
  "1319 SI-MA-ACB Ebf1 Bnc2 Gaba_1",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1320":[
  "1320 SI-MA-ACB Ebf1 Bnc2 Gaba_2",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1321":[
  "1321 SI-MA-ACB Ebf1 Bnc2 Gaba_2",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1322":[
  "1322 SI-MA-ACB Ebf1 Bnc2 Gaba_2",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1323":[
  "1323 SI-MA-ACB Ebf1 Bnc2 Gaba_2",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1324":[
  "1324 SI-MA-ACB Ebf1 Bnc2 Gaba_3",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1325":[
  "1325 SI-MA-ACB Ebf1 Bnc2 Gaba_3",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1326":[
  "1326 SI-MA-ACB Ebf1 Bnc2 Gaba_3",
  "078 SI-MA-ACB Ebf1 Bnc2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1327":[
  "1327 CEA-BST Six3 Cyp26b1 Gaba_1",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1328":[
  "1328 CEA-BST Six3 Cyp26b1 Gaba_1",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1329":[
  "1329 CEA-BST Six3 Cyp26b1 Gaba_1",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1330":[
  "1330 CEA-BST Six3 Cyp26b1 Gaba_1",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1332":[
  "1332 CEA-BST Six3 Cyp26b1 Gaba_2",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1334":[
  "1334 CEA-BST Six3 Cyp26b1 Gaba_2",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1335":[
  "1335 CEA-BST Six3 Cyp26b1 Gaba_2",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1337":[
  "1337 CEA-BST Six3 Cyp26b1 Gaba_3",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1338":[
  "1338 CEA-BST Six3 Cyp26b1 Gaba_3",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1339":[
  "1339 CEA-BST Six3 Cyp26b1 Gaba_3",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1344":[
  "1344 CEA-BST Six3 Cyp26b1 Gaba_5",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1345":[
  "1345 CEA-BST Six3 Cyp26b1 Gaba_5",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1346":[
  "1346 CEA-BST Six3 Cyp26b1 Gaba_6",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1347":[
  "1347 CEA-BST Six3 Cyp26b1 Gaba_6",
  "079 CEA-BST Six3 Cyp26b1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1348":[
  "1348 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1349":[
  "1349 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1350":[
  "1350 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1351":[
  "1351 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1352":[
  "1352 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1353":[
  "1353 CEA-AAA-BST Six3 Sp9 Gaba_1",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1354":[
  "1354 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1355":[
  "1355 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1356":[
  "1356 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1357":[
  "1357 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1358":[
  "1358 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1359":[
  "1359 CEA-AAA-BST Six3 Sp9 Gaba_2",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1360":[
  "1360 CEA-AAA-BST Six3 Sp9 Gaba_3",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1361":[
  "1361 CEA-AAA-BST Six3 Sp9 Gaba_3",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1362":[
  "1362 CEA-AAA-BST Six3 Sp9 Gaba_3",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1363":[
  "1363 CEA-AAA-BST Six3 Sp9 Gaba_4",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1364":[
  "1364 CEA-AAA-BST Six3 Sp9 Gaba_4",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1365":[
  "1365 CEA-AAA-BST Six3 Sp9 Gaba_4",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1366":[
  "1366 CEA-AAA-BST Six3 Sp9 Gaba_4",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1367":[
  "1367 CEA-AAA-BST Six3 Sp9 Gaba_4",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1369":[
  "1369 CEA-AAA-BST Six3 Sp9 Gaba_6",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1370":[
  "1370 CEA-AAA-BST Six3 Sp9 Gaba_7",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1371":[
  "1371 CEA-AAA-BST Six3 Sp9 Gaba_8",
  "080 CEA-AAA-BST Six3 Sp9 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1373":[
  "1373 ACB-BST-FS D1 Gaba_1",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1374":[
  "1374 ACB-BST-FS D1 Gaba_1",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1375":[
  "1375 ACB-BST-FS D1 Gaba_1",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1376":[
  "1376 ACB-BST-FS D1 Gaba_2",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1377":[
  "1377 ACB-BST-FS D1 Gaba_2",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1378":[
  "1378 ACB-BST-FS D1 Gaba_2",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1379":[
  "1379 ACB-BST-FS D1 Gaba_2",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1380":[
  "1380 ACB-BST-FS D1 Gaba_3",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1381":[
  "1381 ACB-BST-FS D1 Gaba_3",
  "081 ACB-BST-FS D1 Gaba",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_1382":[
  "1382 ACB-BST-FS D1 Gaba_3",
  "081 ACB-BST-FS D1 Gaba",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_1383":[
  "1383 ACB-BST-FS D1 Gaba_3",
  "081 ACB-BST-FS D1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1384":[
  "1384 CEA-BST Ebf1 Pdyn Gaba_1",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1386":[
  "1386 CEA-BST Ebf1 Pdyn Gaba_1",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1387":[
  "1387 CEA-BST Ebf1 Pdyn Gaba_2",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1388":[
  "1388 CEA-BST Ebf1 Pdyn Gaba_2",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1389":[
  "1389 CEA-BST Ebf1 Pdyn Gaba_2",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1390":[
  "1390 CEA-BST Ebf1 Pdyn Gaba_3",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1391":[
  "1391 CEA-BST Ebf1 Pdyn Gaba_3",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1393":[
  "1393 CEA-BST Ebf1 Pdyn Gaba_3",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1396":[
  "1396 CEA-BST Ebf1 Pdyn Gaba_4",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1397":[
  "1397 CEA-BST Ebf1 Pdyn Gaba_4",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1402":[
  "1402 CEA-BST Ebf1 Pdyn Gaba_6",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1404":[
  "1404 CEA-BST Ebf1 Pdyn Gaba_7",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1405":[
  "1405 CEA-BST Ebf1 Pdyn Gaba_8",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1406":[
  "1406 CEA-BST Ebf1 Pdyn Gaba_8",
  "082 CEA-BST Ebf1 Pdyn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1407":[
  "1407 CEA-BST Rai14 Pdyn Crh Gaba_1",
  "083 CEA-BST Rai14 Pdyn Crh Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1408":[
  "1408 CEA-BST Rai14 Pdyn Crh Gaba_1",
  "083 CEA-BST Rai14 Pdyn Crh Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1409":[
  "1409 CEA-BST Rai14 Pdyn Crh Gaba_2",
  "083 CEA-BST Rai14 Pdyn Crh Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1410":[
  "1410 CEA-BST Rai14 Pdyn Crh Gaba_2",
  "083 CEA-BST Rai14 Pdyn Crh Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1411":[
  "1411 BST-SI-AAA Six3 Slc22a3 Gaba_1",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1412":[
  "1412 BST-SI-AAA Six3 Slc22a3 Gaba_1",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1413":[
  "1413 BST-SI-AAA Six3 Slc22a3 Gaba_1",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1414":[
  "1414 BST-SI-AAA Six3 Slc22a3 Gaba_2",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1415":[
  "1415 BST-SI-AAA Six3 Slc22a3 Gaba_2",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1416":[
  "1416 BST-SI-AAA Six3 Slc22a3 Gaba_2",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1417":[
  "1417 BST-SI-AAA Six3 Slc22a3 Gaba_2",
  "084 BST-SI-AAA Six3 Slc22a3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1418":[
  "1418 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1419":[
  "1419 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1420":[
  "1420 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1421":[
  "1421 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1422":[
  "1422 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1423":[
  "1423 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1424":[
  "1424 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1425":[
  "1425 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1426":[
  "1426 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1427":[
  "1427 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1428":[
  "1428 SI-MPO-LPO Lhx8 Gaba_1",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1429":[
  "1429 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1430":[
  "1430 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1431":[
  "1431 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1432":[
  "1432 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1433":[
  "1433 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1434":[
  "1434 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1435":[
  "1435 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1436":[
  "1436 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1437":[
  "1437 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1438":[
  "1438 SI-MPO-LPO Lhx8 Gaba_2",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1439":[
  "1439 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1440":[
  "1440 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1441":[
  "1441 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1442":[
  "1442 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1443":[
  "1443 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1445":[
  "1445 SI-MPO-LPO Lhx8 Gaba_3",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1446":[
  "1446 SI-MPO-LPO Lhx8 Gaba_4",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1447":[
  "1447 SI-MPO-LPO Lhx8 Gaba_4",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1448":[
  "1448 SI-MPO-LPO Lhx8 Gaba_4",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1449":[
  "1449 SI-MPO-LPO Lhx8 Gaba_4",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1450":[
  "1450 SI-MPO-LPO Lhx8 Gaba_4",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1451":[
  "1451 SI-MPO-LPO Lhx8 Gaba_5",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1452":[
  "1452 SI-MPO-LPO Lhx8 Gaba_5",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_1453":[
  "1453 SI-MPO-LPO Lhx8 Gaba_5",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1454":[
  "1454 SI-MPO-LPO Lhx8 Gaba_5",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1455":[
  "1455 SI-MPO-LPO Lhx8 Gaba_5",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1456":[
  "1456 SI-MPO-LPO Lhx8 Gaba_6",
  "085 SI-MPO-LPO Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1457":[
  "1457 MPO-ADP Lhx8 Gaba_1",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1458":[
  "1458 MPO-ADP Lhx8 Gaba_1",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1459":[
  "1459 MPO-ADP Lhx8 Gaba_1",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1460":[
  "1460 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1461":[
  "1461 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1462":[
  "1462 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1463":[
  "1463 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1464":[
  "1464 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1465":[
  "1465 MPO-ADP Lhx8 Gaba_2",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1466":[
  "1466 MPO-ADP Lhx8 Gaba_3",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1467":[
  "1467 MPO-ADP Lhx8 Gaba_3",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1468":[
  "1468 MPO-ADP Lhx8 Gaba_3",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1470":[
  "1470 MPO-ADP Lhx8 Gaba_3",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1471":[
  "1471 MPO-ADP Lhx8 Gaba_3",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1472":[
  "1472 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1473":[
  "1473 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1474":[
  "1474 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1475":[
  "1475 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1476":[
  "1476 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1477":[
  "1477 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1478":[
  "1478 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1479":[
  "1479 MPO-ADP Lhx8 Gaba_4",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1480":[
  "1480 MPO-ADP Lhx8 Gaba_5",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1481":[
  "1481 MPO-ADP Lhx8 Gaba_5",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1482":[
  "1482 MPO-ADP Lhx8 Gaba_5",
  "086 MPO-ADP Lhx8 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1483":[
  "1483 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_1",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1485":[
  "1485 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_1",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1486":[
  "1486 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_1",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1487":[
  "1487 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_1",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1488":[
  "1488 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_1",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1489":[
  "1489 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_2",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1490":[
  "1490 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_2",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1491":[
  "1491 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_2",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1492":[
  "1492 MPN-MPO-LPO Lhx6 Zfhx3 Gaba_2",
  "087 MPN-MPO-LPO Lhx6 Zfhx3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1493":[
  "1493 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1494":[
  "1494 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1495":[
  "1495 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1496":[
  "1496 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1497":[
  "1497 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1498":[
  "1498 BST Tac2 Gaba_1",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1499":[
  "1499 BST Tac2 Gaba_2",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1500":[
  "1500 BST Tac2 Gaba_2",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1501":[
  "1501 BST Tac2 Gaba_2",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1502":[
  "1502 BST Tac2 Gaba_2",
  "088 BST Tac2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1505":[
  "1505 PVR Six3 Sox3 Gaba_1",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1506":[
  "1506 PVR Six3 Sox3 Gaba_1",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1509":[
  "1509 PVR Six3 Sox3 Gaba_2",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1515":[
  "1515 PVR Six3 Sox3 Gaba_4",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1516":[
  "1516 PVR Six3 Sox3 Gaba_4",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1517":[
  "1517 PVR Six3 Sox3 Gaba_4",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1518":[
  "1518 PVR Six3 Sox3 Gaba_4",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1519":[
  "1519 PVR Six3 Sox3 Gaba_4",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1520":[
  "1520 PVR Six3 Sox3 Gaba_5",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1521":[
  "1521 PVR Six3 Sox3 Gaba_5",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1522":[
  "1522 PVR Six3 Sox3 Gaba_5",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1523":[
  "1523 PVR Six3 Sox3 Gaba_6",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1525":[
  "1525 PVR Six3 Sox3 Gaba_7",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1526":[
  "1526 PVR Six3 Sox3 Gaba_7",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1528":[
  "1528 PVR Six3 Sox3 Gaba_8",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1530":[
  "1530 PVR Six3 Sox3 Gaba_8",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1531":[
  "1531 PVR Six3 Sox3 Gaba_9",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1533":[
  "1533 PVR Six3 Sox3 Gaba_9",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1535":[
  "1535 PVR Six3 Sox3 Gaba_9",
  "089 PVR Six3 Sox3 Gaba",
  "Dopa"
 ],
 "CS20230722_CLUS_1536":[
  "1536 PVR Six3 Sox3 Gaba_9",
  "089 PVR Six3 Sox3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1540":[
  "1540 BST-MPN Six3 Nrgn Gaba_2",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1546":[
  "1546 BST-MPN Six3 Nrgn Gaba_3",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1548":[
  "1548 BST-MPN Six3 Nrgn Gaba_4",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1551":[
  "1551 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1552":[
  "1552 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1553":[
  "1553 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1554":[
  "1554 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1555":[
  "1555 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1556":[
  "1556 BST-MPN Six3 Nrgn Gaba_5",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1558":[
  "1558 BST-MPN Six3 Nrgn Gaba_6",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1559":[
  "1559 BST-MPN Six3 Nrgn Gaba_6",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1563":[
  "1563 BST-MPN Six3 Nrgn Gaba_6",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1567":[
  "1567 BST-MPN Six3 Nrgn Gaba_7",
  "090 BST-MPN Six3 Nrgn Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1634":[
  "1634 PVHd-SBPV Six3 Prox1 Gaba_2",
  "097 PVHd-SBPV Six3 Prox1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1637":[
  "1637 PVHd-SBPV Six3 Prox1 Gaba_2",
  "097 PVHd-SBPV Six3 Prox1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1641":[
  "1641 PVHd-SBPV Six3 Prox1 Gaba_3",
  "097 PVHd-SBPV Six3 Prox1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1648":[
  "1648 AHN-SBPV-PVHd Pdrm12 Gaba_1",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1650":[
  "1650 AHN-SBPV-PVHd Pdrm12 Gaba_1",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1651":[
  "1651 AHN-SBPV-PVHd Pdrm12 Gaba_2",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1658":[
  "1658 AHN-SBPV-PVHd Pdrm12 Gaba_3",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1659":[
  "1659 AHN-SBPV-PVHd Pdrm12 Gaba_3",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1661":[
  "1661 AHN-SBPV-PVHd Pdrm12 Gaba_3",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1662":[
  "1662 AHN-SBPV-PVHd Pdrm12 Gaba_3",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1667":[
  "1667 AHN-SBPV-PVHd Pdrm12 Gaba_4",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1675":[
  "1675 AHN-SBPV-PVHd Pdrm12 Gaba_6",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1679":[
  "1679 AHN-SBPV-PVHd Pdrm12 Gaba_7",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1680":[
  "1680 AHN-SBPV-PVHd Pdrm12 Gaba_7",
  "098 AHN-SBPV-PVHd Pdrm12 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1690":[
  "1690 SBPV-PVa Six6 Satb2 Gaba_2",
  "099 SBPV-PVa Six6 Satb2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1693":[
  "1693 SBPV-PVa Six6 Satb2 Gaba_2",
  "099 SBPV-PVa Six6 Satb2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1702":[
  "1702 AHN Onecut3 Gaba_1",
  "100 AHN Onecut3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1711":[
  "1711 AHN Onecut3 Gaba_3",
  "100 AHN Onecut3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1712":[
  "1712 AHN Onecut3 Gaba_3",
  "100 AHN Onecut3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1713":[
  "1713 AHN Onecut3 Gaba_3",
  "100 AHN Onecut3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1717":[
  "1717 ZI Pax6 Gaba_1",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1718":[
  "1718 ZI Pax6 Gaba_1",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1726":[
  "1726 ZI Pax6 Gaba_2",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1728":[
  "1728 ZI Pax6 Gaba_2",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1733":[
  "1733 ZI Pax6 Gaba_3",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1736":[
  "1736 ZI Pax6 Gaba_3",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1737":[
  "1737 ZI Pax6 Gaba_3",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1743":[
  "1743 ZI Pax6 Gaba_4",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1749":[
  "1749 ZI Pax6 Gaba_5",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1750":[
  "1750 ZI Pax6 Gaba_5",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1756":[
  "1756 ZI Pax6 Gaba_6",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1759":[
  "1759 ZI Pax6 Gaba_7",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1779":[
  "1779 ZI Pax6 Gaba_10",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1780":[
  "1780 ZI Pax6 Gaba_10",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1781":[
  "1781 ZI Pax6 Gaba_10",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1782":[
  "1782 ZI Pax6 Gaba_11",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1784":[
  "1784 ZI Pax6 Gaba_11",
  "101 ZI Pax6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1817":[
  "1817 PVHd-DMH Lhx6 Gaba_1",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1819":[
  "1819 PVHd-DMH Lhx6 Gaba_1",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1820":[
  "1820 PVHd-DMH Lhx6 Gaba_1",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1822":[
  "1822 PVHd-DMH Lhx6 Gaba_2",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1827":[
  "1827 PVHd-DMH Lhx6 Gaba_2",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1828":[
  "1828 PVHd-DMH Lhx6 Gaba_2",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1829":[
  "1829 PVHd-DMH Lhx6 Gaba_2",
  "103 PVHd-DMH Lhx6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1847":[
  "1847 TU-ARH Otp Six6 Gaba_2",
  "104 TU-ARH Otp Six6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1852":[
  "1852 TU-ARH Otp Six6 Gaba_2",
  "104 TU-ARH Otp Six6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1855":[
  "1855 TU-ARH Otp Six6 Gaba_3",
  "104 TU-ARH Otp Six6 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1870":[
  "1870 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1871":[
  "1871 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1872":[
  "1872 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1873":[
  "1873 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1874":[
  "1874 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1876":[
  "1876 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1877":[
  "1877 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1879":[
  "1879 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1880":[
  "1880 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1881":[
  "1881 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1882":[
  "1882 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1883":[
  "1883 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1884":[
  "1884 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1885":[
  "1885 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1886":[
  "1886 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1887":[
  "1887 PVpo-VMPO-MPN Hmx2 Gaba_1",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1889":[
  "1889 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1890":[
  "1890 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1892":[
  "1892 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1893":[
  "1893 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1896":[
  "1896 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1897":[
  "1897 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1898":[
  "1898 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1899":[
  "1899 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1900":[
  "1900 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1901":[
  "1901 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1902":[
  "1902 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1903":[
  "1903 PVpo-VMPO-MPN Hmx2 Gaba_2",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1905":[
  "1905 PVpo-VMPO-MPN Hmx2 Gaba_3",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "Dopa"
 ],
 "CS20230722_CLUS_1911":[
  "1911 PVpo-VMPO-MPN Hmx2 Gaba_4",
  "106 PVpo-VMPO-MPN Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1929":[
  "1929 DMH Hmx2 Gaba_2",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1932":[
  "1932 DMH Hmx2 Gaba_2",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1934":[
  "1934 DMH Hmx2 Gaba_2",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1943":[
  "1943 DMH Hmx2 Gaba_3",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1945":[
  "1945 DMH Hmx2 Gaba_3",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1956":[
  "1956 DMH Hmx2 Gaba_5",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1958":[
  "1958 DMH Hmx2 Gaba_6",
  "107 DMH Hmx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_1980":[
  "1980 LGv-ZI Otx2 Gaba_4",
  "109 LGv-ZI Otx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_2006":[
  "2006 MEA-COA-BMA Ccdc42 Glut_3",
  "113 MEA-COA-BMA Ccdc42 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2015":[
  "2015 COAa-PAA-MEA Barhl2 Glut_1",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2026":[
  "2026 COAa-PAA-MEA Barhl2 Glut_2",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2032":[
  "2032 COAa-PAA-MEA Barhl2 Glut_4",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2034":[
  "2034 COAa-PAA-MEA Barhl2 Glut_4",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2039":[
  "2039 COAa-PAA-MEA Barhl2 Glut_6",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2042":[
  "2042 COAa-PAA-MEA Barhl2 Glut_7",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2047":[
  "2047 COAa-PAA-MEA Barhl2 Glut_7",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2049":[
  "2049 COAa-PAA-MEA Barhl2 Glut_8",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2050":[
  "2050 COAa-PAA-MEA Barhl2 Glut_8",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2051":[
  "2051 COAa-PAA-MEA Barhl2 Glut_8",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2052":[
  "2052 COAa-PAA-MEA Barhl2 Glut_8",
  "114 COAa-PAA-MEA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2054":[
  "2054 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2056":[
  "2056 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2062":[
  "2062 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2064":[
  "2064 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2065":[
  "2065 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2067":[
  "2067 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2068":[
  "2068 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2070":[
  "2070 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2071":[
  "2071 MS-SF Bsx Glut_1",
  "115 MS-SF Bsx Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_2073":[
  "2073 AVPV-MEPO-SFO Tbr1 Glut_1",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2074":[
  "2074 AVPV-MEPO-SFO Tbr1 Glut_1",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2077":[
  "2077 AVPV-MEPO-SFO Tbr1 Glut_1",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2079":[
  "2079 AVPV-MEPO-SFO Tbr1 Glut_2",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2080":[
  "2080 AVPV-MEPO-SFO Tbr1 Glut_2",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2083":[
  "2083 AVPV-MEPO-SFO Tbr1 Glut_2",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2085":[
  "2085 AVPV-MEPO-SFO Tbr1 Glut_3",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2092":[
  "2092 AVPV-MEPO-SFO Tbr1 Glut_4",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2095":[
  "2095 AVPV-MEPO-SFO Tbr1 Glut_4",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2097":[
  "2097 AVPV-MEPO-SFO Tbr1 Glut_5",
  "116 AVPV-MEPO-SFO Tbr1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2099":[
  "2099 LHA Barhl2 Glut_1",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2100":[
  "2100 LHA Barhl2 Glut_1",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2101":[
  "2101 LHA Barhl2 Glut_1",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2102":[
  "2102 LHA Barhl2 Glut_1",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2104":[
  "2104 LHA Barhl2 Glut_1",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2112":[
  "2112 LHA Barhl2 Glut_3",
  "117 LHA Barhl2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2114":[
  "2114 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2115":[
  "2115 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2116":[
  "2116 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2117":[
  "2117 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2118":[
  "2118 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2120":[
  "2120 ADP-MPO Trp73 Glut_1",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2122":[
  "2122 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2123":[
  "2123 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2124":[
  "2124 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2125":[
  "2125 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2126":[
  "2126 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2127":[
  "2127 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2128":[
  "2128 ADP-MPO Trp73 Glut_2",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2129":[
  "2129 ADP-MPO Trp73 Glut_3",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2130":[
  "2130 ADP-MPO Trp73 Glut_3",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2131":[
  "2131 ADP-MPO Trp73 Glut_3",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2132":[
  "2132 ADP-MPO Trp73 Glut_3",
  "118 ADP-MPO Trp73 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2133":[
  "2133 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2134":[
  "2134 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2135":[
  "2135 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2136":[
  "2136 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2137":[
  "2137 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2138":[
  "2138 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2139":[
  "2139 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2140":[
  "2140 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2141":[
  "2141 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2142":[
  "2142 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2143":[
  "2143 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2144":[
  "2144 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2145":[
  "2145 SI-MA-LPO-LHA Skor1 Glut_1",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2146":[
  "2146 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2147":[
  "2147 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2148":[
  "2148 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2149":[
  "2149 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2150":[
  "2150 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2151":[
  "2151 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2152":[
  "2152 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2153":[
  "2153 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2154":[
  "2154 SI-MA-LPO-LHA Skor1 Glut_2",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2155":[
  "2155 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2156":[
  "2156 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2157":[
  "2157 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2158":[
  "2158 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2159":[
  "2159 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2160":[
  "2160 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_2161":[
  "2161 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_2162":[
  "2162 SI-MA-LPO-LHA Skor1 Glut_3",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2163":[
  "2163 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2164":[
  "2164 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2165":[
  "2165 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2166":[
  "2166 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2167":[
  "2167 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2168":[
  "2168 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2169":[
  "2169 SI-MA-LPO-LHA Skor1 Glut_4",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2170":[
  "2170 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2171":[
  "2171 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2172":[
  "2172 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2173":[
  "2173 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2174":[
  "2174 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2175":[
  "2175 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2176":[
  "2176 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2177":[
  "2177 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2178":[
  "2178 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2179":[
  "2179 SI-MA-LPO-LHA Skor1 Glut_5",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2180":[
  "2180 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2182":[
  "2182 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2183":[
  "2183 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2185":[
  "2185 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2186":[
  "2186 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2187":[
  "2187 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2188":[
  "2188 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2189":[
  "2189 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2190":[
  "2190 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2192":[
  "2192 SI-MA-LPO-LHA Skor1 Glut_6",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2193":[
  "2193 SI-MA-LPO-LHA Skor1 Glut_7",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2194":[
  "2194 SI-MA-LPO-LHA Skor1 Glut_7",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2195":[
  "2195 SI-MA-LPO-LHA Skor1 Glut_7",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2196":[
  "2196 SI-MA-LPO-LHA Skor1 Glut_7",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2197":[
  "2197 SI-MA-LPO-LHA Skor1 Glut_7",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2198":[
  "2198 SI-MA-LPO-LHA Skor1 Glut_8",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2199":[
  "2199 SI-MA-LPO-LHA Skor1 Glut_8",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2200":[
  "2200 SI-MA-LPO-LHA Skor1 Glut_8",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2201":[
  "2201 SI-MA-LPO-LHA Skor1 Glut_8",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2202":[
  "2202 SI-MA-LPO-LHA Skor1 Glut_8",
  "119 SI-MA-LPO-LHA Skor1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2208":[
  "2208 MEA-BST Otp Zic2 Glut_1",
  "121 MEA-BST Otp Zic2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2210":[
  "2210 MEA-BST Otp Zic2 Glut_1",
  "121 MEA-BST Otp Zic2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2211":[
  "2211 MEA-BST Otp Zic2 Glut_1",
  "121 MEA-BST Otp Zic2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2220":[
  "2220 LHA-MEA Otp Glut_1",
  "122 LHA-MEA Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2221":[
  "2221 LHA-MEA Otp Glut_1",
  "122 LHA-MEA Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2222":[
  "2222 LHA-MEA Otp Glut_1",
  "122 LHA-MEA Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2223":[
  "2223 LHA-MEA Otp Glut_1",
  "122 LHA-MEA Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2231":[
  "2231 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2232":[
  "2232 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2233":[
  "2233 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2236":[
  "2236 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2238":[
  "2238 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2239":[
  "2239 MPN-MPO-PVpo Hmx2 Glut_1",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2240":[
  "2240 MPN-MPO-PVpo Hmx2 Glut_2",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2241":[
  "2241 MPN-MPO-PVpo Hmx2 Glut_2",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2242":[
  "2242 MPN-MPO-PVpo Hmx2 Glut_2",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2248":[
  "2248 MPN-MPO-PVpo Hmx2 Glut_3",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2249":[
  "2249 MPN-MPO-PVpo Hmx2 Glut_3",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2250":[
  "2250 MPN-MPO-PVpo Hmx2 Glut_3",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2252":[
  "2252 MPN-MPO-PVpo Hmx2 Glut_4",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2253":[
  "2253 MPN-MPO-PVpo Hmx2 Glut_4",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2254":[
  "2254 MPN-MPO-PVpo Hmx2 Glut_4",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2259":[
  "2259 MPN-MPO-PVpo Hmx2 Glut_5",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2261":[
  "2261 MPN-MPO-PVpo Hmx2 Glut_6",
  "124 MPN-MPO-PVpo Hmx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2325":[
  "2325 LHA-AHN-PVH Otp Trh Glut_1",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2326":[
  "2326 LHA-AHN-PVH Otp Trh Glut_1",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_2328":[
  "2328 LHA-AHN-PVH Otp Trh Glut_1",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2329":[
  "2329 LHA-AHN-PVH Otp Trh Glut_1",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2333":[
  "2333 LHA-AHN-PVH Otp Trh Glut_2",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2334":[
  "2334 LHA-AHN-PVH Otp Trh Glut_3",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2335":[
  "2335 LHA-AHN-PVH Otp Trh Glut_3",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2336":[
  "2336 LHA-AHN-PVH Otp Trh Glut_3",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2337":[
  "2337 LHA-AHN-PVH Otp Trh Glut_4",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2338":[
  "2338 LHA-AHN-PVH Otp Trh Glut_4",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2339":[
  "2339 LHA-AHN-PVH Otp Trh Glut_5",
  "131 LHA-AHN-PVH Otp Trh Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_2341":[
  "2341 AHN-RCH-LHA Otp Fezf1 Glut_1",
  "132 AHN-RCH-LHA Otp Fezf1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2343":[
  "2343 AHN-RCH-LHA Otp Fezf1 Glut_1",
  "132 AHN-RCH-LHA Otp Fezf1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2346":[
  "2346 AHN-RCH-LHA Otp Fezf1 Glut_2",
  "132 AHN-RCH-LHA Otp Fezf1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2348":[
  "2348 AHN-RCH-LHA Otp Fezf1 Glut_2",
  "132 AHN-RCH-LHA Otp Fezf1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2373":[
  "2373 PVH-SO-PVa Otp Glut_2",
  "133 PVH-SO-PVa Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2379":[
  "2379 PVH-SO-PVa Otp Glut_4",
  "133 PVH-SO-PVa Otp Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2420":[
  "2420 PH-ant-LHA Otp Bsx Glut_6",
  "134 PH-ant-LHA Otp Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2423":[
  "2423 PH-ant-LHA Otp Bsx Glut_7",
  "134 PH-ant-LHA Otp Bsx Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2450":[
  "2450 STN-PSTN Pitx2 Glut_4",
  "135 STN-PSTN Pitx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2457":[
  "2457 STN-PSTN Pitx2 Glut_6",
  "135 STN-PSTN Pitx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2485":[
  "2485 PH Pitx2 Glut_2",
  "138 PH Pitx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2501":[
  "2501 PH-LHA Foxb1 Glut_1",
  "139 PH-LHA Foxb1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2564":[
  "2564 HY Gnrh1 Glut_1",
  "142 HY Gnrh1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2745":[
  "2745 PRC-PAG Pax6 Glut_3",
  "155 PRC-PAG Pax6 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2750":[
  "2750 PRC-PAG Pax6 Glut_4",
  "155 PRC-PAG Pax6 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2760":[
  "2760 MB-ant-ve Dmrta2 Glut_1",
  "156 MB-ant-ve Dmrta2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2761":[
  "2761 RN Spp1 Glut_1",
  "157 RN Spp1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2845":[
  "2845 APN C1ql2 Glut_1",
  "163 APN C1ql2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2889":[
  "2889 MRN Pou3f1 C1ql4 Glut_1",
  "166 MRN Pou3f1 C1ql4 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2891":[
  "2891 MRN Pou3f1 C1ql4 Glut_2",
  "166 MRN Pou3f1 C1ql4 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2904":[
  "2904 PRC-PAG Tcf7l2 Irx2 Glut_1",
  "167 PRC-PAG Tcf7l2 Irx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2922":[
  "2922 PRC-PAG Tcf7l2 Irx2 Glut_5",
  "167 PRC-PAG Tcf7l2 Irx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2923":[
  "2923 PRC-PAG Tcf7l2 Irx2 Glut_5",
  "167 PRC-PAG Tcf7l2 Irx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2924":[
  "2924 PRC-PAG Tcf7l2 Irx2 Glut_5",
  "167 PRC-PAG Tcf7l2 Irx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2933":[
  "2933 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut_1",
  "168 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2935":[
  "2935 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut_1",
  "168 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2967":[
  "2967 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut_5",
  "168 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_2987":[
  "2987 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut_7",
  "168 SPA-SPFm-SPFp-POL-PIL-PoT Sp9 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3014":[
  "3014 PAG-SC Pou4f1 Zic1 Glut_1",
  "169 PAG-SC Pou4f1 Zic1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3025":[
  "3025 PAG-SC Pou4f1 Zic1 Glut_2",
  "169 PAG-SC Pou4f1 Zic1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3029":[
  "3029 PAG-SC Pou4f1 Zic1 Glut_2",
  "169 PAG-SC Pou4f1 Zic1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3031":[
  "3031 PAG-SC Pou4f1 Zic1 Glut_2",
  "169 PAG-SC Pou4f1 Zic1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3054":[
  "3054 PAG-MRN Tfap2b Glut_1",
  "170 PAG-MRN Tfap2b Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3097":[
  "3097 PAG Pou4f1 Bnc2 Glut_2",
  "171 PAG Pou4f1 Bnc2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3109":[
  "3109 PAG Pou4f1 Ebf2 Glut_2",
  "172 PAG Pou4f1 Ebf2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3152":[
  "3152 PAG Pou4f2 Glut_1",
  "173 PAG Pou4f2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3205":[
  "3205 SC Bnc2 Glut_2",
  "175 SC Bnc2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3225":[
  "3225 SCig Foxb1 Glut_2",
  "176 SCig Foxb1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3249":[
  "3249 SCig-an-PPT Foxb1 Glut_1",
  "177 SCig-an-PPT Foxb1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3310":[
  "3310 IC Tfap2d Maf Glut_4",
  "181 IC Tfap2d Maf Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3311":[
  "3311 IC Tfap2d Maf Glut_4",
  "181 IC Tfap2d Maf Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3337":[
  "3337 CUN-PPN Evx2 Meis2 Glut_2",
  "182 CUN-PPN Evx2 Meis2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3386":[
  "3386 PAG-MRN Rln3 Gaba_1",
  "191 PAG-MRN Rln3 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3393":[
  "3393 PPN-CUN-PCG Otp En1 Gaba_2",
  "192 PPN-CUN-PCG Otp En1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3402":[
  "3402 PPN-CUN-PCG Otp En1 Gaba_3",
  "192 PPN-CUN-PCG Otp En1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3451":[
  "3451 PAG-PPN Pax5 Sox21 Gaba_2",
  "196 PAG-PPN Pax5 Sox21 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3458":[
  "3458 PAG-PPN Pax5 Sox21 Gaba_4",
  "196 PAG-PPN Pax5 Sox21 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3473":[
  "3473 IC Six3 En2 Gaba_1",
  "198 IC Six3 En2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3524":[
  "3524 PAG-MRN-RN Foxa2 Gaba_3",
  "199 PAG-MRN-RN Foxa2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3541":[
  "3541 PAG-ND-PCG Onecut1 Gaba_1",
  "200 PAG-ND-PCG Onecut1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3544":[
  "3544 PAG-ND-PCG Onecut1 Gaba_2",
  "200 PAG-ND-PCG Onecut1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3547":[
  "3547 PAG-ND-PCG Onecut1 Gaba_2",
  "200 PAG-ND-PCG Onecut1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3555":[
  "3555 PAG-ND-PCG Onecut1 Gaba_5",
  "200 PAG-ND-PCG Onecut1 Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_3560":[
  "3560 PAG-RN Nkx2-2 Otx1 Gaba_1",
  "201 PAG-RN Nkx2-2 Otx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3578":[
  "3578 PAG-RN Nkx2-2 Otx1 Gaba_3",
  "201 PAG-RN Nkx2-2 Otx1 Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_3582":[
  "3582 PAG-RN Nkx2-2 Otx1 Gaba_3",
  "201 PAG-RN Nkx2-2 Otx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3594":[
  "3594 PAG-RN Nkx2-2 Otx1 Gaba_6",
  "201 PAG-RN Nkx2-2 Otx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3599":[
  "3599 PRT Tcf7l2 Gaba_1",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3606":[
  "3606 PRT Tcf7l2 Gaba_1",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3614":[
  "3614 PRT Tcf7l2 Gaba_3",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3615":[
  "3615 PRT Tcf7l2 Gaba_3",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3621":[
  "3621 PRT Tcf7l2 Gaba_3",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3629":[
  "3629 PRT Tcf7l2 Gaba_4",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3630":[
  "3630 PRT Tcf7l2 Gaba_4",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3632":[
  "3632 PRT Tcf7l2 Gaba_5",
  "202 PRT Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3633":[
  "3633 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba_1",
  "203 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3639":[
  "3639 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba_1",
  "203 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3647":[
  "3647 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba_3",
  "203 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3649":[
  "3649 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba_3",
  "203 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3665":[
  "3665 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba_6",
  "203 LGv-SPFp-SPFm Nkx2-2 Tcf7l2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3674":[
  "3674 SC-PAG Lef1 Emx2 Gaba_1",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3682":[
  "3682 SC-PAG Lef1 Emx2 Gaba_2",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3686":[
  "3686 SC-PAG Lef1 Emx2 Gaba_2",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3690":[
  "3690 SC-PAG Lef1 Emx2 Gaba_2",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3691":[
  "3691 SC-PAG Lef1 Emx2 Gaba_3",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3694":[
  "3694 SC-PAG Lef1 Emx2 Gaba_3",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3696":[
  "3696 SC-PAG Lef1 Emx2 Gaba_4",
  "205 SC-PAG Lef1 Emx2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3704":[
  "3704 SCm-PAG Cdh23 Gaba_1",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3711":[
  "3711 SCm-PAG Cdh23 Gaba_2",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3714":[
  "3714 SCm-PAG Cdh23 Gaba_3",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3718":[
  "3718 SCm-PAG Cdh23 Gaba_3",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3720":[
  "3720 SCm-PAG Cdh23 Gaba_4",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3721":[
  "3721 SCm-PAG Cdh23 Gaba_4",
  "206 SCm-PAG Cdh23 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3728":[
  "3728 SCs Dmbx1 Gaba_1",
  "207 SCs Dmbx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3730":[
  "3730 SCs Dmbx1 Gaba_2",
  "207 SCs Dmbx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3736":[
  "3736 SCs Dmbx1 Gaba_4",
  "207 SCs Dmbx1 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3749":[
  "3749 SCs Pax7 Nfia Gaba_1",
  "209 SCs Pax7 Nfia Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3750":[
  "3750 SCs Pax7 Nfia Gaba_1",
  "209 SCs Pax7 Nfia Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3759":[
  "3759 SCs Pax7 Nfia Gaba_5",
  "209 SCs Pax7 Nfia Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_3806":[
  "3806 SCsg Gabrr2 Gaba_1",
  "213 SCsg Gabrr2 Gaba",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_3891":[
  "3891 MB-MY Tph2 Glut-Sero_2",
  "216 MB-MY Tph2 Glut-Sero",
  "Glut"
 ],
 "CS20230722_CLUS_3893":[
  "3893 MB-MY Tph2 Glut-Sero_2",
  "216 MB-MY Tph2 Glut-Sero",
  "Glut"
 ],
 "CS20230722_CLUS_3894":[
  "3894 MB-MY Tph2 Glut-Sero_2",
  "216 MB-MY Tph2 Glut-Sero",
  "Glut"
 ],
 "CS20230722_CLUS_3977":[
  "3977 LDT-PCG Vsx2 Lhx4 Glut_1",
  "221 LDT-PCG Vsx2 Lhx4 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_3983":[
  "3983 LDT-PCG Vsx2 Lhx4 Glut_2",
  "221 LDT-PCG Vsx2 Lhx4 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4016":[
  "4016 LDT-PCG Vsx2 Lhx4 Glut_8",
  "221 LDT-PCG Vsx2 Lhx4 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4084":[
  "4084 PB Evx2 Glut_9",
  "222 PB Evx2 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4102":[
  "4102 PCG-PRNr Vsx2 Nkx6-1 Glut_2",
  "224 PCG-PRNr Vsx2 Nkx6-1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4113":[
  "4113 PCG-PRNr Vsx2 Nkx6-1 Glut_3",
  "224 PCG-PRNr Vsx2 Nkx6-1 Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4160":[
  "4160 PB-NTS Phox2b Ebf3 Lmx1b Glut_1",
  "229 PB-NTS Phox2b Ebf3 Lmx1b Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4230":[
  "4230 NTS Phox2b Glut_1",
  "238 NTS Phox2b Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4237":[
  "4237 NTS Phox2b Glut_2",
  "238 NTS Phox2b Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4240":[
  "4240 NTS Phox2b Glut_2",
  "238 NTS Phox2b Glut",
  "Glut"
 ],
 "CS20230722_CLUS_4347":[
  "4347 PGRN-PARN-MDRN Hoxb5 Glut_2",
  "243 PGRN-PARN-MDRN Hoxb5 Glut",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_4601":[
  "4601 HB Calcb Chol_1",
  "261 HB Calcb Chol",
  "Chol"
 ],
 "CS20230722_CLUS_4642":[
  "4642 PRNc Otp Gly-Gaba_2",
  "264 PRNc Otp Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4644":[
  "4644 PRNc Otp Gly-Gaba_2",
  "264 PRNc Otp Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4647":[
  "4647 PRNc Otp Gly-Gaba_3",
  "264 PRNc Otp Gly-Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4657":[
  "4657 PRNc Otp Gly-Gaba_4",
  "264 PRNc Otp Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4678":[
  "4678 CS-PRNr-PCG Tmem163 Otp Gaba_1",
  "267 CS-PRNr-PCG Tmem163 Otp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4680":[
  "4680 CS-PRNr-PCG Tmem163 Otp Gaba_1",
  "267 CS-PRNr-PCG Tmem163 Otp Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4691":[
  "4691 CS-PRNr-DR En1 Sox2 Gaba_1",
  "268 CS-PRNr-DR En1 Sox2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4692":[
  "4692 CS-PRNr-DR En1 Sox2 Gaba_1",
  "268 CS-PRNr-DR En1 Sox2 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4745":[
  "4745 LDT-PCG-CS Gata3 Lhx1 Gaba_4",
  "272 LDT-PCG-CS Gata3 Lhx1 Gaba",
  "Glut-GABA"
 ],
 "CS20230722_CLUS_4804":[
  "4804 NLL Gata3 Gly-Gaba_1",
  "278 NLL Gata3 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4806":[
  "4806 NLL Gata3 Gly-Gaba_3",
  "278 NLL Gata3 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4810":[
  "4810 NLL-po Pax7 Gaba_1",
  "280 NLL-po Pax7 Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_4854":[
  "4854 MY Lhx1 Gly-Gaba_1",
  "285 MY Lhx1 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4856":[
  "4856 MY Lhx1 Gly-Gaba_1",
  "285 MY Lhx1 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4892":[
  "4892 MY Lhx1 Gly-Gaba_3",
  "285 MY Lhx1 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4915":[
  "4915 MY Lhx1 Gly-Gaba_5",
  "285 MY Lhx1 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4924":[
  "4924 MY Lhx1 Gly-Gaba_7",
  "285 MY Lhx1 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_4958":[
  "4958 MDRNd Prox1 Pax6 Gly-Gaba_1",
  "289 MDRNd Prox1 Pax6 Gly-Gaba",
  "GABA"
 ],
 "CS20230722_CLUS_5009":[
  "5009 CU-ECU Pax2 Gly-Gaba_1",
  "297 CU-ECU Pax2 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_5029":[
  "5029 PARN-MDRNd-NTS Gbx2 Gly-Gaba_2",
  "300 PARN-MDRNd-NTS Gbx2 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_5094":[
  "5094 NTS-PARN Neurod2 Gly-Gaba_3",
  "304 NTS-PARN Neurod2 Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_5183":[
  "5183 CB PLI Gly-Gaba_3",
  "309 CB PLI Gly-Gaba",
  "GABA-Glyc"
 ],
 "CS20230722_CLUS_5209":[
  "5209 Astro-NT NN_1",
  "318 Astro-NT NN",
  ""
 ],
 "CS20230722_CLUS_5210":[
  "5210 Astro-NT NN_1",
  "318 Astro-NT NN",
  ""
 ],
 "CS20230722_CLUS_5214":[
  "5214 Astro-NT NN_2",
  "318 Astro-NT NN",
  ""
 ],
 "CS20230722_CLUS_5215":[
  "5215 Astro-NT NN_2",
  "318 Astro-NT NN",
  ""
 ],
 "CS20230722_CLUS_5216":[
  "5216 Astro-NT NN_2",
  "318 Astro-NT NN",
  ""
 ],
 "CS20230722_CLUS_5220":[
  "5220 Astro-TE NN_1",
  "319 Astro-TE NN",
  ""
 ],
 "CS20230722_CLUS_5225":[
  "5225 Astro-TE NN_3",
  "319 Astro-TE NN",
  ""
 ],
 "CS20230722_CLUS_5226":[
  "5226 Astro-TE NN_3",
  "319 Astro-TE NN",
  ""
 ],
 "CS20230722_CLUS_5227":[
  "5227 Astro-TE NN_3",
  "319 Astro-TE NN",
  ""
 ],
 "CS20230722_CLUS_5230":[
  "5230 Astro-TE NN_5",
  "319 Astro-TE NN",
  ""
 ],
 "CS20230722_CLUS_5231":[
  "5231 Astro-OLF NN_1",
  "320 Astro-OLF NN",
  ""
 ],
 "CS20230722_CLUS_5266":[
  "5266 OPC NN_1",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5267":[
  "5267 OPC NN_1",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5268":[
  "5268 OPC NN_1",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5269":[
  "5269 OPC NN_1",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5270":[
  "5270 OPC NN_1",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5271":[
  "5271 OPC NN_2",
  "326 OPC NN",
  ""
 ],
 "CS20230722_CLUS_5272":[
  "5272 COP NN_1",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5273":[
  "5273 COP NN_1",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5275":[
  "5275 COP NN_1",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5276":[
  "5276 COP NN_1",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5277":[
  "5277 COP NN_1",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5278":[
  "5278 NFOL NN_2",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5279":[
  "5279 NFOL NN_2",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5280":[
  "5280 NFOL NN_2",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5281":[
  "5281 NFOL NN_2",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5282":[
  "5282 MFOL NN_3",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5283":[
  "5283 MFOL NN_3",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5284":[
  "5284 MOL NN_4",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5285":[
  "5285 MOL NN_4",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5286":[
  "5286 MOL NN_4",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5287":[
  "5287 MOL NN_4",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5288":[
  "5288 MOL NN_4",
  "327 Oligo NN",
  ""
 ],
 "CS20230722_CLUS_5298":[
  "5298 VLMC NN_1",
  "330 VLMC NN",
  ""
 ],
 "CS20230722_CLUS_5300":[
  "5300 VLMC NN_2",
  "330 VLMC NN",
  ""
 ],
 "CS20230722_CLUS_5301":[
  "5301 VLMC NN_2",
  "330 VLMC NN",
  ""
 ],
 "CS20230722_CLUS_5304":[
  "5304 Peri NN_1",
  "331 Peri NN",
  ""
 ],
 "CS20230722_CLUS_5305":[
  "5305 Peri NN_1",
  "331 Peri NN",
  ""
 ],
 "CS20230722_CLUS_5306":[
  "5306 SMC NN_1",
  "332 SMC NN",
  ""
 ],
 "CS20230722_CLUS_5307":[
  "5307 SMC NN_1",
  "332 SMC NN",
  ""
 ],
 "CS20230722_CLUS_5309":[
  "5309 Endo NN_1",
  "333 Endo NN",
  ""
 ],
 "CS20230722_CLUS_5310":[
  "5310 Endo NN_1",
  "333 Endo NN",
  ""
 ],
 "CS20230722_CLUS_5311":[
  "5311 Endo NN_1",
  "333 Endo NN",
  ""
 ],
 "CS20230722_CLUS_5312":[
  "5312 Microglia NN_1",
  "334 Microglia NN",
  ""
 ],
 "CS20230722_CLUS_5313":[
  "5313 BAM NN_1",
  "335 BAM NN",
  ""
 ],
 "CS20230722_CLUS_5322":[
  "5322 T cells NN_4",
  "338 Lymphoid NN",
  ""
 ]
};

  const sourceMaps=new Map(Object.entries(sourceRows).map(([source,entries])=>[source,new Map(Object.entries(entries))]));
  // The macaque VeP subset uses the same published HMBA hierarchy. Its 47
  // overlapping Groups have exactly the reviewed human Class/Subclass tuples.
  // The one additional Group is pinned to its published GABA Class/Subclass;
  // unrecognized or inconsistent tuples still remain unresolved below.
  sourceMaps.set('hmba_macaque',new Map([...sourceMaps.get('human'),
    ['SN GATA3-PAX8 GABA',['F M GABA','F M GATA3 GABA','gaba']]
  ]));
  const wmbMap=new Map(Object.entries(wmbRows));
  const wmbNameMap=new Map(Object.entries(wmbRows).map(([key,row])=>[row[0],{key,row}]));
  const wmbNonneuronal=new Map([
    ['318 Astro-NT NN',['Astrocytes','astro']],
    ['319 Astro-TE NN',['Astrocytes','astro']],
    ['320 Astro-OLF NN',['Astrocytes','astro']],
    ['326 OPC NN',['Oligodendrocyte precursor cells','opc']],
    ['327 Oligo NN',['Oligodendrocytes','oligo']],
    ['330 VLMC NN',['Other vascular cells','vascular']],
    ['331 Peri NN',['Other vascular cells','vascular']],
    ['332 SMC NN',['Other vascular cells','vascular']],
    ['333 Endo NN',['Endothelial cells','vascular']],
    ['334 Microglia NN',['Microglia / immune','immune']],
    ['335 BAM NN',['Microglia / immune','immune']],
    ['338 Lymphoid NN',['Microglia / immune','immune']]
  ]);
  // These reviewed reference clusters are committed oligodendrocyte precursors
  // nested within subclass 327 Oligo. Align them with the HMBA COP/OPC row.
  const wmbCommittedPrecursors=new Set([
    'CS20230722_CLUS_5272','CS20230722_CLUS_5273',
    'CS20230722_CLUS_5275','CS20230722_CLUS_5276','CS20230722_CLUS_5277'
  ]);
  const transmitterIds=new Map([
    ['GABA','gaba'],['Glut','glut'],['Chol','chol'],['Glut-GABA','gaba_glut'],
    ['GABA-Glyc','other_transmitter'],['Dopa','other_transmitter'],
    ['Sero','other_transmitter'],['Nora','other_transmitter'],['Hist','other_transmitter']
  ]);
  function result(id,basis,detail,reference){
    return {...byId.get(id),basis,detail,...(reference?{reference}:{})};
  }
  function unresolved(detail){return result('unresolved','Unresolved source annotation',detail);}
  // Wang author metadata, Figshare Result.tar.gz (file 60749521), SHA256
  // 909fe89aede8c40402c53fd0e208100d8fe94c7932e62a4fedefe9e590cea7f0.
  // Exact Batch Adult_telencephalon_rep3_DP8400015234BL_A4-1_Celltype,
  // CellID join; author's ST_Celltype250813.ipynb uses this same join.
  const axolotlSourceGroups={
    "CMPN":[2464,2479,2525,2561,2582,2606,2662,3025,3030,3075,3094,3103,3154,3187,3215,3225,3249,3258,3298,3305,3317,3323,3331,3335,3360,3369,3383,3424,3438,3450,3472,3476,3486,3490,3494,3497,3512,3534,3538,3545,3561,3565,3576,3579,3582,3601,3604,3614,3623,3635,3644,3647,3654,3657,3665,3668,3671,3674,3679,3685,3694,3697,3698,3708,3709,3716,3725,3730,3752,3776,3778,3783,3786,3796,3802,3808,3822,3833,3835,3845,3857,3877,3887,3888,3917,3919,3924,3927,3970,4007,4011,4018,4036,4061,4067,4073,4074,4083,4089,4101,4114,4118,4161,4173,4174,4187,4192,4209,4231,4235,4243,4256,5457,5473,5489,5500,5520,5543,5551,5568,5617,5645,5646,5656,5699,5700,5728,5729,5760,5767,5770,5792,5800,5801,5812,5834,5835,5862,5927,5937,5944,6028,6046,6060,6061,6098,6133,6144,6155,6156,6175,6199,6276,6278,6294,6309,6316,6334,6357,6365,6383,6385,6391,6402,6433,6438,6460,6471,6513,6524,6532,6541,6542,6558,6563,6588,6596,6597,6602,6611,6656,6681,6693,6707,6712,6750,6761,6777,6785,6788,6792,6830,6843,6845,6852,6853,6857,6887,6898,6914,6915,6936,6960,7011,7018,7019,7028,7034,7065,7105,7111,7131,7144,7172,7175,7197,7302,7303,7304,7330,7350,7372,7385,7393,7424,7439,7446,7463,7488,7519,7566,7671,7674,7704,7737,7770,7904,8396],
    "CP":[3003,3116,3171,3179,3189,3208,3231,3240,3280,3287,3307,3313,3324,3334,3417,3559,3678,3737,3904,3969,4146,4160,4230,5371,5544,5735,5751,5877,5975,5983,6056,6164,6639,6713,7086,7132,7150],
    "Endo":[6168],
    "MCG":[3639,3711,3856,5469,5596,5612,5647,5887,5943],
    "MSN":[3243,3308,3773,3818,3837,3844,3847,3855,3868,3903,3935,3967,5606,5713,5806,5917,6007,6407,7712,7715,7735],
    "Oligo":[2638,2721,2788],
    "VLMC":[3366,3400,3431,3449,3688,3712,3717,3745,3800,3947,3978,6126],
    "dNBL":[4031],
    "gadIN":[905,2374,2480,2512,2533,2540,2542,2570,2640,2646,2655,2714,2720,2738,2763,2768,2780,2802,2804,2809,2810,2821,2868,2869,2874,2888,2940,2943,2958,2959,2991,2993,3026,3041,3067,3074,3104,3105,3126,3140,3142,3158,3186,3194,3222,3241,3269,3281,3282,3352,3353,3373,3420,3422,3434,3435,3443,3444,3458,3485,3491,3493,3500,3505,3506,3531,3539,3540,3554,3558,3562,3573,3578,3585,3586,3599,3609,3612,3618,3620,3622,3636,3648,3653,3656,3659,3660,3664,3683,3684,3692,3706,3710,3715,3722,3723,3726,3734,3739,3763,3775,3790,3816,3849,3872,3878,3890,3894,3910,3925,3931,3936,3940,3941,3957,3976,3979,3984,3991,3995,3996,4002,4023,4024,4030,4048,4076,4077,4094,4096,4126,4136,4172,4177,4190,4193,5595,5691,5698,5710,5727,5739,5807,5814,5815,5824,5838,5853,5863,5875,5889,5903,5904,5907,5912,5922,5936,5951,5966,5985,5997,6002,6018,6023,6038,6049,6066,6068,6099,6121,6132,6139,6140,6151,6165,6173,6174,6180,6189,6203,6210,6211,6222,6224,6228,6242,6246,6251,6266,6270,6277,6292,6296,6303,6327,6343,6344,6346,6351,6354,6373,6382,6404,6422,6430,6494,6495,6496,6498,6537,6550,6624,6641,6685,6702,6765,6776,6822,6875,6903,6911,6969,7035,7075,7129,7160,7171,7229,7235,7257,7260,7261,7299,7317,7323,7334,7383,7485,7553,7581,7582,7589,7612,7626,7633,7634,7669,7676,7681,7682,7685,7702,7703,7736,7767,7946],
    "mpEX":[3987,4107,4120,5533],
    "obIN":[4225],
    "obNBL":[3190,4053,4112,4149,5429,5626,6097],
    "scgnIN":[3063,3526,3544,3628,3798,3956,4127,5472,5618,5958,6128,6216],
    "sstIN":[2681,2707,2715,2769,2779,2845,2893,2897,2901,2947,2972,2986,3052,3098,3102,3106,3133,3144,3162,3175,3440,3560,3572,3589,3594,3596,3619,3627,3733,3807,6488,7275,7293,7343,7387,7787,7788,7831],
    "vipIN":[3480,3508,3577,6043,6321,6372,6981,6988,7079],
    "wntEGC":[3720,4006,4035,4047,4065,4106,4171,5436,5537,5548,5663,5665,5685,5697,6013,6082,6085,6131]
  };
  const axolotlLabels=new Map(Object.entries(axolotlSourceGroups).flatMap(([label,ids])=>ids.map(id=>['CELL.'+id,label])));
  const axolotlTypes={"gadIN":["gaba","Gad-positive inhibitory neuron"],"sstIN":["gaba","Sst-positive inhibitory neuron"],"scgnIN":["gaba","Scgn-positive inhibitory neuron"],"vipIN":["gaba","Vip-positive inhibitory neuron"],"obIN":["gaba","Olfactory bulb inhibitory neuron"],"MSN":["gaba","Medium spiny neuron (source annotation; not validated striatal or VP identity)"],"CMPN":["other_transmitter","Mixed cholinergic, monoaminergic and peptidergic neuronal category; exact transmitter not resolved; may express GABA markers"],"mpEX":["glut","Medial pallium excitatory neuron"],"obNBL":["immature","Olfactory bulb neuroblast"],"dNBL":["immature","Archive neuroblast label; mapped to immature neurons, not a fine homology claim"],"Oligo":["oligo","Oligodendrocyte"],"MCG":["immune","Microglial cell"],"VLMC":["vascular","Vascular leptomeningeal cell"],"Endo":["vascular","Endothelial cell"],"CP":["ependymal","Choroid plexus"],"wntEGC":["ependymal","Archive ependymoglial label; pooled with ependymal / choroid, not a fine homology claim"]};
  function classify(cell,sourceDatasetId){
    if(!cell||typeof cell!=='object')return unresolved('No cell annotation was supplied.');
    const source=sourceDatasetId||cell.sourceDataset||cell.dataset_id;
    if(source==='wang_axolotl'){
      if(cell.study!=='Wang 2026'||cell.region!=='Lateral_medial_forebrain_bundle'||cell.spatial_cluster!=='4'||cell.section!=='Adult telencephalon rep3'||cell.sample!=='Adult A')
        return unresolved('Cell does not match the reviewed axolotl section and candidate territory.');
      const label=axolotlLabels.get(cell.id),row=axolotlTypes[label];
      if(!row)return unresolved('No reviewed author per-cell annotation for this axolotl cell ID.');
      return {...result(row[0],'Wang author per-cell annotation (broad crosswalk)',label+'; '+row[1]+'. Unverified VP anatomy; source labeling is not independent anatomical validation.',references.axolotl),sourceLabel:label};
    }
    if(source==='tibi_goldfish'||source==='pandey_zebrafish'||source==='lamanna_lamprey'){
      const label=cell.originalCluster??cell.cluster;
      const checks={tibi_goldfish:['Tibi 2023',typeof label==='string'&&label.startsWith('GABA')&&cell.author_celltype===label,'goldfish','Author GABA cluster and marker-selected cells'],pandey_zebrafish:['Pandey 2023',['MGE dual / unresolved','MGE dual / comparator marker-positive'].includes(label)&&cell.author_celltype===null,'zebrafish','GABA marker-positive screen; no author cell type assigned'],lamanna_lamprey:['Lamanna 2023',['TeInh5 / 65','TeInh5 / 69'].includes(label)&&cell.author_celltype==='TeInh5','lamprey','Author inhibitory TeInh5, putative pallidum/subpallial amygdala']};
      const [study,valid,ref,note]=checks[source];
      if(!valid||cell.study!==study||cell.celltype!=='GABAergic neurons')return unresolved('Cell does not match the reviewed fish candidate population.');
      return {...result('gaba',note,label+'; Unverified VP anatomy.',references[ref]),sourceLabel:cell.author_celltype||label};
    }
    if(source==='hecker_chicken'){
      const label=cell.originalCluster??cell.cluster;
      if(!['INH_1','INH_2'].includes(label)||cell.author_celltype!==label||cell.celltype!=='GABAergic neurons'||cell.study!=='Hecker 2025')return unresolved('Source inhibitory cluster does not match reviewed chicken candidates.');
      return {...result('gaba','Hecker source inhibitory class',label+'; author inhibitory neuron label and at least one GABA marker detected. Unverified VP anatomy.',references.chicken),sourceLabel:label};
    }
    if(source==='hain_pogona'){
      if((cell.originalCluster??cell.cluster)!=='TEGABA11'||cell.celltype!=='GABAergic neurons'||cell.developmental_compartment!=='MGE'||cell.study!=='Hain 2022')
        return unresolved('Source cluster, transmitter label or developmental compartment does not match reviewed Hain candidate cells.');
      return {...result('gaba','Hain source GABAergic class','TEGABA11; source GABAergic neuronal class, MGE compartment. Unverified VP anatomy.',references.pogona),sourceLabel:'TEGABA11'};
    }
    if(source==='ottenheimer_mouse'||source==='ottenheimer_rat'){
      const row=wmbMap.get(cell.cluster_label);
      if(!row)return unresolved('The Allen reference cluster is not in this version of the shared-class lookup.');
      const [name,subclass,transmitter]=row;
      if(cell.cluster_name!==name||cell.subclass_name!==subclass)
        return unresolved('Allen cluster or subclass metadata do not match the pinned reference lookup.');
      const nonneuronal=wmbNonneuronal.get(subclass);
      if(nonneuronal){
        if(cell.is_neuronal!==false||cell.celltype!==nonneuronal[0])
          return unresolved('The source broad annotation disagrees with the Allen nonneuronal subclass.');
        if(subclass==='327 Oligo NN'&&wmbCommittedPrecursors.has(cell.cluster_label))
          return result('opc','Allen reference committed-precursor annotation',
            name+'; committed oligodendrocyte precursor within '+subclass+'. Grouped with OPC/COP annotations across studies.',references.wmb);
        return result(nonneuronal[1],'Source nonneuronal annotation',
          'Regenerated Allen assignment: '+subclass+'. Broad display grouping; original labels are retained.',references.wmb);
      }
      if(cell.is_neuronal!==true||cell.celltype!=='Neurons')
        return unresolved('No consistent source neuronal annotation is available for this reference cluster.');
      if(subclass==='045 OB-STR-CTX Inh IMN')
        return result('immature','Source immature-neuron annotation',
          'The Allen subclass identifies immature inhibitory neurons. Reference transmitter: '+(transmitter||'not assigned')+'.',references.wmb);
      const id=transmitterIds.get(transmitter);
      if(!id)return unresolved('The neuronal reference cluster has no supported neurotransmitter annotation.');
      return result(id,'Allen reference-cluster neurotransmitter annotation',
        name+'; reference transmitter: '+transmitter+'.'+(id==='chol'?' '+provenance.cholinergicNote:''),references.wmb);
    }
    if(source==='allen_mouse_merfish'||source==='zhang_mouse_merfish'){
      const match=wmbNameMap.get(cell.reference_cluster);
      if(!match||match.row[1]!==cell.neuronal_celltype)return unresolved('Allen source label not matched to the pinned reference taxonomy.');
      const [name,subclass,transmitter]=match.row,nonneuronal=wmbNonneuronal.get(subclass);
      const id=nonneuronal?(wmbCommittedPrecursors.has(match.key)?'opc':nonneuronal[1]):subclass==='045 OB-STR-CTX Inh IMN'?'immature':transmitterIds.get(transmitter);
      return id?result(id,'Allen published reference annotation',name+'; '+subclass+'. Original labels retained.',references.wmb):unresolved('No reviewed broad class for '+subclass);
    }
    if(source==='hmba_marmoset_xenium'||source==='hmba_human_merscope'||source==='hmba_macaque_merscope'){
      // Explicit HMBA class/subclass labels, not marker-based retyping.
      const cls=cell.celltype,sub=cell.neuronal_celltype;
      const direct={'F M GABA':'gaba','CN MGE GABA':'gaba','CN LGE GABA':'gaba','CN CGE GABA':'gaba','Cx GABA':'gaba','F M Glut':'glut','CN GABA-Glut':'gaba_glut','M Dopa':'other_transmitter','Immune':'immune','Vascular':'vascular'};
      const id=cls==='Astro-Epen'?({'Astrocyte':'astro','Ependymal':'ependymal'}[sub]):cls==='OPC-Oligo'?({'Oligodendrocyte':'oligo','OPC':'opc','COP':'opc'}[sub]):sub==='CN Cholinergic GABA'&&cls==='CN MGE GABA'?'chol':direct[cls];
      return id?result(id,'HMBA spatial source class / subclass',cls+'; '+sub+'. Original group retained.',references.hmba):unresolved('No reviewed broad class for '+cls+' / '+sub);
    }
    const knownSource=sourceMaps.get(source);
    if(!knownSource)return unresolved('The source dataset is not covered by this version of the shared-class crosswalk.');
    const label=cell.originalCluster!==undefined?cell.originalCluster:cell.cluster;
    const row=knownSource.get(label);
    if(!row)return unresolved('The original source label is not covered by this version of the shared-class crosswalk.');
    const [celltype,neuronal,id]=row;
    if(cell.celltype!==celltype||String(cell.neuronal_celltype??'')!==neuronal)
      return unresolved('Source class or subclass metadata do not match the reviewed source label.');
    const hmba=source==='human'||source==='hmba_macaque';
    return result(id,hmba?'HMBA source class and subclass':'Yang/Fang source cell and neurotransmitter class',
      label+'; source class: '+celltype+(neuronal?'; source subclass: '+neuronal:'')+'.'+(id==='chol'?' '+provenance.cholinergicNote:''),
      hmba?references.hmba:references.yang);
  }
  return Object.freeze({version,catalog,classify,provenance,references});
});
