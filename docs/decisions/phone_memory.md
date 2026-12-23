# Phone memory

- **What happened** (J's iPhone, 2026-12-23, build c6d7992): some minutes in, every textured surface went black; plain-coloured pieces and signs still drew. Not reproduced on a phone here; the likely cause is iOS taking the graphics away for memory. That build held about 510 MB of textures plus a decoded copy of each.
- **A picture is let go of once the GPU has it** (`src/render/pictures.js`), and its compressed file is kept.
- **If the graphics are lost, every picture is decoded and sent again**, and what polished things mirror is drawn again.
- **Props' and horses' bumps and roughness are 512 px, townsfolk 768 px**; colours keep their size.
- **The outdoor files are fetched after the start, one at a time**, so nothing outdoors waits for the network.
- About 400 MB of textures at the busiest spots. Before adding more sets, measure it: this is the limit to watch.

## Packed pictures (2026-12-23, later)

- On a chip that has ASTC (every iPhone since the 6, nearly all Androids) a picture is packed into it on the GPU as it arrives (3D_engine `pack_textures.js`): one byte a dot in place of four. Measured: about 90 to 120 MB of pictures at nine places in town, where it was about 300 to 390.
- J had agreed to a build tool that makes phone-format files. This needs none, and the download stays as it is: ready-made files would have been about four times the size.
- `#unpacked` in the address turns it off, to compare. After lost graphics every picture is decoded and packed again (tested with a forced loss).
- The townsfolk's pictures and shaders are now made ready before they appear; before, they were sent the moment someone was first drawn.
