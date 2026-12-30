# The Indian Journey: what the scenery people need

Source `indian.mov`. Beat b is at video second 9.2 + 0.75b. In the level file a beat is `at(b)` = b + 2.813.

## Units and places
- Path width 2 units. One beat of line = 9 units along the path (about 6.4 units of progress up the screen).
- Places are **(across, ahead)** from where the line is at that beat, on flat ground at path height: across + is screen left, ahead + is screen up. Screen up is world (+0.707, +0.707) in (x, z), screen left is (+0.707, -0.707).
- Measured with `w/place.py` through our own camera. Trust them to about +-4 units, worse in the harbour and far away. To measure anything else: `node indian/w/cams.cjs` (once, from the scratchpad), then `cd indian; python3 -I w/place.py BEAT x,y` with pixels of the frame at 640x360; `h=8` reads a point 8 units up.
- Sizes are judged by eye against the path (est.).

## Comparison tools
`S/duo3.sh "beats" name cols` puts ours above the video (shots/name.jpg). `python3 -I indian/w/blend.py "beats" name out.jpg cols` draws our path in green over the video. `python3 -I indian/w/inv.py from to step out.jpg` makes video sheets.

## Path heights and jumps (level units up from the start)
| beats | path top | note |
|---|---|---|
| start to 13.35 | 0 | farm ground is at path top (path reads as a groove) |
| 13.35, 14.75, 15.75 jumps | +0.8 each | up the crate stacks |
| 16.6 jump | +0.6 (3.0) | onto town ground |
| 20.15 | 2.5 | small step down |
| 50.25 to 51.5 | 0.5 | long jump from sand down onto the first ship |
| 58.65-61.35, 66.6-67.5, 74.35-75.5, 76.6-77.6 | 0.5 | ship to ship, ship to rocks |
| 89.6-91.1 | 0.5 | gap in the cave |
| 117.5-117.9 | 0.5 | tunnel to station |
| 149.45-150.3 | 0.5 | road to stepwell |
| 188 to end | 0.5 | |

The plain ground of the game is at -4.5, so the base shows the path as a wall. Put ground just under the path top where the video has ground (about 0.3 below; town ground y 2.2, station/city 0.2, garden 0.2). The path top in the video sits level with or barely above the land.

## Water level
| beats | surface | look |
|---|---|---|
| 51-78 | about 3 units under the decks (level file: y -2.6) | pale misty, #e5dbd7 far, #c6bbbe near, dark #4e455c by hulls, no waves, soft ragged foam edges |
| 78-84 | same, fading to dark in the cave mouth | |
| 150-188 | pool far below the stepwell path (y -2.6 in the level file, can go deeper) | teal grey #61878a to #c1c8c4, ragged pale edge, fades to white between walls |
| 188-219 | narrow channel just under the raised path (about 0.6 below), 7 units wide, under both lines | #4a6a6a to #8aa4a4 with white foam flecks. The level file has no water here: scenery draws the channel |

## Light and shadows
- Sun high, from screen left and slightly ahead: shadows fall to screen right and toward the camera, length about 0.7 to 1 x the caster height (pergola slats at 4-14, station cubes 118-125, garden towers 188-218). Suggested `sun: [20, 26, 6]`, then check against frame 12 and 197.
- City 126-149: long hard shadow bands across the road.
- Caves: no sun. Blue light from crystals 84-93, red glow from below right 94-112, warm haze from the tunnel mouth ahead 113-117.
- Haze is strong: far objects fade into the sky colour within about 60-90 units.

## Objects by beat

