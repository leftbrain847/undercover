// The street kit's props and horse as bytes (phone copies: the .s.gltf, its .bin and the colour + normal jpgs), inlined by the build (`?bytes`).
// Bundle only: node tests import street_kit.js, never this file. A prop you add to STREET_KIT.props needs its files here (tests/street_kit.test.mjs checks the pairs).
// The wooden barrel set (1.4 MB) is left out: the steel drum is the game's barrel. The rusty trash can's textures are left out too.
import barrel_03_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_03/barrel_03_1k.s.gltf?bytes';
import barrel_03_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_03/barrel_03.bin?bytes';
import barrel_03_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_03/textures/s/barrel_03_diff_1k.jpg?bytes';
import barrel_03_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_03/textures/s/barrel_03_nor_gl_1k.jpg?bytes';
import barrel_stove_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_stove/barrel_stove_1k.s.gltf?bytes';
import barrel_stove_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_stove/barrel_stove.bin?bytes';
import barrel_stove_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_stove/textures/s/barrel_stove_diff_1k.jpg?bytes';
import barrel_stove_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/barrel_stove/textures/s/barrel_stove_nor_gl_1k.jpg?bytes';
import wooden_crate_01_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/wooden_crate_01/wooden_crate_01_1k.s.gltf?bytes';
import wooden_crate_01_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/wooden_crate_01/wooden_crate_01.bin?bytes';
import wooden_crate_01_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/wooden_crate_01/textures/s/wooden_crate_01_diff_1k.jpg?bytes';
import wooden_crate_01_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/wooden_crate_01/textures/s/wooden_crate_01_nor_gl_1k.jpg?bytes';
import painted_wooden_bench_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/painted_wooden_bench/painted_wooden_bench_1k.s.gltf?bytes';
import painted_wooden_bench_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/painted_wooden_bench/painted_wooden_bench.bin?bytes';
import painted_wooden_bench_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/painted_wooden_bench/textures/s/painted_wooden_bench_diff_1k.jpg?bytes';
import painted_wooden_bench_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/painted_wooden_bench/textures/s/painted_wooden_bench_nor_gl_1k.jpg?bytes';
import street_lamp_01_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/street_lamp_01/street_lamp_01_1k.s.gltf?bytes';
import street_lamp_01_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/street_lamp_01/street_lamp_01.bin?bytes';
import street_lamp_01_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/street_lamp_01/textures/s/street_lamp_01_diff_1k.jpg?bytes';
import street_lamp_01_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/street_lamp_01/textures/s/street_lamp_01_nor_gl_1k.jpg?bytes';
import metal_trash_can_gltf from '../../vendor/3d_engine/kits/street_1924/assets/models/metal_trash_can/metal_trash_can_1k.s.gltf?bytes';
import metal_trash_can_bin from '../../vendor/3d_engine/kits/street_1924/assets/models/metal_trash_can/metal_trash_can.bin?bytes';
import metal_trash_can_diff_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/metal_trash_can/textures/s/metal_trash_can_diff_1k.jpg?bytes';
import metal_trash_can_nor_gl_1k from '../../vendor/3d_engine/kits/street_1924/assets/models/metal_trash_can/textures/s/metal_trash_can_nor_gl_1k.jpg?bytes';
import horse_gltf from '../../vendor/3d_engine/kits/street_1924/assets/animals/horse/horse.s.gltf?bytes';
import horse_bin from '../../vendor/3d_engine/kits/street_1924/assets/animals/horse/horse.bin?bytes';

export const STREET_BYTES = {
  barrel_03: { gltf: barrel_03_gltf, bin: barrel_03_bin, images: { 'textures/s/barrel_03_diff_1k.jpg': barrel_03_diff_1k, 'textures/s/barrel_03_nor_gl_1k.jpg': barrel_03_nor_gl_1k } },
  barrel_stove: { gltf: barrel_stove_gltf, bin: barrel_stove_bin, images: { 'textures/s/barrel_stove_diff_1k.jpg': barrel_stove_diff_1k, 'textures/s/barrel_stove_nor_gl_1k.jpg': barrel_stove_nor_gl_1k } },
  wooden_crate_01: { gltf: wooden_crate_01_gltf, bin: wooden_crate_01_bin, images: { 'textures/s/wooden_crate_01_diff_1k.jpg': wooden_crate_01_diff_1k, 'textures/s/wooden_crate_01_nor_gl_1k.jpg': wooden_crate_01_nor_gl_1k } },
  painted_wooden_bench: { gltf: painted_wooden_bench_gltf, bin: painted_wooden_bench_bin, images: { 'textures/s/painted_wooden_bench_diff_1k.jpg': painted_wooden_bench_diff_1k, 'textures/s/painted_wooden_bench_nor_gl_1k.jpg': painted_wooden_bench_nor_gl_1k } },
  street_lamp_01: { gltf: street_lamp_01_gltf, bin: street_lamp_01_bin, images: { 'textures/s/street_lamp_01_diff_1k.jpg': street_lamp_01_diff_1k, 'textures/s/street_lamp_01_nor_gl_1k.jpg': street_lamp_01_nor_gl_1k } },
  metal_trash_can: { gltf: metal_trash_can_gltf, bin: metal_trash_can_bin, images: { 'textures/s/metal_trash_can_diff_1k.jpg': metal_trash_can_diff_1k, 'textures/s/metal_trash_can_nor_gl_1k.jpg': metal_trash_can_nor_gl_1k } },
  horse: { gltf: horse_gltf, bin: horse_bin, images: {} },
};
