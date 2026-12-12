'use strict';
// The source manifest and its x/y values stay unchanged. A completed subset
// embedding is held separately and discarded whenever its selection changes.
globalThis.VPVizUMAP = (() => {
  const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2, '0')).join('');
  const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);
  function create(options) {
    const controls = document.getElementById('umapControls');
    const run = document.getElementById('recomputeUMAP'), restore = document.getElementById('restoreUMAP');
    const cancel = document.getElementById('cancelUMAP'), note = document.getElementById('umapStatus');
    let selection = null, result = null, active = null, serial = 0, visible = true, message = '';
    const sources = d => d.parts || [{id: d.sourceDataset, d, offset: 0, label: options.label(d.sourceDataset)}];
    const eligible = () => selection ? sources(selection.d).map(p => ({...p, ids: selection.ids.filter(i => i >= p.offset && i < p.offset + p.d.cells.length)})).filter(p => p.ids.length >= 3) : [];
    // Relative work proxy; calibrated from completed fits on this browser.
    const quality = document.getElementById('umapQuality');
    const work = (n, mode = quality.value) => n * (Math.log2(n) + (mode === 'full' ? 500 : 200) / 10);
    let rate = null;
    try { const saved = Number(localStorage.getItem('vpviz-umap-ms-per-work-v1')); if (saved > 0 && Number.isFinite(saved)) rate = saved; } catch {}
    const duration = ms => ms < 60000 ? '~' + Math.max(1, Math.round(ms / 1000)) + ' sec' : '~' + Math.max(1, Math.round(ms / 6000) / 10) + ' min';
    function update() {
      controls.hidden = !visible;
      const parts = eligible(), estimate = parts.reduce((sum, p) => sum + work(p.ids.length), 0) * (rate ?? 0.1);
      run.disabled = !!active || !selection?.ready || !parts.length || typeof Worker === 'undefined';
      run.textContent = active ? 'Recomputing UMAP…' : 'Recompute UMAP' + (selection?.ready && parts.length ? ' · ' + duration(estimate) : '');
      run.title = rate === null ? 'Rough initial estimate; actual time depends on hardware and feature downloads.' : 'Estimated from previous fits on this browser; downloads may add time.';
      quality.disabled = !!active;
      restore.hidden = !result;
      restore.disabled = !!active;
      cancel.hidden = !active;
      controls.setAttribute('aria-busy', String(!!active));
      note.textContent = message || (result ? 'Subset UMAP · ' + result.n.toLocaleString() + ' nuclei' : selection?.ready && !eligible().length ? 'Select at least three nuclei per dataset.' : 'Uses the selected nuclei.');
      if (typeof Worker === 'undefined') note.textContent = 'This browser cannot recompute UMAP.';
    }
    function stop(text = '') {
      serial++;
      if (active) {
        active.worker?.terminate();
        active.reject?.(new DOMException('UMAP cancelled', 'AbortError'));
        active = null;
      }
      message = text;
      update();
    }
    function begin(d, signature) {
      if (!selection || selection.d !== d || selection.signature !== signature) {
        const hadResult = !!result;
        stop(); result = null;
        selection = d ? {d, signature, ids: [], ready: false} : null;
        message = hadResult && d ? 'Selection changed · original UMAP restored.' : '';
      }
      if (selection) selection.ready = false;
      update();
    }
    function sync(d, ids, signature) {
      begin(d, signature);
      if (!selection) return;
      if (!sameIds(selection.ids, ids)) {if (active || result) stop(); result = null;}
      selection.ids = ids.slice(); selection.ready = true;
      update();
    }
    function current(job) {
      return active === job && selection?.d === job.d && selection?.signature === job.signature && options.data() === job.d;
    }
    function fit(job, part, index, total) {
      return new Promise(async (resolve, reject) => {
        job.reject = reject;
        try {
          const cellIdsHash = await sha256(new TextEncoder().encode(JSON.stringify(part.d.cells.map(c => String(c.id)))));
          if (!current(job)) {reject(new DOMException('UMAP cancelled', 'AbortError')); return;}
          const worker = new Worker(new URL('assets/umap-worker.js', document.baseURI));
          job.worker = worker;
          worker.onerror = () => {worker.terminate(); reject(Error('The UMAP worker could not run. Reload the page and try again.'));};
          const started = performance.now();
          worker.onmessage = event => {
            if (!current(job)) return;
            const value = event.data;
            if (value.type === 'progress') {
              message = (total > 1 ? part.label + ' (' + (index + 1) + '/' + total + ') · ' : '') + value.stage + (value.progress ? ' · ' + Math.round(value.progress * 100) + '%'+ (value.progress < 1 && value.elapsedMs > 0 ? ' · '+duration(value.elapsedMs * (1/value.progress-1))+' remaining (optimization)' : '') : '…');
              update();
            } else if (value.type === 'complete') {
              worker.terminate(); job.worker = null; job.reject = null;
              if (!(value.coordinates instanceof Float32Array) || value.coordinates.length !== part.ids.length * 2 || value.coordinates.some(x => !Number.isFinite(x))) {reject(Error('UMAP returned invalid coordinates.')); return;}
              const observed = (performance.now() - started) / work(part.ids.length);
              if (part.ids.length >= 500 && Number.isFinite(observed) && observed > 0) {
                rate = rate === null ? observed : 0.7 * rate + 0.3 * observed;
                try { localStorage.setItem('vpviz-umap-ms-per-work-v1', String(rate)); } catch {}
              }
              resolve(value);
            } else if (value.type === 'error') {
              worker.terminate(); job.worker = null; job.reject = null;
              reject(Error(value.message));
            }
          };
          worker.postMessage({datasetId: part.id, nCells: part.d.cells.length, indices: part.ids.map(i => i - part.offset), cellIdsHash, sourceManifestHash: part.d.sourceManifestSHA256, quality: job.quality, featureURL: new URL(options.featureURL(part.id), document.baseURI).href});
        } catch (error) {reject(error);}
      });
    }
    async function recompute() {
      if (run.disabled || !selection || options.data() !== selection.d || options.signature() !== selection.signature) return;
      const parts = eligible();
      const job = {d: selection.d, signature: selection.signature, serial: ++serial, quality: quality.value, worker: null, reject: null};
      active = job; message = 'Preparing UMAP…'; update();
      try {
        const coordinates = new Map(), details = new Map();
        for (let j = 0; j < parts.length; j++) {
          const part = parts[j], fitted = await fit(job, part, j, parts.length);
          if (!current(job)) return;
          part.ids.forEach((id, i) => coordinates.set(id, [fitted.coordinates[2 * i], fitted.coordinates[2 * i + 1]]));
          details.set(part.id, fitted.details);
        }
        if (!current(job)) return;
        result = {d: job.d, coordinates, details, n: coordinates.size}; active = null;
        const skipped = selection.ids.length - coordinates.size;
        message = 'Subset UMAP · ' + coordinates.size.toLocaleString() + ' nuclei' + (skipped ? ' · datasets with fewer than 3 nuclei keep original positions' : '');
        update(); await options.render();
      } catch (error) {
        if (!current(job)) return;
        active?.worker?.terminate(); active = null;
        message = error.name === 'AbortError' ? 'UMAP cancelled.' : error.message;
        update();
      }
    }
    quality.onchange = update;
    run.onclick = recompute;
    cancel.onclick = () => stop('UMAP cancelled.');
    restore.onclick = () => {stop(); result = null; message = 'Original UMAP restored.'; update(); options.render();};
    function coordinate(d, i, axis) {return result?.d === d && result.coordinates.has(i) ? result.coordinates.get(i)[axis] : d.cells[i][axis === 0 ? 'x' : 'y'];}
    function description(d, sourceId = d.sourceDataset) {
      const part = d.parts?.find(p => p.id === sourceId)?.d || d, fitted = result?.d === d ? result.details.get(sourceId) : null;
      if (!fitted) return part.embedding || 'Published cell annotations; embedding coordinates as supplied';
      return 'Subset UMAP: selected nuclei fitted using ' + fitted.nComponents + ' full-dataset expression PCs (' + (fitted.normalization || 'log1p(CP10K)') + '); ' + fitted.nNeighbors + ' neighbors, ' + fitted.nEpochs + ' epochs, min_dist 0.3, seed 42. PCA is retained from the full dataset; cell labels are unchanged. Each study is fitted separately.';
    }
    update();
    return {begin, sync, clear: () => {stop(); selection = result = null; update();}, show: value => {visible = value; update();}, x: (d, i) => coordinate(d, i, 0), y: (d, i) => coordinate(d, i, 1), description};
  }
  return {sha256, create};
})();
