# Requests from 30 December 2026

Everything asked for in one message, with the exact words where they matter. Tick a line when it is live on `main`. Beats of The Indian Journey count from its first corner (`at(beat)` in the level file adds 2.813).

## The owner's answers (picker)

- Songs: "Uploader chooses": a tick box "Let others use this song and tap map" when uploading, then a song list in the editor after an admin approves. The admin can always use all of them
- The Indian Journey from the bus stops to the end: "Festival night". Plan in `FESTIVAL.md`
- `migrations/006`: run it through the connector once it is ready
- Ultra: glow, soft shading in corners, light colour polish, and sunbeams. No blurred background

`JOBS.md` holds the rules the helpers work by. S in it is a scratch directory.

## Already agreed, was being built when this list came in

- [x] The old scores of Lantern Garden, and those of Dazzling and Skyline from before their longer versions, are removed
- [x] Remade levels: moving or deleting a solid piece of original scenery also moves or removes what the line stands on or crashes into, "so what looks solid is solid". Design below
- [x] Remade levels: original scenery pieces can be animated like things a player adds. Design below

## The Piano (seen at about 80%)

- [x] "Why are there hammers in the background at the bottom of the scene? There should not be hammers stationary there. They should be the ones that's animating and coming up towards the strings and hitting the strings, and the strings should also vibrate as the hammers hit those strings." So: no still hammers (`js/game/piano.js`, the still rows), every hammer strikes, every struck string vibrates

## Graphics

- [x] "Ultra setting should have post-processing"
- [x] Shadows: "Why are the shadows only appearing near where the line is? Why isn't the shadow showing up for the entirety of where the camera can see?" (seen in the town of The Indian Journey, for all levels)

## Skyline

- [x] "When the hot air balloons light up, their lighted up round ball thing is placed slightly lower than their actual model" (`js/game/skyline/night.js`)

## The Indian Journey

- [x] The start (farm): "the line is blocked a lot, so this makes it extremely hard to see where's the line going. So don't block the line as much, please." (screenshot: straw bales and the pergola in front of the line, low camera)
- [x] The hay bales in the farm, beats 13 to 17: "I think it's best that this part also doesn't have jumping at all"
- [x] "There should not be a jump at 10%" (town, about beat 20)
- [x] The lighthouse in the harbour: "doesn't have a hole for the line to jump into, and when the line is within the lighthouse, it's supposed to have 2 taps according to the rhythm of the music of the melody before it leaves the lighthouse onto the next platform" (about beats 58 to 62)
- [x] "The platforms here with boxes are meant to be container ships, not just platforms with boxes"
- [x] Entering the city, about beats 124.9 to 126, 60%: the camera jumps to its new angle while the station with the trains is still showing. "The scene change and the camera switching to this camera angle should happen at the same time and not separately"
- [x] From the bus stops in the city on (just after 60%, about beat 134) to the end: "I want you to go crazy with the design and the animations, because the original recording, the camera kind of go a little bit too crazy. So I want you to change the design a bit, but I want you to also follow the original recordings tapping to the melody." So: new design, calmer camera, same corners
- [x] The stepwell, where a second line runs beside the player's: it "is not supposed to converge like this ... I want this part removed and changed to some other design so that it doesn't copy exactly to the original. So it's actually a fan-made version of the game"

## Tap maps

- [x] "Every track that is uploaded to the site, it can also be accompanied by a tap map." A tap map is the times someone taps to the melody or rhythm of a track
- [x] It can be automatic ("most likely terrible") or tapped by the player. When a user uploads a track, the site asks if they also want to upload a tap map
- [x] It is sent in with the track, "so that it can be used for anyone who wants to create a custom level, or for me as the admin to create an official level". Custom levels can already be made official
- [x] It is called Tap Map, not Tab Map

## Paths tapped by an admin

- [x] In the admin page an admin can pick a level, flag its path, and tap to the melody: "I can tap to the melody that I want for you, then you can help me design the level around it for dazzling and skyline"
- [x] Pick only a certain section to fix. While tapping, see the level as it is now, "and then I can see a preview as to how the path can be changed live, but only the path changes in the draft itself"
- [x] Send it to the database. "Then you can take from the database later on and design the level around the path that I created"

## Music sync

- [x] Like the Iatros Epic encounter in the Chambers of the `augy-studios/destiny-nostalgia` repository: "the auto sync that does the 4 beats thing, and then after 12 beats the synchronization will be automatic, and you will set the delay in terms of milliseconds"
- [x] A global sync in the settings page
- [x] A sync per level, from a button in the level itself before it starts, with "its own separate system for tapping"

