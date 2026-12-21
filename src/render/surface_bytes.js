// The street kit's phone copies (512 px colour + normal jpgs) as bytes, inlined by the build (`?bytes`, scripts/build.mjs). Bundle only:
// node tests import surfaces.js, never this file. Add a surface to SURFACES and to this list together (tests/surfaces.test.mjs checks).
import dirt_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/dirt/s/diff.jpg?bytes';
import dirt_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/dirt/s/nor.jpg?bytes';
import worn_planks_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/worn_planks/s/diff.jpg?bytes';
import worn_planks_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/worn_planks/s/nor.jpg?bytes';
import concrete_floor_02_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/concrete_floor_02/s/diff.jpg?bytes';
import concrete_floor_02_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/concrete_floor_02/s/nor.jpg?bytes';
import brick_pavement_02_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/brick_pavement_02/s/diff.jpg?bytes';
import brick_pavement_02_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/brick_pavement_02/s/nor.jpg?bytes';
import red_brick_03_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/red_brick_03/s/diff.jpg?bytes';
import red_brick_03_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/red_brick_03/s/nor.jpg?bytes';
import brick_wall_001_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/brick_wall_001/s/diff.jpg?bytes';
import brick_wall_001_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/brick_wall_001/s/nor.jpg?bytes';
import painted_plaster_wall_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/painted_plaster_wall/s/diff.jpg?bytes';
import painted_plaster_wall_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/painted_plaster_wall/s/nor.jpg?bytes';
import distressed_painted_planks_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/distressed_painted_planks/s/diff.jpg?bytes';
import distressed_painted_planks_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/distressed_painted_planks/s/nor.jpg?bytes';
import rusty_metal_02_diff from '../../vendor/3d_engine/kits/street_1924/assets/tex/rusty_metal_02/s/diff.jpg?bytes';
import rusty_metal_02_nor from '../../vendor/3d_engine/kits/street_1924/assets/tex/rusty_metal_02/s/nor.jpg?bytes';

export const SURFACE_BYTES = {
  dirt: { diff: dirt_diff, nor: dirt_nor },
  worn_planks: { diff: worn_planks_diff, nor: worn_planks_nor },
  concrete_floor_02: { diff: concrete_floor_02_diff, nor: concrete_floor_02_nor },
  brick_pavement_02: { diff: brick_pavement_02_diff, nor: brick_pavement_02_nor },
  red_brick_03: { diff: red_brick_03_diff, nor: red_brick_03_nor },
  brick_wall_001: { diff: brick_wall_001_diff, nor: brick_wall_001_nor },
  painted_plaster_wall: { diff: painted_plaster_wall_diff, nor: painted_plaster_wall_nor },
  distressed_painted_planks: { diff: distressed_painted_planks_diff, nor: distressed_painted_planks_nor },
  rusty_metal_02: { diff: rusty_metal_02_diff, nor: rusty_metal_02_nor },
};
