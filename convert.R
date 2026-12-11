# Rscript convert.R matrix.rds.gz metadata.csv.gz species id_column cluster_column umap_x umap_y expression_units
library(Matrix)
library(jsonlite)
a <- commandArgs(TRUE); stopifnot(length(a)==8, a[3] %in% c("mouse","macaque","baboon"))
m <- readRDS(a[1]); d <- read.csv(a[2],check.names=FALSE,stringsAsFactors=FALSE)
stopifnot(is.matrix(m)||inherits(m,'Matrix'),all(a[4:7] %in% names(d)))
ids <- as.character(d[[a[4]]]); stopifnot(!anyNA(ids),!anyDuplicated(ids))
if(setequal(ids,rownames(m)) && !setequal(ids,colnames(m))) m <- t(m)
stopifnot(!anyDuplicated(colnames(m)),setequal(ids,colnames(m)),!anyDuplicated(rownames(m)),!is.null(rownames(m)),!anyNA(rownames(m)),nrow(m)>0,ncol(m)>0)
d <- d[match(colnames(m),ids),]; stopifnot(all(is.finite(d[[a[6]]])),all(is.finite(d[[a[7]]])),!anyNA(d[[a[5]]]))
out <- file.path('data',a[3]); dir.create(file.path(out,'genes'),recursive=TRUE,showWarnings=FALSE)
for(i in seq_len(nrow(m))) {v <- as.numeric(m[i,]); stopifnot(all(is.finite(v))); ix <- which(v!=0); write_json(list(i=as.list(ix-1L),v=as.list(v[ix])),file.path(out,'genes',paste0(i-1L,'.json')),auto_unbox=TRUE,digits=NA)}
write_json(list(species=a[3],units=a[8],genes=I(rownames(m)),cells=data.frame(id=colnames(m),cluster=as.character(d[[a[5]]]),x=d[[a[6]]],y=d[[a[7]]])),file.path(out,'index.json'),auto_unbox=TRUE,dataframe='rows',digits=NA)