## Design: solid parts follow pieces, and animated pieces

- `made/solid.js`, no three.js: `keyOf(ground)` names a ground or solid by a hash of its place. A changed piece in `data.pieces` also holds `home` (its middle and half its height) and `holds` (names of the grounds, solids and cars that belong to it).
- `game/pieces.js` works out `holds` in the editor: a ground belongs to the piece whose triangles lie under most of its sample points at its height. `editor/view.js` writes `home` and `holds` into the data after every change and build.
- `game/level.js` keeps `grounds` and `solids` as they are for drawing, and adds the moved ones for the rules, used by `game/run.js` and `blocked()`. Moves are worked out at each beat with `poseAt()`, so play, shared levels and the server agree.
- `data.moves[].who` may hold piece keys. A piece a move names always has an entry in `data.pieces`. The move turns and grows about the bottom of the piece, as for added things.
- A part of a merged shape that is animated becomes a mesh of its own, so the big shape isn't sent again every frame.

## Added while the above was being built (30 December, user's words)

- [x] **Tap maps are a guide, the maker decides what each tap does**: "tab maps are meant to be some sort of perfect guideline to how to tab to complete the level, but not every tab has to have a path. Like sometimes a tab is done mid-air for something else to happen in the level, or the tab can be completely ignored since the line is flying in mid-air and jumping from one platform to another. It is all down to the level creator's volition on whether a tab is used in a level, and if a tab is ignored or if a tab is not used on a flat ground or in the air, then the path should update dynamically."
- [x] **Edit links for custom levels**: "a shareable, editable link. So anyone who can access a special link can edit the original creator's level. So they have to share the link with caution". No unlisted option ("let's scratch the unlisted part", play links already work that way).

Answers (picker, 30 December):
- Air taps in custom levels: "Only if tapped (Recommended)": the player's tap sets off the thing the maker picked; missing it does nothing; a guidance box shows in the air.
- Edit links: "Maker approves first": a change made through the edit link waits until the maker opens the level and accepts it. The maker keeps the credit, only the maker can take it down, and the maker can switch the link off or replace it.
- `migrations/006` has been run on Supabase (30 December), so it must not be edited any more. Edit links need a `007` for the waiting changes.
- [x] **Open accounts** (user, after choosing "Maker approves first"): "That would mean everyone needs an account to be able to make a level, but to edit one they don't need an account. Or maybe everyone who wants to edit a level has to create an account. So I think the best is accounts don't need approval by default. Only admins are manually assigned."
  - Answer: **"To share and to send edits (Recommended)"**: anyone can open the editor and build on their device; sharing a level, uploading a song and sending changes through an edit link need an account. Levels belong to the account, so they can be managed from any device.
  - Answer: **`migrations/007`: "Yes, run it (Recommended)"** through the Supabase connector when the code is ready: waiting changes, the account a level belongs to, accounts approved from the start.
- [x] **Nothing pops into view, in any level** (live, v73, the last two in v75): "Objects in a level should not just appear it should not just appear in an instant. There should always be some sort of animation to make it appear, like it rising up, or I don't know, appearing from somewhere, because it doesn't make sense for some object to just magically in the blink of an eye just appear in front of the player. It is very random and weird."
- [x] **Lag spikes**: "The things that suddenly appear out of nowhere is kind of the main reason why sometimes I get lag spikes in the middle while playing a level."
- [x] **Free what is passed**: "if the line has passed by an area, and if that area that has already been passed by has gone out of the camera's view distance or maximum view distance ... then that area's models can be destroyed from the scene so that it doesn't take up that much RAM". Done in `World.release()`: the graphics card's copy goes, and comes back before a restart or revive.
  - It goes by distance, not by what is on screen: "Why I said the camera maximum view distance is because in case the camera angle turns backwards and into where the line went, like 180 degrees, instead of facing forward".
