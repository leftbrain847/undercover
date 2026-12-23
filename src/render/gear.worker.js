// The clothes worker (split build only): fits outfits to the body off the main thread (3D_engine gear_worker.js), so nobody walking
// up costs a frame. The page's first message is the body's files; after that every message is a piece of clothing to fit.
import { readFigureAssets } from '../../vendor/3d_engine/figures.js';
import { serveGear } from '../../vendor/3d_engine/gear_worker.js';
import { outfitOf } from './outfits3d.js';
import { createSewn, SEWN } from './sewn.js';
import { CLOTHES_BYTES } from './clothes_bytes.js';
import { bufferOf } from './assets.js';

// Sewn clothes are asked for as 'sewn:<key>': their files are read here first (the browser already has them), then fitted like any other.
let sewn = null; const port = { postMessage: (m, move) => self.postMessage(m, move), onmessage: null }, dressed = (id) => (id.startsWith(SEWN.id) ? sewn.outfit(id.slice(SEWN.id.length)) : outfitOf(id));
self.onmessage = ({ data }) => {
  const made = readFigureAssets({ body: 'players/body.gltf', read: async (p) => data.files[p.replace(/^\.\//, '')], textures: false }).then((assets) => { sewn = createSewn(assets, CLOTHES_BYTES, bufferOf, { textures: false }); return { assets, outfitOf: dressed }; });
  serveGear(port, () => made);
  self.onmessage = async (e) => {
    const q = e.data; if (q.outfit.startsWith(SEWN.id)) try { await made; await sewn.load(q.outfit.slice(SEWN.id.length), { near: q.level === 'body' }); } catch (err) { self.postMessage({ n: q.n, error: String(err?.message ?? err) }); return; }
    port.onmessage(e);
  };
};
