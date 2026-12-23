// The furniture worker (split build only): draws a room's furniture, pictures and rug (3D_engine's pen and the street kit's recipes) off the main thread, and hands
// back plain arrays. One message in, one out, by id.
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { furnishRoom, hangPictures } from '../../vendor/3d_engine/kits/street_1924/rooms/furniture.js';
import { packShapes } from './furnish.js';

self.onmessage = ({ data: q }) => { try { const pen = shapePen(q.seed); furnishRoom(pen, q.kind, q.room, { variant: q.variant, extras: q.extras }); hangPictures(pen, q.room.size, q.dress); const { shapes, move } = packShapes(pen); self.postMessage({ id: q.id, shapes }, move); } catch (e) { self.postMessage({ id: q.id, error: String(e?.message ?? e) }); } };
