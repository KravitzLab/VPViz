# Usage: Rscript prepare-mouse.R mouse.inner.rds.gz mouse.csv.gz site/data/mouse
# Source: Yang et al., Science Advances (2024), GEO GSE277465.
# This is a one-time build, not a browser dependency.
suppressPackageStartupMessages({library(Matrix); library(jsonlite); library(irlba); library(uwot)})
a <- commandArgs(TRUE); stopifnot(length(a)==3)
m <- readRDS(a[1])
d <- read.csv(a[2],check.names=FALSE,stringsAsFactors=FALSE)
stopifnot(inherits(m,"dgCMatrix"), identical(dim(m),c(25699L,38130L)),
  all(c("V1","Class","celltype","neuronal_celltype","neuronal_subtype","samples","libraries","sex","nCount_RNA","nFeature_RNA") %in% names(d)),
  !anyNA(rownames(m)), !anyNA(colnames(m)), !anyDuplicated(rownames(m)), !anyDuplicated(colnames(m)),
  !anyNA(d$V1), !anyDuplicated(d$V1), setequal(d$V1,colnames(m)),
  all(is.finite(m@x)), all(m@x > 0), all(m@x == floor(m@x)), max(m@x) <= .Machine$integer.max)
d <- d[match(colnames(m),d$V1),,drop=FALSE]
stopifnot(identical(as.character(d$V1),colnames(m)), !anyNA(d$Class), !anyNA(d$celltype))
neuronal <- d$Class=="Neuronal"
stopifnot(sum(neuronal)==24870L, length(unique(d$celltype))==8L,
  !anyNA(d$neuronal_subtype[neuronal]), all(nzchar(d$neuronal_subtype[neuronal])),
  length(unique(d$neuronal_subtype[neuronal]))==20L,
  length(m@x)==76346553L)
cluster <- ifelse(neuronal, d$neuronal_subtype, d$celltype)
libsize <- as.numeric(colSums(m)); detected <- diff(m@p)
stopifnot(all(libsize>0))
cat("Nuclei:",ncol(m),"Genes:",nrow(m),"Nonzero:",length(m@x),"Total UMIs:",sum(libsize),"Mean detected genes:",mean(detected),"\n")
cat("Metadata count mismatches:",sum(libsize!=d$nCount_RNA,na.rm=TRUE),
    "feature mismatches:",sum(detected!=d$nFeature_RNA,na.rm=TRUE),"\n")
print(table(cluster))

# The GEO metadata lacks published embedding coordinates. Recompute, do not
# claim to reproduce the original UMAP. Use variable log-normalized genes,
# centered PCA and UMAP; retain original cluster assignments unchanged.
set.seed(277465)
norm <- m %*% Diagonal(x=10000/libsize)
norm@x <- log1p(norm@x)
mu <- rowMeans(norm)
variance <- pmax(0,rowMeans(norm^2)-mu^2)
features <- head(order(variance,decreasing=TRUE),2000)
pca <- irlba::prcomp_irlba(t(norm[features,,drop=FALSE]), n=30, center=TRUE, scale.=FALSE, maxit=1000)
rm(norm,variance,mu); gc()
set.seed(277465)
xy <- uwot::umap(pca$x,n_neighbors=30,min_dist=0.3,metric="euclidean",
                 n_threads=2,n_sgd_threads=1,verbose=TRUE)
stopifnot(identical(dim(xy),c(ncol(m),2L)),all(is.finite(xy)))
rm(pca); gc()

out <- a[3]
dir.create(file.path(out,"genes"),recursive=TRUE,showWarnings=FALSE)
# Transpose once to iterate sparse gene vectors without densifying the matrix.
mt <- as(t(m),"CsparseMatrix")
stopifnot(inherits(mt,"dgCMatrix"),identical(rownames(mt),colnames(m)),identical(colnames(mt),rownames(m)))
total <- 0; nz <- 0
for(i in seq_len(ncol(mt))) {
  lo <- mt@p[i]+1L; hi <- mt@p[i+1L]
  j <- if(hi>=lo) seq.int(lo,hi) else integer()
  # Each record is (zero-based cell index, raw UMI count), uint32 little endian.
  pairs <- as.integer(rbind(mt@i[j],as.integer(mt@x[j])))
  dest <- file.path(out,"genes",paste0(i-1L,".bin.gz"))
  con <- gzfile(dest,"wb",compression=6); writeBin(pairs,con,size=4L,endian="little"); close(con)
  con <- gzfile(dest,"rb"); decoded <- readBin(con,integer(),n=length(pairs)+1L,size=4L,endian="little"); close(con)
  stopifnot(identical(pairs,decoded))
  total <- total + sum(mt@x[j]); nz <- nz+length(j)
  if(i %% 2500L==0) cat("Round-trip verified",i,"genes\n")
}
stopifnot(nz==length(m@x),total==sum(libsize))
cells <- data.frame(id=colnames(m),cluster=cluster,x=xy[,1],y=xy[,2],
  celltype=d$celltype,class=d$Class,neuronal_celltype=d$neuronal_celltype,
  neuronal_subtype=d$neuronal_subtype,sex=d$sex,sample=as.character(d$samples),
  library=as.character(d$libraries),total_umi=libsize,detected_genes=detected)
index <- list(species="mouse",units="Raw UMI counts",format="u32le-pairs-gzip-v1",
  source="GEO GSE277465; Yang et al. 2024; doi:10.1126/sciadv.adq6017",
  embedding="Recomputed UMAP: log1p(CP10K), 2,000 most variable genes, 30 centered PCs, 30 neighbors, min_dist 0.3, seed 277465. Published cluster labels.",
  genes=I(rownames(m)),cells=cells)
write_json(index,file.path(out,"index.json"),auto_unbox=TRUE,dataframe="rows",digits=8)
qc <- list(genes=nrow(m),nuclei=ncol(m),neuronal_nuclei=sum(neuronal),
  major_celltypes=length(unique(d$celltype)),neuronal_subtypes=length(unique(d$neuronal_subtype[neuronal])),
  nonzero_entries=nz,total_umi=total,mean_detected_genes=mean(detected),
  metadata_count_mismatches=sum(libsize!=d$nCount_RNA,na.rm=TRUE),
  metadata_feature_mismatches=sum(detected!=d$nFeature_RNA,na.rm=TRUE),
  genes_roundtrip_verified=ncol(mt),cluster_sizes=as.list(table(cluster)),
  versions=list(R=R.version.string,Matrix=as.character(packageVersion("Matrix")),irlba=as.character(packageVersion("irlba")),uwot=as.character(packageVersion("uwot"))))
write_json(qc,file.path(out,"qc.json"),auto_unbox=TRUE,pretty=TRUE,digits=NA)
cat("All",ncol(mt),"gene files round-trip verified; total UMIs:",total,"\n")
for(g in intersect(c("Drd1","Drd2","Drd3","Gad2","Slc17a6","Chat"),rownames(m))) {
  v <- as.numeric(m[g,]); cat(g,"total UMIs:",sum(v),"positive nuclei:",sum(v>0),"\n")
}
