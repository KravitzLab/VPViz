library(Matrix)
library(jsonlite)
library(irlba)
library(uwot)
args <- commandArgs(TRUE)
stopifnot(length(args)==1L,args[1] %in% c('macaque','baboon'))
species <- args[1]
p <- paste0(species,'.rds.gz')
for(i in 1:3) {
  con <- gzfile(p,'rb'); sig <- readBin(con,'raw',n=2); close(con)
  if(identical(sig,as.raw(c(31,139)))) {
    q <- paste0(p,'.inner'); stopifnot(system2('gzip',c('-dc',shQuote(p)),stdout=q)==0); p <- q
  } else break
}
m <- readRDS(p)
d <- read.csv(paste0(species,'.csv.gz'),check.names=FALSE,stringsAsFactors=FALSE)
expected <- c(macaque=49542L,baboon=57724L)
print(dim(m)); print(names(d)); print(head(d,2))
stopifnot(all(c('V1','Class','celltype','neuronal_subtype','neuronal_celltype','sex','animal_subject','nFeature_RNA','nCount_RNA') %in% names(d)))
stopifnot(inherits(m,'dgCMatrix'),ncol(m)==expected[[species]],nrow(m)>0,!anyDuplicated(colnames(m)),!anyDuplicated(rownames(m)),!anyDuplicated(d$V1),setequal(d$V1,colnames(m)),all(is.finite(m@x)),all(m@x>=0),all(m@x==floor(m@x)))
d <- d[match(colnames(m),d$V1),]
stopifnot(identical(as.character(d$V1),colnames(m)),all(m@x>0),sum(d$Class=='Neuronal')>0)
cluster <- ifelse(d$Class=='Neuronal',d$neuronal_subtype,d$celltype)
stopifnot(!anyNA(cluster),all(nzchar(cluster)))
# Library-size normalization uses total counts in the deposited matrix.
tot <- colSums(m); stopifnot(all(tot>0))
norm <- m %*% Diagonal(x=10000/tot)
norm@x <- log1p(norm@x)
rownames(norm)<-rownames(m); colnames(norm)<-colnames(m)
mu <- rowMeans(norm); sq <- norm; sq@x <- sq@x^2
variance <- pmax(0,rowMeans(sq)-mu^2); rm(sq)
features <- head(order(variance,decreasing=TRUE),2000)
set.seed(42)
pc <- irlba::prcomp_irlba(t(norm[features,]),n=30,center=TRUE,scale.=FALSE)$x
xy <- uwot::umap(pc,n_neighbors=30,min_dist=0.3,n_threads=2,n_sgd_threads=1,verbose=TRUE)
stopifnot(identical(dim(xy),c(ncol(m),2L)),all(is.finite(xy)))
rm(norm,pc,variance,mu); gc()
out <- file.path('data',species); dir.create(file.path(out,'genes'),recursive=TRUE,showWarnings=FALSE)
cells <- data.frame(id=colnames(m),cluster=cluster,x=round(xy[,1],5),y=round(xy[,2],5),celltype=d$celltype,neuronal_celltype=d$neuronal_celltype,sex=tolower(d$sex),sample=d$animal_subject,hemisphere=d$hemisphere,age_day=d$age_day)
# Transpose once for efficient extraction; encode each cell index and raw count as uint16.
# Mouse has fewer than 65536 nuclei and maximum count is below 65536.
stopifnot(ncol(m)<=65536,max(m@x)<=65535)
g <- as(t(m),'CsparseMatrix')
stopifnot(identical(rownames(g),colnames(m)),identical(colnames(g),rownames(m)))
encoded_nz <- 0; encoded_total <- 0
for(j in seq_len(ncol(g))) {
  start <- g@p[j]+1L; end <- g@p[j+1L]
  idx <- if(start<=end) seq.int(start,end) else integer()
  dest <- file.path(out,'genes',paste0(j-1L,'.bin.gz'))
  con <- gzfile(dest,'wb',compression=6)
  writeBin(as.integer(g@i[idx]),con,size=2,endian='little')
  writeBin(as.integer(g@x[idx]),con,size=2,endian='little')
  close(con)
  # Verify every output against its source sparse vector, including empty genes.
  con <- gzfile(dest,'rb')
  i <- readBin(con,integer(),n=length(idx),size=2,signed=FALSE,endian='little')
  x <- readBin(con,integer(),n=length(idx),size=2,signed=FALSE,endian='little')
  extra <- readBin(con,'raw',n=1L)
  close(con)
  stopifnot(identical(i,g@i[idx]),identical(x,as.integer(g@x[idx])),length(extra)==0L)
  encoded_nz <- encoded_nz + length(idx); encoded_total <- encoded_total + sum(x)
  if(j %% 2500L==0L) cat('Round-trip verified',j,'genes\n')
}
stopifnot(encoded_nz==length(m@x),encoded_total==sum(tot))
qc <- list(nuclei=ncol(m),genes=nrow(m),neuronal_nuclei=sum(d$Class=='Neuronal'),
  major_celltypes=length(unique(d$celltype)),neuronal_subtypes=length(unique(d$neuronal_subtype[d$Class=='Neuronal'])),
  nonzero_entries=encoded_nz,total_umi=encoded_total,mean_detected_genes=mean(diff(m@p)),
  source_metadata_mean_detected_genes=mean(d$nFeature_RNA),
  metadata_count_mismatches=sum(tot!=d$nCount_RNA,na.rm=TRUE),
  metadata_feature_mismatches=sum(diff(m@p)!=d$nFeature_RNA,na.rm=TRUE),
  genes_roundtrip_verified=ncol(g),cluster_sizes=as.list(table(cluster)))
write_json(qc,file.path(out,'qc.json'),auto_unbox=TRUE,pretty=TRUE,digits=NA)
cat('All',ncol(g),'gene files round-trip verified; nonzero entries:',encoded_nz,'total UMIs:',encoded_total,'\n')
print(qc)
write_json(list(species=species,units='log1p(counts per 10,000); positive = detected raw count',encoding='u16-gzip',embedding='Recomputed UMAP (not published coordinates): log1p(CP10K), top 2,000 variable genes, 30 centered PCs, 30 neighbors, min_dist 0.3, seed 42',source='GSE277465',totals=I(as.numeric(tot)),genes=I(rownames(m)),cells=cells),file.path(out,'index.json'),auto_unbox=TRUE,dataframe='rows',digits=NA)
# Round-trip selected genes against source counts.
for(symbol in c('DRD1','DRD2','GAD2','SLC17A6')) {
 j<-match(symbol,toupper(rownames(m))); if(is.na(j)) {cat('Marker absent:',symbol,'\n'); next}
 v<-as.numeric(m[j,]); n<-sum(v>0)
 con<-gzfile(file.path(out,'genes',paste0(j-1L,'.bin.gz')),'rb')
 i<-readBin(con,integer(),n=n,size=2,signed=FALSE,endian='little')
 x<-readBin(con,integer(),n=n,size=2,signed=FALSE,endian='little'); close(con)
 stopifnot(identical(i,which(v>0)-1L),all(x==v[i+1L]))
 cat(symbol,'detected nuclei:',n,'\n')
}
cat('Validated dimensions:',dim(m),'\n')
print(table(cluster))
