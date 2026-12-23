# The general's house is one place (2026-12-23)

J asked for a real staircase and took the guide's plan (questions_for_j.md 3): kitchen and hall below; dining room, quarters and balcony above.

- `src/town/house.js` says where each room stands in the house and what is open between them, and makes one walkable house of it with 3D_engine `floors.js`. The rooms keep
  their own plans, frames and stations (`rooms.js`), so everything the sim knew about a room still holds.
- `src/sim/house_run.js`: you walk from room to room and up the stairs; so do the general, his guards and the staff. Between rooms a person is `at` a spot in `hall`. Someone upstairs with
  business in the town sets off `house.lead` minutes early, so the day keeps its times.
- `src/render/house_view.js`: the hall, the landing and the staircase, and which rooms are drawn from where you stand.
- It is on in `gameConfig()` only (`TOWN_NOW` in `src/sim/config.js`). `SIM` and `PLAY` keep the rooms apart, joined by passages, because older tests pin that.
- The hall's light is baked in two halves: `node scripts/bake_rooms.mjs ../3d_engine hall_low hall_up`.
