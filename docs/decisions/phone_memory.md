# Phone memory

- **What happened** (J's iPhone, 2026-12-23, build c6d7992): some minutes in, every textured surface went black; plain-coloured pieces and signs still drew. Not reproduced on a phone here; the likely cause is iOS taking the graphics away for memory. That build held about 510 MB of textures plus a decoded copy of each.
- **A picture is let go of once the GPU has it** (`src/render/pictures.js`), and its compressed file is kept.
- **If the graphics are lost, every picture is decoded and sent again**, and what polished things mirror is drawn again.
- **Props' and horses' bumps and roughness are 512 px, townsfolk 768 px**; colours keep their size.
- **The outdoor files are fetched after the start, one at a time**, so nothing outdoors waits for the network.
- About 400 MB of textures at the busiest spots. Before adding more sets, measure it: this is the limit to watch.