- [x] **Hand over**: "I have 25% of my 5-hour usage left, so I think it's best that you put all of the running agents and the messages, the ideas and stuff that I sent to you into the work in progress directory so that I can continue on another account." Done in `NOTES.md` ("Pick up here"), `RUNNING.md` and `progress/`.
- [x] **The Piano, about 50%: short strings beside the long ones** (with a screenshot): "there are these weird short strings that are next to the longer strings, and why only the why are the short strings animated? The long strings are not animated. Okay, the short strings are also animated, but they are not meant to be there. Only the long strings are meant to be there." So: no short ones, and the long ones move.
- [x] **Black screen in The Journey**: the owner found it was their laptop's 1 minute screen time out, not the game, and cancelled the request to cut Ultra down. Ultra stays as it is.
- [x] **The dying sound ignores the sound effects switch**: "Make it so that if the sound effects are turned off, the sound effects like the line dying sound is not turned off. It is the sound that completely ignores the sound effects turned off setting."
- [x] **Keep the screen on while playing a normal level** (picker: "Yes, while playing (Recommended)"): on during a level, off again on pause, finish or leaving. Races already do it (`js/race/race.js`).
- **Pop-ins** (picker): "On the other account (Recommended)". Not to be started on the first account.
- [x] **The crown sound on the results screen ignores the sound effects switch too**: "The crown sound when the in the UI level menu screen, like when it shows how many percent completed with how many crowns collected, it's also ignored when the sound effects is turned off, so it will be turned on along with the line def sound when sound effects is turned off."
- [x] **Percentage markers and post-processing**: "Percentage markers should not be affected by post-processing such that when it's far away, I should not be seeing a weird black square, a black rectangle, and when it's near, I should not see like the percentage marker is so blurred because of the post-processing."
- [x] **The Racing's 40%, 50% and 80% markers bigger** (picker: "Make them bigger (Recommended)"): larger on the road, beside the path where the line can't cover them, readable earlier. Done beside the kerb, since the cars cover the whole road there; the 90% too.
- [x] **Percentage plates come up with their number** (picker: "Hide the plate too"): the plate rises up together with its number once it's near enough to read.
- New accounts per address (picker): "Keep 8 a day (Recommended)".

# Added in the second session (30 December, user's words)

