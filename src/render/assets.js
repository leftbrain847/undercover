// An asset is what `import x from './file?bytes'` gives: its bytes (a Uint8Array) in the one-file page, or { url, bytes } in the split
// build (scripts/build.mjs --split), fetched the first time it is wanted. Everything that reads an asset awaits bytesOf(x), so the
// same code runs in both. Nothing is kept here: the browser's own cache answers a second ask.
export const ASSETS = { tries: 3, waitMs: 700 }; // a dropped request is asked again, after a little longer each time

export const isLazy = (x) => !!x && !(x instanceof Uint8Array) && typeof x.url === 'string';

export async function bytesOf(x, C = ASSETS, get = fetch) {
  if (!isLazy(x)) return x;
  for (let n = 1; ; n++) {
    try { const r = await get(x.url); if (!r.ok) throw new Error(`${x.url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); }
    catch (e) { if (n >= C.tries) throw e; await new Promise((ok) => setTimeout(ok, C.waitMs * n)); }
  }
}
/** The same as an ArrayBuffer of exactly those bytes (the engine's readers). */
export async function bufferOf(x) { const b = await bytesOf(x); return b.byteLength === b.buffer.byteLength ? b.buffer : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
