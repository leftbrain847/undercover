# The title screen and the start

- **Why:** on J's iPhone (2026-12-23) the start hung at 92% for about 10 seconds, then lagged for 8 after dropping in. At 92% the graphics driver was making 55 shaders at once; in town it made 26 more while 30 groups of people, rooms and props came in.
- **Everything the first minutes need is made ready behind the title** (`src/render/title.js`): shaders a few at a time, then what is around you, then two pictures nobody sees. Then you tap.
- **The surroundings hold the start 15 seconds at most**, for a bad line; the rest comes in as you play.
- **The clock starts at the tap**, not before.
