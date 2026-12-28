# Dancing Line (fan-made)

A web version of the tap-to-turn rhythm game, built as a UwU Apps PWA. Plain HTML, CSS and JavaScript, no build step.

This is a fan project. It isn't affiliated with the makers of the official Dancing Line. Levels, scenery and music here are original.

| Folder | What's in it |
|---|---|
| `main-site/` | The website. Set this as Vercel's root directory. |
| `migrations/` | SQL to run by hand in the Supabase SQL editor |
| `tests/` | Checks the levels, races, live play and leaderboard without a browser |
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

The game works without any of this. The leaderboard needs steps 1 and 2, and the relay for races needs 2 and 3.

## Credits

- Game rules follow [Godot Line](https://github.com/godotline/godot-line) (MIT, copyright 2026 godotline), rewritten in JavaScript.
- [three.js](https://threejs.org) (MIT) draws the 3D scenes. Its licence is in `main-site/vendor/`.