- [x] **Tap Maps for the built-in levels**: "I've also submitted the Tap Maps for some of the levels, so please refer to the Tap Maps and do a minor redesign according to the Tap Maps and design around the path that I created." Seven in `dancingline_paths`, saved in `wip/paths/`. Answers (picker): corners go "On the note you tapped (Recommended)"; old scores of changed levels: "Remove them (Recommended)". The final corners are in `wip/paths/corners.json` (made by `tools/snap.mjs` and `tools/merge.mjs`). DONE for all six levels: live, rows done, old scores gone. After shipping a level: set its rows to `done`, and remove its old scores from `dancingline_runs`.
- [x] **Difficulty**: "Make it so that the difficulty ranking is between 1 to 10, 1 being the easiest, 10 being the hardest." Then: "The difficulty of each level is determined by how many taps per second. So if there's more taps per second, then it's more difficult. More taps per second on average." So it is worked out (1 at 0.6 taps a second, 10 at 3.1), never set by hand. Helper `misc`.
- [x] **App icon**: "replace the current existing ones ... replace the big cube with the current crown, and replace the blue gem with the yellow gem. The line itself can stay as the red default line." Made by `tools/icon-draw.mjs`.
- [x] **Screenshots** (live, v74): "Using playwright, replace the screenshots in the images dir (using the same names) with the current version of the site in accordance to the manifest.json file's respective screenshot image dimensions, but make them of a significantly higher quality ensuring that all the texts are sharp. You might need to either wait a bit for the page to load, or use the live page". Last, once everything else is live.
- [x] **MP3 sizes**: "Allow the MP3 files to be more than 4 MB, maximum 10 MB upload for admin page uploads. For normal user uploads, maximum 5 MB." Migration 008 is run (picker: "Yes, run it"). Songs are sent in pieces, as one reply can't be over 4.5 MB.
- [x] **Upload bar and tabs**: "when the track is being uploaded, I want to see a progress bar so that I don't see like a freeze page or something. Also, for the sounds tab, I want it to also have its own individual tabs like songs, the levels used, effects, and then unused songs." Built as Level songs (each names its level), Effects, Unused songs.
- [x] **The Light line**: "a new line that I want to implement to the site. It's called Light, and it's basically a blob of light with trail behind, and the light has like it will go between all the colors of the rainbow with its own like entity." and "It's basically a ball of rainbow coloured light". The owner's recording (31 December 01:49, the owner's Drive folder) shows: a white ball with a coloured rim while waiting, which stays behind at the start; running, a white-hot streak with a soft tip and glittering rim, which narrows into separate beads and fades over about 2 s; green, cyan, blue, magenta, red, yellow in about 5 s. Built in `js/game/light.js`.
- [x] **Skins page**: "for the changing of line skins, right, I want it to be a separate page in the edge tray so that it doesn't say your line at the bottom of the page, because people have to scroll down all the way to the bottom. And also for each button, it should show a preview of how the line looks like, just like in the screenshot from the official game." Previews are drawn from the game's own models by `tools/skins.cjs`.
- [x] **Slither in place of Beads**: "Here's for reference of the rest of the skins in the official game. The Beats skin kind of looks awfully similar to the Slither skin, so let's just change it to Slither with the eye in front and a colorful body." Blue head, big eyes, body in blue, green, red. Only Slither was asked for; the other official skins were shown for reference.
- [x] **Slither keeps its length and dies its own way**: "The slider line should not exceed its own length. It should just slither. I will show you I will upload a new video into the same folder. The slither line should also have its own death animation." The recording (31 December 02:02) shows: only the head while waiting; about 15 balls strung out behind it, dragged round the corners in smooth curves; dying, it vanishes from head to tail in 0.15 s and leaves glowing yellow-white pellets that slowly shrink. Built in `js/game/slither.js`; `tools/dielook.cjs` shows a death.
- [x] **Loading screen before every level**: "Make it so that there is a loading screen before every level, just like how it works for the Explore game in Destiny Corridors. Except that this time when a level has finished loading, it doesn't require the player to click on the start button to continue on to level. It just auto opens the level to be ready for playing. The loading screen basically preloads the entire level with its own shaders and post-processing and everything, so that it doesn't lag during the playthrough of the level." Built in `js/loading.js` and `world.prepare`; `tools/loads.cjs` counts what is still sent to the graphics card during play, `tools/loadpage.cjs` goes through the real page. Live (v69).
- [x] **FPS counter**: "a frame rate indicator, like the number of FPS, right next to the back button when a level is being played. In the settings modal, make it so that there is a new setting for turning it on and off. It is turned on by default." Live (v69).
- [x] **Post-processing is its own switch** (first asked: "the Ultra graphics description also mentions about post-processing", then changed): "post-processing should be a separate switch on its own in the settings model. So Ultra setting doesn't enable post-processing. Instead, post-processing is enabled with a switch in the settings model." On unless the player had chosen High or Low before. Live (v69).
- [x] **Black outlines in the water and round lights**: "Why are there black spots in the water, like around some sort of oval shaped thing, and then around the light in the water also seem to have some weird black outline things? Can you remove the black outlines and make sure that every other level also doesn't have this bug?" and "There's also dark outlines around the aurora in the sky in Skyline." Cause: smoothed edges gave colours below zero, which post-processing turned black. Fixed for every material at once (`ShaderChunk.colorspace_fragment` in `world.js`); `tools/nans.cjs` counts such pixels: 144 in Skyline before, none in any level after. Live (v69).
- [x] **Patch notes**: "Make me a new patch notes.md and also a patch notes page in the site. Follow it in the style of how it's done in Destiny Corridors, and put the new button in the edge tray." `PATCHNOTES.md`, `scripts/build-patch-notes.mjs` and `js/patch-notes.js`. Live (v70). From now on every new version needs its entry there, and the script run, or its test fails.
- [x] **The duckling runs smoothly** (First Steps): "Can you smooth the animation of the baby chick running, because it looks very jarring with it just bouncing around rapidly. It just makes people go motion sick. Make the running smooth." `tools/duck.cjs` measures how much its head shakes: 458 before, 59 after. Live (v71).
- [x] **No tab in the admin address**: "hide the hash from the address bar, like the you know #sound, #levels." Live (v71).
- [x] **Making a Tap Map looks like making a path**: "Creating a tab map should look like the paths in the actual level. So creating a tab map is like creating a path. So the preview on the tab map should also look like the path preview when editing a path." Built in `js/editor/tap-view.js`: a built-in track is tapped in its own level, a level being edited in that level, a song on its own on a plain path. `tools/taplook.cjs` goes through it. Live (v71).
- [x] **Level search and pages**: "In the level selection screen, make it so that there is a search, so that if the level selection list gets really long, they don't have to scroll all the way down. Also make it so that the level selection list is paginated to maximum 10 levels per page." `js/level-list.js`, `tools/levellist.cjs`. Live (v71).
- [x] **Bigger level pictures** (own follow-up): 1280x960, drawn by `tools/preview.cjs`. Live (v71), The Journey's in v73.
- [x] **Publishing and the community tab**: "For custom levels created by players, the publish button, before the players publish the level can be shared privately using the link to be added to other players' devices. The player can also have the option to publish the level they created, and they will go into the review queue, which can be reviewed by the admins manually. And once the admin approves the level, then the level can be put on the site officially in its own tab. So there's the fan made by uwuapps, and then the fan made by the community." Migration 009 is run (picker: "Yes, run it"). An admin can only put up a level its maker sent in, and only the version they looked at. `tools/publish.cjs` goes through it all. Live (v72).
- [x] **The rake in The Indian Journey** (v75): "The line didn't even touch the rig, and then the rig has already animated. Please make it so that the line touches the rig first before the rig animates." ("Rake") With a picture: the rake at the hay village lies beside the path, its fork just ahead of the line.
- [x] **Snakes out of the vases, The Indian Journey** (v75): "Snakes are supposed to come out of the vase in the Indian journey, but somehow the vase is empty or the snakes are already outside of the vase."
- [x] **No heart in the box** (v75): "The heart in the box here should be ignored from the official level, because in an official game, the heart in the box is actually a special checkpoint that is separate from the crowns, which I am not implementing in this game."
- [x] **No floating markers** (v76): "Make it so that none of the percentage markers or crown markers are floating in midair and not attached to anything."
- [x] **Player's ID and username on the playing screen** (v76, username only: ids in `dancingline_users` are uuids, not integers): "at the bottom right of the screen, in the playable screen, in the level playing screen, before the level is playing and during the level is playing ... it should show the signed in player's ID and their username. The ID, I'm hoping it is the integer ID that's saved to the database. If there isn't an ID, then just don't use ID, just use the username."
- [x] **Rename to UwU Line** (v77): "Let's rename the site to UwU Line". Only what players read; the address, database, saved data, icon file names and the Android package keep their old names.
- [x] **Skyline's pink clouds**: "In skyline level, when there's pink clouds, there should not be white clouds next to the line."
- [x] **A gem in mid-jump**: "In my opinion, there should be a gem to collect mid-flight, like mid-jump, like in the middle of it." (with a picture of Skyline's long jump onto the roof with the first crown)
- [x] **Short account numbers**: picker answers: "Add short numbers (Recommended)" (migration 010, may be run through the Supabase connector; "#12  username" at the bottom right) and "Keep dlf.uwuapps.org (Recommended)" for the web address.
- [x] **The Piano before The Journey**: "Let's make piano difficulty rating placed before the Indian journey. Wait, actually let's place the piano before the journey, because it's actually easier than the journey."
- [x] **Width counts for difficulty**: "Another factor for difficulty rating is also determined by the width of the path itself."
  - Picker answers: "Width should count less" (half as strong: First Steps 1, The Piano 2 by hand, The Journey 3, The Indian Journey 7, The Racing 9, Dazzling, Skyline and The Chaos 10); list order "based on the difficulty rating followed by the width of the path."; old scores "Work them out again (Recommended)" (points only, on the 19 saved runs, right after it goes live).
- [x] **Skyline's buildings overlap**: "Buildings in skyline should not overlap each other. They should have their own sort of space between each other." (with a picture of the rooftops after the first crown; beat about 100 to 116)
- [x] **Skyline's sun behind the scenery**: "The sun setting should be placed behind the scenery instead of placing it on top in front of the scenery." (picture of the harbour opening: the sun shows in front of/over the container ship's funnels on the right)
- [x] **Billboards clash into buildings, and a 67 one**: "The billboards are also clashing into buildings. I want you to also make a billboard that says 67 or 67 in 8-bit in pixel art, like the billboard art." (picture of Skyline's rooftops, the flipping signboards)
- [x] **Two tracks for the crossing train**: "The train at the bottom there going perpendicular to the line should have 2 tracks, one going one way and one going the other way, so they don't crash into each other on the same track." (picture of Skyline after the 50% mark: the railway crossing under the line)
- [x] **Site description**: "Let's change the site description in the head text in the link embeds in the meta description in the site description to 'tap and follow the line to journeys far and wide'"
- [ ] **Dynamic embeds for links**: "Also, can we have a dynamic embed for the links created? So like the share links, the private links and all that, all of them should have their own dynamic embed created based on the link."
  - "The embed color is based on the color, the general color set for the level itself if it's sharing the custom level."
- [x] **Speedboats overlap**: "The speedboats overlap each other." (Skyline's harbour)
