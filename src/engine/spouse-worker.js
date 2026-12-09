// Dedicated Web Worker hosting the Rust -> WebAssembly Synastry Search & OLS Regression Engine.
// Runs heavy astrological sweeps completely off the main thread, with automatic pure-JS fallback
// if WebAssembly instantiation is unavailable.

let wasmExports = null;
let wasmInitPromise = null;

async function ensureWasm(wasmUrl) {
  if (wasmExports) return wasmExports;
  if (!wasmInitPromise) {
    wasmInitPromise = (async () => {
      try {
        const res = await fetch(wasmUrl);
        if (!res.ok) throw new Error(`WASM HTTP ${res.status}`);
        let inst;
        if (WebAssembly.instantiateStreaming) {
          try {
            const streamed = await WebAssembly.instantiateStreaming(res.clone());
            inst = streamed.instance;
          } catch {
            const buf = await res.arrayBuffer();
            inst = (await WebAssembly.instantiate(buf)).instance;
          }
        } else {
          const buf = await res.arrayBuffer();
          inst = (await WebAssembly.instantiate(buf)).instance;
        }
        wasmExports = inst.exports;
        return wasmExports;
      } catch (err) {
        wasmInitPromise = null;
        throw err;
      }
    })();
  }
  return wasmInitPromise;
}

self.addEventListener('message', async (e) => {
  const {id, wasmUrl, cfg, locsFlat, numLocs} = e.data;
  const t0 = performance.now();
  try {
    const ex = await ensureWasm(wasmUrl || './assets/synastry_search.wasm');
    const cfgPtr = ex.alloc_f64(12);
    const locsPtr = ex.alloc_f64(numLocs * 3);
    const outPtr = ex.alloc_f64(1600);

    try {
      new Float64Array(ex.memory.buffer, cfgPtr, 12).set(cfg);
      new Float64Array(ex.memory.buffer, locsPtr, numLocs * 3).set(locsFlat);

      const evaluated = ex.run_spouse_search(cfgPtr, locsPtr, numLocs, outPtr);
      // Copy output out of WASM linear memory before freeing
      const outCopy = new Float64Array(new Float64Array(ex.memory.buffer, outPtr, 1600));
      const elapsedMs = performance.now() - t0;

      self.postMessage(
        {
          id,
          ok: true,
          engine: 'Rust WASM',
          evaluated,
          elapsedMs,
          out: outCopy,
        },
        [outCopy.buffer],
      );
    } finally {
      ex.free_f64(cfgPtr, 12);
      ex.free_f64(locsPtr, numLocs * 3);
      ex.free_f64(outPtr, 1600);
    }
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || 'WASM synastry search failed',
    });
  }
});
