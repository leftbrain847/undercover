# The WebGPU version, behind a switch

- **What it is** (J, 2026-12-23): the same game drawn by three.js's WebGPU renderer instead of WebGL2, to compare start time, smoothness and looks on his iPhone. It is a trial: the normal page is what everyone gets, and nothing about it depends on this.
- **How to open it:** add `#webgpu` to the page's address, and `#stats` to the normal one. Then reload (changing only what follows `#` does not reload a page). Both show one line under the map: which graphics, how long the start took, the average and the worst picture of the last five seconds, and the resolution (`x2` is full; the game lowers it by itself when it runs slow, so compare that too).
- **If WebGPU is missing or does not start**, the normal page starts and says so in the console. If it gives up later (the phone takes the graphics away, or pictures keep failing), a line says so and the page starts over as the normal one; it stays that way until the tab is closed (`src/gpu/stop.js`).

## How it is built

- `npm run build:split` makes a second set of scripts in `g/`, from the same game files, with `three` meaning `src/gpu/three.js`. The page picks one at the start (`src/gpu/choose.js`, written into the page); the second is only fetched with the switch. Pictures, models and workers are shared. The one-file page has no WebGPU version. The page still asks for the normal scripts first (0.8 MB packed) and then the second ones (0.9 MB), so on a slow line compare a second visit, when both are in the browser's cache.
- **No game or engine file knows about it.** `src/gpu/renderer.js` answers what the game asks of a WebGL renderer. three.js asks `src/gpu/materials.js` for the node version of a material when a mesh first wears it; the hand-written looks are recognised by their uniforms (`registry.js`) and drawn by a port in `src/gpu/ports/`, reading the same live uniforms. A material nobody ported still draws, plainly (a whole shader of its own draws nothing), and is listed in `undercoverDebug.renderer.library.unported`.
- **A change to a shader in the engine needs the same change in its port.** A test holds that every look is recognised and has a port, not that the two look the same: compare pictures.
- **Tone curve, screen colours and fog are put on in each material** (`light_out.js`), as WebGL does, not on the finished picture as three.js does by default: glass and glow blend the same, and the phone does not hold a second, larger picture.
- **Limits that shaped it:** eight vertex buffers (sewn clothes share some: `geometry.js`), twelve lists of numbers a shader (`values.js pack`), points are one pixel wide (`points.js` draws squares), an ImageBitmap is turned over by `flipY` where WebGL ignores it (`renderer.js`).

- **Pictures are packed on the graphics chip** (`pack.js`, `pack_shader.js`: the engine's encoder as a compute shader), before the shader that shows them is made, because making it sends them. At the start gate: 321 MB of pictures unpacked, 130 MB packed. `#webgpu&unpacked` compares.
- **Trying it in Chrome on a machine without a graphics chip** needs `--enable-unsafe-webgpu --use-angle=swiftshader --enable-features=Vulkan --use-vulkan=swiftshader`. With only the first, Chrome's graphics process dies at the first picture of any WebGPU page, an empty one too.

## What is ported

Sky and stars, weathered ground and walls, light in the rooms (both kinds), sewn clothes, drawn outfits, skin, limbs that keep their width, baked props, horses and their hair, the fountain and its edge, flames, sparks, puffs, smoke and dust, the ash after the cannon, the wall that is cut away, sun shadows, priming while you play, the title's progress. Hair and eyes need no port: this game's are plain materials.

## What is not

- In the drawn outfits: the close-up jersey and denim weaves and a sewn-on number's shadow. No outfit in this game uses them.
- In the skin: the lab's view of its regions.
- Shadows of bent limbs use three.js's own skinning, so a shadow's elbow is a little thinner.
