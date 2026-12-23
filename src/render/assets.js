// An asset is what `import x from './file?bytes'` gives: its bytes (a Uint8Array) in the one-file page, or { url, bytes } in the split
// build (scripts/build.mjs --split), fetched the first time it is wanted. Everything that reads an asset awaits bytesOf(x), so the
// same code runs in both. Nothing is kept here: the browser's own cache answers a second ask.
import { PICTURES } from './pictures.js';

export const ASSETS = { tries: 3, waitMs: 700 }; // a dropped request is asked again, after a little longer each time

export const isLazy = (x) => !!x && !(x instanceof Uint8Array) && typeof x.url === 'string';

const early = new Map(); // url -> its bytes, fetched ahead (aheadOf)
/** Fetch what will be wanted soon, one after another so nothing else waits for it, and keep it (still compressed): then it only has to be decoded when you are near. */
export async function aheadOf(list, C = ASSETS, get = fetch) { for (const x of list) if (isLazy(x) && !early.has(x.url)) try { early.set(x.url, await bytesOf(x, C, get)); } catch { /* asked for again when it is needed */ } return early.size; }

/** A worker's file of this very build: the page carries their names (scripts/build.mjs), so an old copy in someone's browser is never started with a new page. */
export function workerFile(name, doc = globalThis.document) { try { return JSON.parse(doc.querySelector('meta[name="workers"]').content)[name] ?? name; } catch { return name; } }

/** The widest a picture need be, by its file's name: bumps and roughness less than colours (pictures.js). 0: as it is. */
export const detailOf = (u) => (/_(normal|orm|mask)(\.s)?\.webp$/.test(u) ? PICTURES.detailPx : 0);

export async function bytesOf(x, C = ASSETS, get = fetch) {
  if (!isLazy(x)) return x; if (early.has(x.url)) return early.get(x.url);
  for (let n = 1; ; n++) {
    try { const r = await get(x.url); if (!r.ok) throw new Error(`${x.url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); }
    catch (e) { if (n >= C.tries) throw e; await new Promise((ok) => setTimeout(ok, C.waitMs * n)); }
  }
}
/** The same as an ArrayBuffer of exactly those bytes (the engine's readers). */
export async function bufferOf(x) { const b = await bytesOf(x); return b.byteLength === b.buffer.byteLength ? b.buffer : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
