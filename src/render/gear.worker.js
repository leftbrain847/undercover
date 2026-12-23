// The clothes worker (split build only): fits outfits to the body off the main thread (3D_engine gear_worker.js), so nobody walking
// up costs a frame. The page's first message is the body's files; after that every message is a piece of clothing to fit.
import { readFigureAssets } from '../../vendor/3d_engine/figures.js';
import { serveGear } from '../../vendor/3d_engine/gear_worker.js';
import { outfitOf } from './outfits3d.js';

self.onmessage = ({ data }) => serveGear(self, async () => ({ assets: await readFigureAssets({ body: 'players/body.gltf', read: async (p) => data.files[p.replace(/^\.\//, '')], textures: false }), outfitOf }));
