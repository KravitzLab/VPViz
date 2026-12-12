// Browser-worker API adapter for testing the exact production worker in Node.
// UMAP, fetching, decompression, provenance checks and fitting are not mocked.
const {parentPort, workerData} = require('node:worker_threads');
const path = require('node:path');
globalThis.self = globalThis;
globalThis.postMessage = (message, transfer) => parentPort.postMessage(message, transfer);
globalThis.importScripts = name => {globalThis.UMAP = require(path.join(workerData.root, 'assets', name));};
require(path.join(workerData.root, 'assets/umap-worker.js'));
parentPort.on('message', value => globalThis.self.onmessage({data: value}));
