# Dancing Line (fan-made)

A web version of the tap-to-turn rhythm game, built as a UwU Apps PWA. Plain HTML, CSS and JavaScript, no build step.

This is a fan project. It isn't affiliated with the makers of the official Dancing Line. Levels, scenery and music here are original.

| Folder | What's in it |
|---|---|
| `main-site/` | The website. Set this as Vercel's root directory. |
| `tests/` | Plays every level without a browser |
| `docs/` | Theme and feature specs, plus the reference templates |

## Run it

```bash
npx serve main-site
node --test tests/*.test.mjs
```

## Credits

- Game rules follow [Godot Line](https://github.com/godotline/godot-line) (MIT, copyright 2026 godotline), rewritten in JavaScript.
- [three.js](https://threejs.org) (MIT) draws the 3D scenes. Its licence is in `main-site/vendor/`.