### 0-17 farm (ground #ebc5a0 lit, #9a5d3b in shade)
| object | beat, across, ahead | size (w x d x h) | colour | moves |
|---|---|---|---|---|
| thatched dome hut, 3-4 rings of flat plates | 0: 22,-6; also 8: -11,7; 12: -25,-14 | 12 across, 9 high | #e7be96 lit, #9a6353 shade | no |
| pergolas: 4 posts, 8-10 slats, open | 0-12, over and beside the path; post 0: -17,24 | 16 x 12 x 9 | #d7ad98 / #ca8b67, shade #653531 | no (line runs under, casts slat shadows) |
| straw bales in stacks and rows | 0: -6,-12; 12: -24,20 (rows); 4-8 under pergola | bale 6 x 3 x 2 | #dba66a, combed stripes | no |
| mauve yard walls with flat cap | both sides 0-17; 4: 9,-12 | 1.2 thick, 2.5 high | lit #c99a92, shade #4f2315 | no |
| little stacks of red bricks on walls | 0, 2, 14 | 2 x 1 x 0.6 | #c04a30 | no |
| clay pots, round with rim | 0: -6,14; 16: -13,-14 | 2.5 | #9a5d3b, rim #eac09b lit | one is broken, below |
| cobra pots (pot with black hooded snake) | 4: -7,-13 ; 8: 14,0 (two together 10) | pot 3, snake 3 high | pot #9a5d3b, snake #281410 | rise, below |
| pitchfork / rake, three tines, long pale pole | 0: 15,-14; 16: -18,-19 | pole 9 long | tines #281410, pole #a07050 | one flips, below |
| crate / bale tower the line climbs | 12: 2,12; 16: 0,4 | 6 x 6, up to 3 high in steps | #dba66a top, #9a5d3b side | no |
| A-frame trestle (big dark beam close to camera) | 8 right of screen, 12 left | 12 high | #7a3a22 | no |

### 17-50 town (haze #eacfb6, ground #e3b283 / shade #9e6a48)
Flat roofed box houses with raised rim, dark square windows and doors, 2-3 storeys (8-14 high), or slanted ribbed tin roofs on posts. Houses stand 10-28 units to each side; the lane between them is 8-14 wide.
| object | beat, across, ahead | colour |
|---|---|---|
| wide trench/wall line crossing the screen | 17-24, just past the crates | #a9765a |
| house with blue-grey tank, "10%" on the step beside | 20: 22,-4; 24: 27,-22 | roof #b29187, wall #be9da5 |
| tall brown house with outside stair | 20: -12,17; 24: -25,8 | #a07858, stair #c9a8a0 |
| tin roofs (ribbed, pale) | 24: 26,23; 40: 20,-1; 34-38 right | #e7cec0 |
| dark red house | 30: 22,20 | #7a2a20, shade #420d0a |
| mauve house with big blue drum tank | 30: -22,16 | wall #be9da5, tank #194e8b |
| bright red flat roof | 36: 10,-10 | #c14931, rim #5a1008 |
| grey-mauve flat roof | 36: -16,-13 | #cbaea4 |
| sage green house with stairs | 36: -24,26; 40: -20,-4 | #8fa392, shade #696f60 |
| big brown house with long stair, teal water jar on next roof | 44-49: 30,-1 ; stair 15,11 | #5a3328, roof #bea795, jar #7fb0b0 |
| laundry lines: two X posts, hanging cloths | 26 left of lane, 30: 22,16; 40: -11,8 | cloths navy #2c3a5c, mustard #c89020, sage, salmon, maroon |
| clay pots | every 3-5 beats beside the lane, 30: 13,9 | #9a5d3b |
| pastel cubes in clumps on the lane | all of 20-44, 4-10 per clump, size 1.4 | #e8d070, #d090c0, #90b090, #a0a8b8 |
| wooden slat rack across part of the lane | 40-46 (screen right of lane) | #8a4a38 |
| crown outlines on the ground | 40-43 beside the lane | |

### 49-52 the ground breaks (see movements)

### 51-78 harbour (sky #fbf9f3)
- Container ships: dark mauve-grey deck #5d485b, hull #4e455c with a pale lower strake, pointed bow. About 30-36 wide (the 54 deck measures 17 wide near the camera, est. from two points) and 90-120 long. The line runs along the deck. Four or five more ships moored around, fading into haze.
- Containers on deck, 7 x 3 x 2.5, stacked 1-3: red #c14931/#a54b41, purple #6e5a7c, sage #8aa08a, blue #7a9ab0, white-pink #e6d8d0, yellow #f3e476. They stand right up to the groove but never on it.
- Red and white lighthouse (8 sided, stripes, window, pale cone roof), about 9 wide, 40 high, stands in the water between ships; 54: -6,50 and 59: -13,-8. The camera swings round it 56-66. Reds #6d0b02 / #a82a1a, white #e7d1c9.
- Masts with rigging lines on each deck (54: 3,-4), 18 high, #745350.
- Small sailboats with one tan triangle sail #dea486, 12 long, on the water.
- Gulls (white with dark wingtips) gliding at mast height, 56-72.
- Far left 64-69: an empty stretch of the path and sand behind (decor).

