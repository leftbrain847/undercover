// kind (registry.js) -> the port that draws it: (node material, values, { builder, material, geometry, object }) => sets its nodes.
import { weather } from './weather.js';
import { room } from './room.js';
import { sewn } from './sewn.js';
import { props, horse, horseHair } from './props.js';
import { sky } from './sky.js';

export const PORTS = { weather, room, sewn, props, horse, horse_hair: horseHair, sky };
