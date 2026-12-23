// kind (registry.js) -> the port that draws it: (node material, values, { builder, material, geometry, object }) => sets its nodes.
import { weather } from './weather.js';
import { room } from './room.js';
import { sewn } from './sewn.js';
import { gear } from './gear.js';
import { skin } from './skin.js';
import { props, horse, horseHair } from './props.js';
import { liquid, edge } from './liquid.js';
import { ash } from './ash.js';
import { sky } from './sky.js';
import { flame } from './flame.js';
import { motes, puffs, plainPoints } from './dots.js';

export const PORTS = { weather, room, sewn, gear, skin, props, horse, horse_hair: horseHair, liquid, edge, sky, flame, motes, puffs, points: plainPoints, ash };