### 75-117 rocks and caves
- 75-84: big faceted grey-mauve rock slabs #a28b8f / #565172 around the path, a tall pointed cave mouth ahead with light inside; rocks at 72: -19,21.
- White wire cube with a red heart floating beside the path, 75-83 (right of line) and 150-157, 196-203. Size 2. Spins. It is a pickup-like decoration only.
- 84-93 blue cave: faceted walls #23387a / #463c5a, roof dark #170c0c, thin cyan crystal spikes #3fbaf7 high on the walls (about 2 x 2 x 14), seated statues with pointed crowns in niches (86: -18,34; 92: -42,-2; 8-12 high), dark boulders along the groove, bats at 83.
- 93-104 red cave: walls #7f170b lit / #180710 shade, statue niches on the left at 100, two glowing orange rock heaps right of the path (#fca635 top, #c61a07), red smoke from below right.
- 105-112: larger statues on rock plinths right beside the path (108: -4,-5 one with "50%" on its plinth), dim #7c170f.
- 112-117: cone shaped boulders both sides of a narrow ledge, dusty warm light from the tunnel mouth ahead.

### 117.25-125.25 station (cut in and out)
- Long pale platform #bdafb3 about 26 wide, the path on it; pastel cubes (1.6) scattered along both sides of the path, a few per beat.
- Rail tracks on both sides, pale sleepers #b8aaae, about 8 wide, below platform level.
- Blue trains #3681ab with pale roofs #d9d3d5, 9 wide, carriages about 30 long: one along the left side (120.25: 33,-30), another on the right from 123.
- Power poles #48343e with two cross arms and sagging wires, about 22 high, every 40 units (120.25: 14,-8).
- Far domed monument with 4 minarets, sand coloured silhouette in the haze (screen top at 122-125).

### 125.25-149.5 city (cut in)
- Road #3b3140 to #6e5a62 with white dashes, zebra crossings, olive verges #b7aa58, pale pavement #d4d3d6. Cross streets at 127, 131.5, 134, 136. The path lies along the road.
- White and grey tower blocks #e9eaef lit / #9e969f shade with grids of dark blue windows #2c3a5c, 20-30 wide, 25-60 high, about 28-32 to each side (140.5: 29,-4 and -30,7).
- White domed civic buildings 128-145 (screen left at 128-131, right at 140-145).
- Yellow taxis (3 x 5 x 2), cream buses (3.5 x 9 x 3), driving along the road both ways; dark and white small cubes at crossings; mint awnings #b8f4c8.
- "60%" on the pavement at 129, crown on a roof corner at 127.5.

### 149.5-188 stepwell
- Huge cream walls #e0d4b8 (shade #745c50) with diamond lattices of little steps #c9ad8c / #998377, rising from far below on both sides of a gap 25-40 wide (165: walls at 17,5 and -10,-10; 175: 17,-6 and -23,-6). The walls fade to white downward.
- "70%" on the road end at 149.5, "80%" floating far ahead at 175.
- 180-186: a gateway frame and stepped bridge with pastel cubes where the path crosses (184: 12 wide deck under the path).

