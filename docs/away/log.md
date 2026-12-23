# Log, away run 2026-12-23 (0.0.08)

One line per merge: time (ET), repo and PR, what.

- 01:45 3D_engine #176 the flaky memory check confirms a failure before it counts (J approved)
- 01:47 3D_engine #177 motion checker, film strips and a gallery (MO1)
- 01:44 undercover #138 load, draws and memory measured by scene (UC1)
- 01:50 3D_engine #179 streaming detail, clothes fitted off the main thread
- 01:55 3D_engine #180 new things reach the GPU before they are seen
- 01:58 undercover #140 split build and streaming (its PR reports a 6 second start, was 15, in this software-rendered workspace)
- 01:59 3D_engine #181 limbs keep their width when they bend
- 02:11 3D_engine #183 base kit pipeline
- 02:15 3D_engine #186 rooms with mouldings, real floors, baked light
- 02:23 3D_engine #187 gaits rebuilt, stand to sprint, and nine ways of walking (jog, run and sprint still score 3 of 5: a second pass is coming)
02:01 | undercover #138 | UC1: a script that measures bytes, load, draws and memory by scene, and the first numbers
01:50 | 3D_engine #179 | streaming detail (one controller) and clothes fitted in a worker
01:57 | 3D_engine #180 | shaders, textures and geometry reach the GPU before they are seen
02:03 | undercover #140 | UC2: split build, detail that streams in, first playable 15.2 s to 6.0 s (software), 4.9 MB
02:17 | 3D_engine #186 | room shells with mouldings and thick walls, 16 indoor surfaces, baked room light
02:28 | 3D_engine #189 | room walls built a step at a time
02:12 | 3D_engine #183 | The prop pipeline: detailed shape to small baked mesh.
02:22 | 3D_engine #185 | Shared gallery viewer for every lane.
02:41 | 3D_engine #188 | Baked prop sets: loader, three detail levels, full textures up close.
02:53 | 3D_engine #192 | First five baked pieces, in the street kit (replaces #182 and #184, both closed).
03:44 | 3D_engine #201 | Sewn clothes: hero and prisoner cut, sewn and draped (replaces #178, closed). Independent score 2.5 of 5 each, under the bar, merged as better than today's.
03:37 | 3D_engine #199 | Fine grain on close-ups of baked props.
03:57 | 3D_engine #200 | Kitchen set (5 items), finer wood grain and cloth weave.
04:11 | 3D_engine #208 | Kitchen fittings (4 items).
04:17 | 3D_engine #203 | Detailed horse: four gaits, harness, saddle. Rebuilt once after scoring 2.5; now 3 of 5, under the bar, merged as better than the old one.
04:18 | 3D_engine #210 | Barracks set (5 items).
04:15 | PL gallery | https://claude.ai/artifact/EhN9nwZr6m11dBz61MzwDM (private), 19 items so far; it grows as sets merge.
03:12 | 3D_engine #190 | Hands with real fingers and 22 grips.
03:24 | 3D_engine #196 | The acts builder and 13 kitchen acts.
03:30 | 3D_engine #197 | 28 acts at the table, on duty and in the office.
03:34 | 3D_engine #198 | 31 climbing, stealth and everyday acts.
03:59 | 3D_engine #205 | 8 riders and drivers; 7 starts, stops and turns.
04:08 | 3D_engine #206 | Player makes about half the garbage a frame it did (not zero); every pose identical.
04:24 | 3D_engine #209 | Wall climb rebuilt: his head no longer goes into the wall. 2 to 3 of 5, under the bar.
04:26 | 3D_engine #212 | Runs: arms in time with the legs.
04:33 | 3D_engine #215 | Two people: handshake, envelope, helping a hurt man, walking a prisoner. All at 3, under the bar.
04:47 | 3D_engine #222 | Motion gallery people have faces, hair and their own skin.
04:51 | 3D_engine #220 | Runs twist in the trunk, the stand shifts its weight. Jog, run and sprint score 4 of 5.
04:57 | MO gallery | https://claude.ai/artifact/3gJn9X3KCMCvLPdoJ7jWH6 (private). 108 motions, 3 more that are variants (other wall heights), and the hands with 22 grips. 48 reach the bar of 4, 56 are at 3, 4 at 2, none at 5.
05:05 | 3D_engine #223 | Sewn army (3 cuts, 5 variants), mechanic (variant), hero and prisoner second pass. Scores 2 to 3 of 5, under the bar; merged as better than main's in blind pairs (hero tied).
