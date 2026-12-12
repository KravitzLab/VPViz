# Vendored UMAP

`umap-js-1.4.0.min.js` is the unmodified browser bundle from
[PAIR-code/umap-js](https://github.com/PAIR-code/umap-js/blob/main/lib/umap-js.min.js).
The upstream package version is 1.4.0.

- Upstream Git blob: `2d167ecda7a5f76253ebae89d039a72d6f2ca6a6`
- Local file SHA-256: `69cf6bed0271f9fd789ccdee10acce48e6d91fb323387f8dd07c91ece8df8144`
- The upstream repository LICENSE is retained in `umap-js-LICENSE.txt`.
- Licenses from the exact bundled dependency versions recorded in upstream's
  yarn.lock are retained in `umap-js-dependency-LICENSES.txt`.

The library is loaded only inside `assets/umap-worker.js`; no runtime CDN request
is needed. The small file-ending newline is the only serialization change from
the fetched bundle.