### The fake path, 149.5 to the end
- A second groove identical to the true one (same corners, dark mauve #8d5850) with its own salmon line #fca38a that draws itself in step with the player.
- At the road end the true line lands in the LEFT groove; the other carries straight on to the right of it.
- 150-155: salmon to the right of tan, offset about 5 units across.
- 157.5-165: the two run so close they merge and cross (tan passes over); at 160-163 salmon is below/left.
- From 167 on salmon is to the LEFT of tan, offset 5 units (170-178), closing to about 3 (182-218). Both run into the palace door.
- It must never be walkable or block the line.

### 188-219 garden
- Pink-red ringed minaret towers: #9d504b body, #fcbda7 ring collars, grey-white band #8b8494, round disc cap with a spike. 5 wide, about 30 high. In pairs 11-21 to each side (188: 16,-8 and -11,4; 200: 21,3 and -16,-3), a pair about every 6 beats; none after 209.
- Low poly trees: round blobs #9ab47a/#566a3e, 4-6 across, and tall cypress columns 2 x 8. Dense from 196, very dense 209-218, 10-30 from the path.
- Stepped pale garden terraces #e0d0ae with zigzag edges following the channel.
- Pastel cubes (1.6) in two loose rows along the channel.
- "90%" flat on the ground at 195-197. Crown outline at 187-188.

### Ending, 212-230
- White palace with a big onion dome and arched doorway on a white square platform, 4 white minarets (#f8e7ce lit, #c5b3aa shade). At 218 the platform edge is about 24 ahead, minarets at +54 and -44 across. About 100 wide, 70 high.
- For now the level ends in the normal pyramid; it should become this palace with the line running into the door (arrives about beat 219).
- After the finish the camera pulls far back and low; a soft orange silhouette of two faces fades into the sky from 221.

## Movements (exact beats)
| what | start | end | how |
|---|---|---|---|
| first cobra rises | -1 | -0.3 | straight up out of the pot |
| second cobra rises | 2.3 | 3.0 | same |
| rake flips | 8.4 | 8.75 | swings about its tine end through upright, lands leaning the other way (about 150 degrees) |
| pot knocked off its stand | 8.8 | 9.4 | tumbles, breaks in two brown shards that stay (still there at 14) |
| gem appears from the pot | 9.8 | collected 10.5 | |
| sand cracks into big flat slabs | 50.0 | 51.5 | cracks at 50.0-50.25 under a pale yellow flash (peak 50.75), slabs tilt and slide apart and sink, ships and sea clear by 51.5-52 |
| gulls glide | 56 | 75 | slow circles |
| bats | 83 | 84 | small dark flock crossing |
| loose rocks tumble and hang in the gap | 93 | 103 | dark rocks turning slowly ahead of the line 93-99, orange ones bobbing right of it 96-103 |
| trains slide along the platform | 119 | 125 | left train comes into view 119.5-121, roof passes under the camera 122.5, right one 123-125 |
| taxis and buses drive | 126 | 149 | steady |
| wire cube spins | 75-83, 150-157, 196-203 | | |
| salmon line draws itself | 149.5 | 219 | with the player |
| sky silhouette fades in | 221 | 227 | |

### Coloured powder bursts
Soft cloud 10-16 across, pops up beside the lane in about 0.25 beat, fades over about 1.5 beats. Colours: pink #ff3ca8 (pale #ff9ae0), green #8dde5f, yellow #ffe030, teal #5fe0d0, white, orange #ffb830.
- Town (beat colour): 17.5 pink, 19 green, 20.25 white, 20.75 pink, 21.75 green, 22.25 pink, 22.75 teal, 24 orange, 26.25 teal, 26.75 pink, 28 yellow, 28.5 pink, 30 green, 30.5 yellow, 32 teal, 32.5 pink, 33.5 yellow, 35 pink, 36.5 teal, 37 yellow+green, 42.75 green, 44 pink, 46 yellow, 46.75 teal, 48 pink.
- Garden: about one or two every 1-2 beats from 188 to 218, usually a pair left and right: 188 green, 190 pink, 190.5 teal+orange, 194 pink+green, 197 pink+green, 198 big pink that covers the view, 200 teal+yellow, 203 yellow+pink, 206 pink, 209 pink+yellow, 212 orange+teal, 215 pink, 218 teal+orange.

## Camera notes for placing
- The view swings far round the lighthouse (56-66), along the train platform (118-124.875, looking screen left up to yaw 104) and turns about in the stepwell (155-164, yaw near 10). Things must look right from those sides.
- Town and city zoom in and out on the beat (town far 17-25, near 25.5-34, far 34.5-35.5, near 36, far 37.5-38.5, near 39-47; city 133-139). Far views see 2 times as much ground, so dress 50 units each side.
- Cuts: 117.25, 124.875, 125.25.

## Percent and crown marks (beside the path)
10% 20-24, 20% about 41, 30% about 62-65, 40% 83.5-86, 50% 108, 60% 129, 70% 149.5, 80% 172-176, 90% 195-197. Crowns 43.25, 127.5, 187.
