# Dancing Line Fan-made

A web version of the tap-to-turn rhythm game, built as a UwU Apps PWA. Plain HTML, CSS and JavaScript, no build step.

This is a fan project. It isn't affiliated with the makers of the official Dancing Line. First Steps, Dazzling and Skyline are original, the last two with songs by Kei Morimoto. The other levels are rebuilt from recordings of the official game. No recorded song is in this repository.

| Folder | What's in it |
|---|---|
| `main-site/` | The website. Set this as Vercel's root directory. |
| `migrations/` | SQL to run by hand in the Supabase SQL editor |
| `tests/` | Checks the levels, races, live play, leaderboard and patch notes without a browser |
| `scripts/` | Makes the Patch notes page's data from `PATCHNOTES.md` |
| `PATCHNOTES.md` | What changed in each version, for players |
| `docs/` | Theme and feature specs, plus the reference templates |

## Run it

```bash
npx serve main-site
node --test tests/*.test.mjs
```

## Set up

1. Run every file in `migrations/` in order, once, in the Supabase SQL editor. Never edit a file that has been run; add a new numbered one.
2. In Vercel, set `main-site` as the root directory and add the variables listed in `main-site/.env.example`.
3. In Vercel, open Firewall and add a rule: requests to `/api/turn`, rate limit by IP, 30 per 60 seconds.

4. On the site, open Account and create an account. Then in Supabase, open the Table Editor, find your row in `dancingline_users`, and set `is_admin` to true. Admins are only made by hand, there or on the site's admin page. Anyone else can make an account for sharing levels, and an admin can block one.
5. Sign in, and upload the MP3s under Account. The list shows the file name each one needs, so `the-piano` is `the-piano.mp3`. Leave the `dancingline-audio` bucket private.

The game works without any of this. The leaderboard needs steps 1 and 2, the relay for races needs 2 and 3, and accounts and the recorded songs need 1, 2, 4 and 5. Until a song or effect is uploaded, the game is silent for it.

## Credits

- Game rules follow [Godot Line](https://github.com/godotline/godot-line) (MIT, copyright 2026 godotline), rewritten in JavaScript.
- The water comes from [Stack](https://github.com/augy-studios/stack-game) (MIT, copyright 2026 Augy Studios).
- [three.js](https://threejs.org) (MIT) draws the 3D scenes. Its licence is in `main-site/vendor/`.
